import { countsFrom, tileName } from '../../mahjong.ts';
import {
  computeShanten,
  computeUkeire,
  computeWaits,
  isHonor,
  isTerminal,
  isTerminalOrHonor,
  type OpenMeld,
} from './handEvaluator.ts';
import { evaluateHandScore } from './scoring.ts';
import { doraKindFromIndicator, type TileInstance } from './wall.ts';

export type CpuPersonalityId = 'gentleman' | 'lady' | 'adventurer' | 'scholar';
export type CpuDifficulty = 'beginner' | 'standard' | 'master';

export interface CpuCharacterProfile {
  id: CpuPersonalityId;
  codeName: string;
  styleLabel: string;
  titleJp: string;
  description: string;
  /** 守備重み (高いほど安全牌を重視しベタオリしやすい) */
  defenseBias: number;
  /** 攻撃・鳴き積極度 (高いほど鳴き・リーチに積極的) */
  aggressionBias: number;
  /** 打点・役志向 (高いほど役・ドラを重視) */
  valueBias: number;
}

export const CPU_CHARACTERS: CpuCharacterProfile[] = [
  {
    id: 'gentleman',
    codeName: 'THE GENTLEMAN',
    styleLabel: '守備型',
    titleJp: '冷静な紳士',
    description:
      '他家のリーチや仕掛けに鋭く反応し、安牌と筋を重んじる堅実な守備の名手。',
    defenseBias: 1.55,
    aggressionBias: 0.55,
    valueBias: 1.0,
  },
  {
    id: 'lady',
    codeName: 'THE LADY',
    styleLabel: 'バランス型',
    titleJp: '優雅なる貴婦人',
    description:
      '受け入れと守備、役作りの均衡を品よく保ち、局面に沿って柔軟に舵を切る。',
    defenseBias: 1.0,
    aggressionBias: 0.95,
    valueBias: 1.05,
  },
  {
    id: 'adventurer',
    codeName: 'THE ADVENTURER',
    styleLabel: '攻撃型',
    titleJp: '果敢な冒険家',
    description:
      '鳴きと先制リーチを恐れず、赤ドラや高打点へ向けて真っ直ぐ踏み込む攻め手。',
    defenseBias: 0.45,
    aggressionBias: 1.55,
    valueBias: 1.25,
  },
  {
    id: 'scholar',
    codeName: 'THE SCHOLAR',
    styleLabel: '戦略型',
    titleJp: '書斎の学者',
    description:
      '場の見え枚数を精密に数え、期待値と受け入れ最大を導き出す合理の頭脳派。',
    defenseBias: 1.1,
    aggressionBias: 1.05,
    valueBias: 1.35,
  },
];

export const DEFAULT_CPU_LINEUP: [CpuPersonalityId, CpuPersonalityId, CpuPersonalityId] = [
  'scholar',
  'lady',
  'gentleman',
];

export function getCpuCharacter(id: CpuPersonalityId): CpuCharacterProfile {
  return CPU_CHARACTERS.find((c) => c.id === id) ?? CPU_CHARACTERS[1];
}

/**
 * CPU に渡す「公開情報＋自分の手牌のみ」の厳格なビュー。
 * 山 (liveWall / deadWall) や他家の手牌は一切含まれない。
 */
export interface CpuVisibleView {
  seatIndex: number;
  hand: readonly TileInstance[];
  ownMelds: readonly OpenMeld[];
  ownRiverKinds: readonly number[];
  isOwnRiichi: boolean;
  isOwnMenzen: boolean;
  /** 全家の公開捨て牌 (牌種) */
  allRiverKinds: readonly (readonly number[])[];
  /** 全家の公開副露 */
  allMelds: readonly (readonly OpenMeld[])[];
  /** 全家のリーチ状態 */
  allRiichi: readonly boolean[];
  /** 表ドラ表示牌（公開分のみ） */
  doraIndicators: readonly TileInstance[];
  /** 場風・自風 */
  roundWindKind: number;
  seatWindKind: number;
  /** 残りのツモ山枚数（数値のみ） */
  remainingWallCount: number;
  /** 現在の本場数 */
  honba: number;
  /** 全家の現在点数 */
  scores: readonly number[];
}

export interface CpuDiscardDecision {
  tileUid: number;
  declareRiichi: boolean;
}

export interface CpuClaimOption {
  type: 'ron' | 'pon' | 'chii' | 'kan';
  chiiKinds?: [number, number];
}

/**
 * 場に見えている全枚数（自分の手牌＋全家の河＋全家の副露＋ドラ表示）を34種カウントで返す。
 */
export function buildVisibleTileCounts(view: CpuVisibleView): number[] {
  const counts = new Array<number>(34).fill(0);
  for (const t of view.hand) counts[t.kind]++;
  for (const river of view.allRiverKinds) {
    for (const k of river) counts[k]++;
  }
  for (const melds of view.allMelds) {
    for (const m of melds) {
      for (const k of m.kinds) counts[k]++;
    }
  }
  for (const d of view.doraIndicators) counts[d.kind]++;
  return counts;
}

/**
 * 指定牌種 k の安全度を 0..100 で見積もる（公開情報のみ使用）。
 */
export function estimateTileSafety(
  kind: number,
  view: CpuVisibleView,
  visibleCounts: readonly number[],
  difficulty: CpuDifficulty
): number {
  const threats: number[] = [];
  for (let s = 0; s < 4; s++) {
    if (s !== view.seatIndex && view.allRiichi[s]) {
      threats.push(s);
    }
  }
  // 誰もリーチしていなければ基本中立
  if (threats.length === 0) {
    // 字牌・端牌は比較的守備的
    if (isHonor(kind)) return 65 + visibleCounts[kind] * 6;
    if (isTerminal(kind)) return 55;
    return 40;
  }

  let minSafety = 100;
  for (const threatSeat of threats) {
    const river = view.allRiverKinds[threatSeat];
    if (river.includes(kind)) {
      // 現物（100%安全）
      minSafety = Math.min(minSafety, 100);
      continue;
    }

    let score = 20;
    if (difficulty === 'beginner') {
      // 初級は現物以外はざっくり字牌・端牌を少し安全と見る程度
      score = isHonor(kind) ? 55 : isTerminal(kind) ? 45 : 20;
    } else {
      // 中級・上級：字牌の見え枚数、筋・壁（ノーチャンス）を評価
      if (isHonor(kind)) {
        score = 48 + Math.min(3, visibleCounts[kind]) * 16; // 3枚見え字牌はかなり安全
      } else {
        const suitStart = Math.floor(kind / 9) * 9;
        const r = kind % 9;
        // 筋チェック（例: 4が切れていれば 1, 7 は片筋〜両筋）
        const leftSuji = r >= 3 && river.includes(suitStart + r - 3);
        const rightSuji = r <= 5 && river.includes(suitStart + r + 3);
        if (r === 0 || r === 8) {
          score = (r === 0 ? rightSuji : leftSuji) ? 68 : 38;
        } else if (r === 3 || r === 4 || r === 5) {
          score = leftSuji && rightSuji ? 72 : leftSuji || rightSuji ? 42 : 16;
        } else {
          score = (r < 3 ? rightSuji : leftSuji) ? 56 : 24;
        }

        // 上級は壁（4枚見えによるノーチャンス）を加味
        if (difficulty === 'master') {
          if (r === 1 && visibleCounts[suitStart + 2] >= 4) score += 25;
          if (r === 7 && visibleCounts[suitStart + 6] >= 4) score += 25;
          if ((r === 0 || r === 8) && visibleCounts[suitStart + (r === 0 ? 1 : 7)] >= 4) {
            score += 30;
          }
        }
      }
    }
    minSafety = Math.min(minSafety, score);
  }
  return Math.min(100, minSafety);
}

/**
 * 13枚手牌の「見た目上の役・ドラ魅力度」を簡易評価する。
 */
function estimateHandPotential(
  concealed: readonly TileInstance[],
  ownMelds: readonly OpenMeld[],
  view: CpuVisibleView,
  personality: CpuCharacterProfile
): number {
  const allKinds = [
    ...concealed.map((t) => t.kind),
    ...ownMelds.flatMap((m) => m.kinds),
  ];
  const doraKinds = new Set(
    view.doraIndicators.map((d) => doraKindFromIndicator(d.kind))
  );
  let bonus = 0;

  for (const t of concealed) {
    if (t.isRed) bonus += 16 * personality.valueBias;
    if (doraKinds.has(t.kind)) bonus += 14 * personality.valueBias;
  }

  // タンヤオ適性
  const nonTanyaoCount = allKinds.filter(isTerminalOrHonor).length;
  if (nonTanyaoCount === 0) bonus += 14 * personality.valueBias;

  // 役牌対子・刻子
  const c = countsFrom(allKinds);
  for (let h = 27; h < 34; h++) {
    const isValueHonor =
      h >= 31 || h === view.roundWindKind || h === view.seatWindKind;
    if (isValueHonor && c[h] >= 2) {
      bonus += (c[h] >= 3 ? 22 : 10) * personality.valueBias;
    }
  }

  // 染め手適性（混一・清一）
  const suitBuckets = [0, 0, 0];
  for (const k of allKinds) {
    if (k < 27) suitBuckets[Math.floor(k / 9)]++;
  }
  const maxSuit = Math.max(...suitBuckets);
  if (maxSuit >= 9) bonus += 18 * personality.valueBias;

  return bonus;
}

/**
 * CPU が自分の手番で「ツモ和了」できるか、するかどうかを決定する。
 */
export function cpuShouldTsumo(
  view: CpuVisibleView,
  canTsumoWin: boolean
): boolean {
  // 基本的に和了できるときは常に和了する（不正・不自然な見送り防止）
  void view;
  return canTsumoWin;
}

/**
 * CPU が自分の手番で「暗槓・加槓」するか決定する。
 */
export function cpuChooseSelfKan(
  view: CpuVisibleView,
  ankanKinds: readonly number[],
  kakanTiles: readonly TileInstance[],
  personalityId: CpuPersonalityId,
  difficulty: CpuDifficulty
): { type: 'ankan'; kind: number } | { type: 'kakan'; tileUid: number } | null {
  if (view.remainingWallCount < 4) return null;
  const personality = getCpuCharacter(personalityId);
  const someoneRiichi = view.allRiichi.some((r, idx) => r && idx !== view.seatIndex);

  if (someoneRiichi && personality.defenseBias > 1.2 && difficulty !== 'beginner') {
    return null;
  }

  if (ankanKinds.length > 0 && !view.isOwnRiichi) {
    // 守備型は闇雲にカンしない、攻撃型・学者型は打点次第でカン
    if (personality.aggressionBias >= 0.95) {
      return { type: 'ankan', kind: ankanKinds[0] };
    }
  }
  if (kakanTiles.length > 0 && personality.aggressionBias >= 1.1) {
    return { type: 'kakan', tileUid: kakanTiles[0].uid };
  }
  return null;
}

/**
 * CPU が打牌（およびリーチ宣言）を選択する。
 */
export function cpuChooseDiscard(
  view: CpuVisibleView,
  personalityId: CpuPersonalityId,
  difficulty: CpuDifficulty,
  canRiichiDiscardUids: ReadonlySet<number>,
  rng: () => number = Math.random
): CpuDiscardDecision {
  const hand = view.hand;
  if (hand.length === 0) {
    throw new Error('CPU hand is empty');
  }

  // すでにリーチ中ならツモ切り（最後の1枚＝直近ツモ牌のみ切れる）
  if (view.isOwnRiichi) {
    return {
      tileUid: hand[hand.length - 1].uid,
      declareRiichi: false,
    };
  }

  const personality = getCpuCharacter(personalityId);
  const visibleCounts = buildVisibleTileCounts(view);
  const anyoneRiichi = view.allRiichi.some((r, idx) => r && idx !== view.seatIndex);
  const doraKinds = new Set(
    view.doraIndicators.map((d) => doraKindFromIndicator(d.kind))
  );

  const candidates = hand.map((tile, idx) => {
    const rest = hand.filter((_, i) => i !== idx);
    const restKinds = rest.map((t) => t.kind);
    const sh = computeShanten(restKinds, view.ownMelds.length);
    const uke = computeUkeire(
      restKinds,
      view.ownMelds,
      difficulty === 'beginner' ? undefined : visibleCounts
    );
    const safety = estimateTileSafety(tile.kind, view, visibleCounts, difficulty);
    const potential = estimateHandPotential(rest, view.ownMelds, view, personality);

    let score = 0;
    // 向聴数（最重要）
    score -= sh * 140;
    // 受け入れ枚数
    score += uke.total * (difficulty === 'beginner' ? 2.4 : 4.2);
    // 手牌ポテンシャル
    score += potential;

    // ドラ・赤ドラを切るペナルティ
    if (tile.isRed) score -= 24 * personality.valueBias;
    if (doraKinds.has(tile.kind)) score -= 22 * personality.valueBias;

    // リーチ者への放銃回避（ベタオリ／回し打ち判断）
    if (anyoneRiichi) {
      const myTenpaiPushBonus =
        sh === 0 ? 45 * personality.aggressionBias : sh === 1 ? 10 : -35 * personality.defenseBias;
      const safetyWeight =
        sh === 0
          ? 0.55 * personality.defenseBias
          : (sh >= 2 ? 2.6 : 1.45) * personality.defenseBias;
      score += safety * safetyWeight + myTenpaiPushBonus;
    } else {
      // 平時でも孤立字牌・端牌整理の微小な優先度
      score += (isHonor(tile.kind) ? 3 : 0);
    }

    // 初級はわずかな揺らぎを入れる（ただし完全ランダムではなく上位候補中心）
    if (difficulty === 'beginner') {
      score += (rng() - 0.5) * 28;
    } else if (difficulty === 'standard') {
      score += (rng() - 0.5) * 4;
    }

    return { tile, sh, uke, safety, score };
  });

  candidates.sort((a, b) => b.score - a.score);
  const chosen = candidates[0];

  // リーチ判断
  let declareRiichi = false;
  if (canRiichiDiscardUids.has(chosen.tile.uid)) {
    const restKinds = hand
      .filter((t) => t.uid !== chosen.tile.uid)
      .map((t) => t.kind);
    const waits = computeWaits(restKinds, view.ownMelds);
    const waitRemaining = waits.reduce(
      (sum, w) => sum + Math.max(0, 4 - visibleCounts[w]),
      0
    );

    if (view.isOwnMenzen && waits.length > 0) {
      if (anyoneRiichi && personality.defenseBias >= 1.3 && waitRemaining <= 3) {
        declareRiichi = false;
      } else if (personality.aggressionBias >= 1.2) {
        declareRiichi = true;
      } else {
        declareRiichi = waitRemaining >= 2 || view.remainingWallCount >= 16;
      }
    }
  }

  return {
    tileUid: chosen.tile.uid,
    declareRiichi,
  };
}

/**
 * 他家の捨て牌に対する CPU の鳴き・ロン応答を選択する。
 */
export function cpuChooseClaimAction(
  view: CpuVisibleView,
  discardedTile: TileInstance,
  availableClaims: readonly CpuClaimOption[],
  personalityId: CpuPersonalityId,
  difficulty: CpuDifficulty
): CpuClaimOption | null {
  if (availableClaims.length === 0) return null;

  // ロン可能なら常にロンする
  const ron = availableClaims.find((c) => c.type === 'ron');
  if (ron) return ron;

  if (view.isOwnRiichi || view.remainingWallCount < 4) return null;

  const personality = getCpuCharacter(personalityId);
  const currentShanten = computeShanten(
    view.hand.map((t) => t.kind),
    view.ownMelds.length
  );
  const someoneRiichi = view.allRiichi.some((r, idx) => r && idx !== view.seatIndex);

  // 守備型はリーチに対して基本的に鳴かない
  if (someoneRiichi && personality.defenseBias >= 1.3 && currentShanten > 0) {
    return null;
  }

  // 初級はあまり鳴かない（役牌ポンのみ積極的）
  const isValueHonor =
    discardedTile.kind >= 31 ||
    discardedTile.kind === view.roundWindKind ||
    discardedTile.kind === view.seatWindKind;

  const pon = availableClaims.find((c) => c.type === 'pon');
  if (pon) {
    // 役牌ポンは全性格・全難易度で高優先
    if (isValueHonor) return pon;
    if (difficulty === 'beginner') return null;

    // 鳴いた後の向聴数が確実に下がり、かつ食いタン等が見込める場合
    const afterPon = removeKindsOnce(
      view.hand.map((t) => t.kind),
      [discardedTile.kind, discardedTile.kind]
    );
    const minShAfter = minShantenAfterOneDiscard(afterPon, view.ownMelds.length + 1);
    if (minShAfter < currentShanten && personality.aggressionBias >= 1.0) {
      return pon;
    }
  }

  const chiiClaims = availableClaims.filter((c) => c.type === 'chii');
  if (chiiClaims.length > 0 && difficulty !== 'beginner') {
    for (const chii of chiiClaims) {
      if (!chii.chiiKinds) continue;
      const afterChii = removeKindsOnce(
        view.hand.map((t) => t.kind),
        chii.chiiKinds
      );
      const minShAfter = minShantenAfterOneDiscard(afterChii, view.ownMelds.length + 1);
      // 聴牌に取れる鳴き、または攻撃型で1向聴以下へ進む場合（役あり見込みチェック付き）
      const likelyHasYaku = hasLikelyOpenYaku(afterChii, view);
      if (
        likelyHasYaku &&
        minShAfter < currentShanten &&
        (minShAfter === 0 || personality.aggressionBias >= 1.25)
      ) {
        return chii;
      }
    }
  }

  return null;
}

function removeKindsOnce(kinds: number[], toRemove: number[]): number[] {
  const out = [...kinds];
  for (const r of toRemove) {
    const idx = out.indexOf(r);
    if (idx !== -1) out.splice(idx, 1);
  }
  return out;
}

function minShantenAfterOneDiscard(
  concealedAfterCall: number[],
  nextMeldCount: number
): number {
  let best = 99;
  for (let i = 0; i < concealedAfterCall.length; i++) {
    const rest = concealedAfterCall.filter((_, idx) => idx !== i);
    const s = computeShanten(rest, nextMeldCount);
    if (s < best) best = s;
  }
  return best;
}

function hasLikelyOpenYaku(
  remainingKinds: number[],
  view: CpuVisibleView
): boolean {
  const all = [
    ...remainingKinds,
    ...view.ownMelds.flatMap((m) => m.kinds),
  ];
  // タンヤオ見込み
  if (all.filter(isTerminalOrHonor).length <= 1) return true;
  // すでに役牌刻子を持っている
  const hasYakuhai = view.ownMelds.some(
    (m) =>
      m.kinds[0] >= 31 ||
      m.kinds[0] === view.roundWindKind ||
      m.kinds[0] === view.seatWindKind
  );
  if (hasYakuhai) return true;

  // 役牌対子あり
  const c = countsFrom(remainingKinds);
  for (let h = 27; h < 34; h++) {
    if (
      (h >= 31 || h === view.roundWindKind || h === view.seatWindKind) &&
      c[h] >= 2
    ) {
      return true;
    }
  }
  // 聴牌なら実際に役があるか簡易確認は呼び出し元側でも保護
  return false;
}

/**
 * 補助：選択候補の名前を可読化（デバッグ・初心者解説連携用）
 */
export function formatTileList(kinds: readonly number[]): string {
  return kinds.map((k) => tileName(k)).join('・');
}

export interface SafeTileAssessment {
  kind: number;
  tileLabel: string;
  safetyScore: number;
  isGenbutsu: boolean;
  isSuji: boolean;
  isKabe: boolean;
  visibleCount: number;
  reason: string;
}

/**
 * 公開情報（リーチ者の河＋場に見えている枚数）から手牌候補の安全度をエンジン基準で評価する。
 * STRATEGY の安全牌問題でも CPU 防御と同一ロジックを共有するために使用する。
 */
export function evaluateSafeTileCandidates(
  view: CpuVisibleView
): SafeTileAssessment[] {
  const visibleCounts = buildVisibleTileCounts(view);
  const threats: number[] = [];
  for (let s = 0; s < 4; s++) {
    if (s !== view.seatIndex && view.allRiichi[s]) threats.push(s);
  }

  const seenKinds = new Set<number>();
  const assessments: SafeTileAssessment[] = [];

  for (const tile of view.hand) {
    if (seenKinds.has(tile.kind)) continue;
    seenKinds.add(tile.kind);

    const k = tile.kind;
    const safetyScore = estimateTileSafety(k, view, visibleCounts, 'master');
    const isGenbutsu =
      threats.length > 0 &&
      threats.every((t) => view.allRiverKinds[t].includes(k));

    let isSuji = false;
    let isKabe = false;
    if (!isHonor(k) && threats.length > 0) {
      const suitStart = Math.floor(k / 9) * 9;
      const r = k % 9;
      isSuji = threats.every((t) => {
        const river = view.allRiverKinds[t];
        const left = r >= 3 && river.includes(suitStart + r - 3);
        const right = r <= 5 && river.includes(suitStart + r + 3);
        if (r === 0) return right;
        if (r === 8) return left;
        if (r >= 3 && r <= 5) return left && right;
        return r < 3 ? right : left;
      });
      if (
        (r === 1 && visibleCounts[suitStart + 2] >= 4) ||
        (r === 7 && visibleCounts[suitStart + 6] >= 4) ||
        (r === 0 && visibleCounts[suitStart + 1] >= 4) ||
        (r === 8 && visibleCounts[suitStart + 7] >= 4)
      ) {
        isKabe = true;
      }
    }

    const reasons: string[] = [];
    if (isGenbutsu) {
      reasons.push('リーチ者の捨て牌に含まれている「現物」のため、ロンされる心配がありません（100%安全）。');
    } else if (isHonor(k)) {
      if (visibleCounts[k] >= 3) {
        reasons.push(`場に${visibleCounts[k]}枚見えている字牌で、待ち（対子・シャボ）になりにくく極めて安全です。`);
      } else {
        reasons.push(`字牌は順子に絡まないため数牌の無筋より放銃率が低くなります（場に見えている数: ${visibleCounts[k]}枚）。`);
      }
    } else {
      if (isKabe) {
        reasons.push('手前の牌が場に4枚すべて見えている「壁（ノーチャンス）」のため、両面待ちに当たりません。');
      }
      if (isSuji) {
        reasons.push('リーチ者の捨て牌の「筋（スジ）」にあたり、両面待ちには当たりにくい牌です。');
      }
      if (!isKabe && !isSuji) {
        reasons.push('リーチ者の無筋にあたるため、現物・字牌・筋牌より放銃リスクが高い牌です。');
      }
    }

    assessments.push({
      kind: k,
      tileLabel: tileName(k),
      safetyScore,
      isGenbutsu,
      isSuji,
      isKabe,
      visibleCount: visibleCounts[k],
      reason: reasons.join(' '),
    });
  }

  assessments.sort((a, b) => b.safetyScore - a.safetyScore);
  return assessments;
}

export { evaluateHandScore };
