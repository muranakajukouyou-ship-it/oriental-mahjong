import { countsFrom, shanten, ukeire, waitsOf } from '../../mahjong.ts';

export type MeldType = 'shuntsu' | 'koutsu' | 'kantsu';

export interface OpenMeld {
  type: MeldType;
  /** 構成牌の牌種 (順子は最小牌種・中・最大牌種、刻子・槓子は同一牌種) */
  kinds: number[];
  /** 構成牌の136枚中UID（136枚保存検証・赤ドラ表示用） */
  tileUids?: number[];
  /** 暗槓かどうか */
  isConcealed: boolean;
  /** 鳴いた元の席インデックス (暗槓は null) */
  fromSeat: number | null;
  /** 鳴きで得た牌の牌種 */
  calledKind: number | null;
  /** この面子に含まれる赤ドラ枚数 */
  redCount: number;
}

export type WaitType = 'ryanmen' | 'kanchan' | 'penchan' | 'shanpon' | 'tanki';

export interface MeldGroup {
  type: MeldType;
  /** 順子は開始牌種、刻子・槓子は牌種 */
  baseKind: number;
  kinds: number[];
  isConcealed: boolean;
}

export interface HandDecomposition {
  form: 'standard' | 'chiitoitsu' | 'kokushi';
  /** 標準形の場合の雀頭牌種 */
  pairKind: number | null;
  /** 標準形の場合の4面子（副露＋面前） */
  melds: MeldGroup[];
  /** 標準形の場合の待ち種類 */
  waitType: WaitType | null;
  /** 国士無双13面待ちか */
  isKokushi13Wait: boolean;
  /** 門前（暗槓のみ含む）かどうか */
  isMenzen: boolean;
}

export function isTerminal(kind: number): boolean {
  if (kind >= 27) return false;
  const r = kind % 9;
  return r === 0 || r === 8;
}

export function isHonor(kind: number): boolean {
  return kind >= 27 && kind <= 33;
}

export function isTerminalOrHonor(kind: number): boolean {
  return isHonor(kind) || isTerminal(kind);
}

export function suitOf(kind: number): 'manzu' | 'pinzu' | 'souzu' | 'honor' {
  if (kind < 9) return 'manzu';
  if (kind < 18) return 'pinzu';
  if (kind < 27) return 'souzu';
  return 'honor';
}

/**
 * 副露がある場合にも対応した向聴数計算。
 * 副露なし (openMeldCount === 0) の場合は検証済み mahjong.ts の shanten() をそのまま使用する。
 */
export function computeShanten(
  concealedKinds: readonly number[],
  openMeldCount: number
): number {
  const c = countsFrom([...concealedKinds]);
  if (openMeldCount === 0) {
    return shanten(c);
  }
  return standardShantenWithMelds(c, openMeldCount);
}

function standardShantenWithMelds(
  cInput: readonly number[],
  fixedMelds: number
): number {
  const c = [...cInput];
  let best = 8;

  function dfs(melds: number, taatsu: number, pair: number) {
    let i = 0;
    while (i < 34 && c[i] === 0) i++;
    if (i === 34) {
      let d = taatsu;
      if (melds + d > 4) d = 4 - melds;
      const s = 8 - 2 * melds - d - pair;
      if (s < best) best = s;
      return;
    }
    if (best === -1) return;

    const suit = Math.floor(i / 9);
    const r = i % 9;

    if (c[i] >= 3) {
      c[i] -= 3;
      dfs(melds + 1, taatsu, pair);
      c[i] += 3;
    }
    if (suit < 3 && r <= 6 && c[i + 1] > 0 && c[i + 2] > 0) {
      c[i]--;
      c[i + 1]--;
      c[i + 2]--;
      dfs(melds + 1, taatsu, pair);
      c[i]++;
      c[i + 1]++;
      c[i + 2]++;
    }
    if (pair === 0 && c[i] >= 2) {
      c[i] -= 2;
      dfs(melds, taatsu, 1);
      c[i] += 2;
    }
    if (c[i] >= 2) {
      c[i] -= 2;
      dfs(melds, taatsu + 1, pair);
      c[i] += 2;
    }
    if (suit < 3 && r <= 7 && c[i + 1] > 0) {
      c[i]--;
      c[i + 1]--;
      dfs(melds, taatsu + 1, pair);
      c[i]++;
      c[i + 1]++;
    }
    if (suit < 3 && r <= 6 && c[i + 2] > 0) {
      c[i]--;
      c[i + 2]--;
      dfs(melds, taatsu + 1, pair);
      c[i]++;
      c[i + 2]++;
    }
    c[i]--;
    dfs(melds, taatsu, pair);
    c[i]++;
  }

  dfs(fixedMelds, 0, 0);
  return best;
}

/**
 * 13枚（または 13 - 3*M 枚）の聴牌手牌に対する待ち牌一覧を返す。
 * 既に手牌＋副露で4枚使い切っている牌種は待ちから除外する。
 */
export function computeWaits(
  concealedKinds: readonly number[],
  openMelds: readonly OpenMeld[]
): number[] {
  const concealedCounts = countsFrom([...concealedKinds]);
  const totalCounts = [...concealedCounts];
  for (const meld of openMelds) {
    for (const k of meld.kinds) totalCounts[k]++;
  }

  if (openMelds.length === 0) {
    return waitsOf(concealedCounts).filter((k) => totalCounts[k] < 4);
  }

  const out: number[] = [];
  for (let t = 0; t < 34; t++) {
    if (totalCounts[t] >= 4) continue;
    concealedCounts[t]++;
    if (standardShantenWithMelds(concealedCounts, openMelds.length) === -1) {
      out.push(t);
    }
    concealedCounts[t]--;
  }
  return out;
}

/**
 * 受け入れ計算（副露ありにも対応）。
 * visibleCounts を渡した場合は「場に見えている枚数」を4枚から差し引いた真の残り枚数を計算する。
 */
export function computeUkeire(
  concealedKinds: readonly number[],
  openMelds: readonly OpenMeld[],
  visibleCounts?: readonly number[]
): { kinds: number[]; total: number } {
  const concealedCounts = countsFrom([...concealedKinds]);
  if (openMelds.length === 0 && !visibleCounts) {
    return ukeire(concealedCounts);
  }

  const base = computeShanten(concealedKinds, openMelds.length);
  const kinds: number[] = [];
  let total = 0;

  for (let t = 0; t < 34; t++) {
    const used = visibleCounts ? visibleCounts[t] : concealedCounts[t];
    if (used >= 4) continue;
    concealedCounts[t]++;
    const nextS =
      openMelds.length === 0
        ? shanten(concealedCounts)
        : standardShantenWithMelds(concealedCounts, openMelds.length);
    if (nextS < base) {
      kinds.push(t);
      total += Math.max(0, 4 - used);
    }
    concealedCounts[t]--;
  }
  return { kinds, total };
}

/**
 * 聴牌状態と待ち牌・フリテン判定をまとめて返す。
 */
export function evaluateTenpaiAndFuriten(
  concealedKinds: readonly number[],
  openMelds: readonly OpenMeld[],
  discardHistoryKinds: readonly number[],
  temporaryMissedRon: boolean,
  riichiMissedRon: boolean
): {
  shantenCount: number;
  isTenpai: boolean;
  waits: number[];
  isRiverFuriten: boolean;
  isFuriten: boolean;
} {
  const shantenCount = computeShanten(concealedKinds, openMelds.length);
  const isTenpai = shantenCount === 0;
  const waits = isTenpai ? computeWaits(concealedKinds, openMelds) : [];
  const discardSet = new Set(discardHistoryKinds);
  const isRiverFuriten = waits.some((w) => discardSet.has(w));
  const isFuriten = isRiverFuriten || temporaryMissedRon || riichiMissedRon;

  return {
    shantenCount,
    isTenpai,
    waits,
    isRiverFuriten,
    isFuriten,
  };
}

/**
 * 14枚相当（手牌＋和了牌＋副露）が和了形になっているか判定し、
 * 高点法のために取り得る全ての和了分解を返す。
 */
export function decomposeWinningHands(
  concealedKindsWithWin: readonly number[],
  openMelds: readonly OpenMeld[],
  winKind: number,
  isTsumo: boolean
): HandDecomposition[] {
  const isMenzen = openMelds.every((m) => m.isConcealed);
  const counts = countsFrom([...concealedKindsWithWin]);
  const results: HandDecomposition[] = [];

  // 1. 国士無双チェック（面前のみ）
  if (openMelds.length === 0) {
    const yaochuu = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
    let allPresent = true;
    let pairCount = 0;
    let totalYaochuu = 0;
    for (const k of yaochuu) {
      if (counts[k] === 0) {
        allPresent = false;
        break;
      }
      if (counts[k] === 2) pairCount++;
      totalYaochuu += counts[k];
    }
    if (allPresent && pairCount === 1 && totalYaochuu === 14) {
      // 13面待ち判定: 和了牌を1枚引いた後のcounts[winKind]が1 (=元々13枚が各1枚ずつ)
      const is13Wait = counts[winKind] === 2;
      results.push({
        form: 'kokushi',
        pairKind: null,
        melds: [],
        waitType: 'tanki',
        isKokushi13Wait: is13Wait,
        isMenzen: true,
      });
    }
  }

  // 2. 七対子チェック（面前のみ・同種4枚使いなし）
  if (openMelds.length === 0) {
    let pairKinds = 0;
    let invalid = false;
    for (let i = 0; i < 34; i++) {
      if (counts[i] === 2) pairKinds++;
      else if (counts[i] !== 0) {
        invalid = true;
        break;
      }
    }
    if (!invalid && pairKinds === 7) {
      results.push({
        form: 'chiitoitsu',
        pairKind: winKind,
        melds: [],
        waitType: 'tanki',
        isKokushi13Wait: false,
        isMenzen: true,
      });
    }
  }

  // 3. 標準形（4面子1雀頭）の全分解
  const fixedMelds: MeldGroup[] = openMelds.map((m) => ({
    type: m.type,
    baseKind: m.kinds[0],
    kinds: [...m.kinds],
    isConcealed: m.isConcealed,
  }));

  const seenKeys = new Set<string>();
  const neededConcealedMelds = 4 - fixedMelds.length;

  function findConcealedMelds(
    c: number[],
    startIdx: number,
    acc: MeldGroup[],
    pairKind: number
  ) {
    if (acc.length === neededConcealedMelds) {
      // 全牌消費確認
      for (let i = 0; i < 34; i++) {
        if (c[i] !== 0) return;
      }
      // 和了牌の当てはめ方（どの面子・雀頭で待っていたか）を展開
      expandWaitInterpretations(pairKind, acc);
      return;
    }

    let i = startIdx;
    while (i < 34 && c[i] === 0) i++;
    if (i >= 34) return;

    // 刻子
    if (c[i] >= 3) {
      c[i] -= 3;
      acc.push({
        type: 'koutsu',
        baseKind: i,
        kinds: [i, i, i],
        isConcealed: true,
      });
      findConcealedMelds(c, i, acc, pairKind);
      acc.pop();
      c[i] += 3;
    }

    // 順子
    const suit = Math.floor(i / 9);
    const r = i % 9;
    if (suit < 3 && r <= 6 && c[i + 1] > 0 && c[i + 2] > 0) {
      c[i]--;
      c[i + 1]--;
      c[i + 2]--;
      acc.push({
        type: 'shuntsu',
        baseKind: i,
        kinds: [i, i + 1, i + 2],
        isConcealed: true,
      });
      findConcealedMelds(c, i, acc, pairKind);
      acc.pop();
      c[i]++;
      c[i + 1]++;
      c[i + 2]++;
    }
  }

  function expandWaitInterpretations(pairKind: number, concealedMelds: MeldGroup[]) {
    // 雀頭で待っていた場合（単騎待ち）
    if (pairKind === winKind) {
      pushUniqueDecomposition(pairKind, concealedMelds, 'tanki');
    }

    // 面前面子の中で和了牌を含むものについて待ち形を評価
    for (let idx = 0; idx < concealedMelds.length; idx++) {
      const m = concealedMelds[idx];
      if (!m.kinds.includes(winKind)) continue;

      if (m.type === 'koutsu') {
        // シャンポン待ち（ロンならこの刻子は明刻扱い！）
        const adjusted = concealedMelds.map((cm, j) =>
          j === idx && !isTsumo ? { ...cm, isConcealed: false } : cm
        );
        pushUniqueDecomposition(pairKind, adjusted, 'shanpon');
      } else if (m.type === 'shuntsu') {
        const b = m.baseKind;
        const r = b % 9;
        let wt: WaitType;
        if (winKind === b + 1) {
          wt = 'kanchan';
        } else if ((r === 0 && winKind === b + 2) || (r === 6 && winKind === b)) {
          wt = 'penchan';
        } else {
          wt = 'ryanmen';
        }
        pushUniqueDecomposition(pairKind, concealedMelds, wt);
      }
    }
  }

  function pushUniqueDecomposition(
    pairKind: number,
    concealedMelds: MeldGroup[],
    waitType: WaitType
  ) {
    const allMelds = [...concealedMelds, ...fixedMelds];
    const key =
      `${pairKind}|${waitType}|` +
      allMelds
        .map((m) => `${m.type}:${m.baseKind}:${m.isConcealed ? 1 : 0}`)
        .sort()
        .join(',');
    if (seenKeys.has(key)) return;
    seenKeys.add(key);

    results.push({
      form: 'standard',
      pairKind,
      melds: allMelds,
      waitType,
      isKokushi13Wait: false,
      isMenzen,
    });
  }

  for (let p = 0; p < 34; p++) {
    if (counts[p] >= 2) {
      const copy = [...counts];
      copy[p] -= 2;
      findConcealedMelds(copy, 0, [], p);
    }
  }

  return results;
}
