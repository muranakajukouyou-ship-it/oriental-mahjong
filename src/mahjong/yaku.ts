import {
  type HandDecomposition,
  isHonor,
  isTerminal,
  isTerminalOrHonor,
  suitOf,
} from './handEvaluator.ts';

export interface YakuItem {
  id: string;
  name: string;
  han: number;
  isYakuman: boolean;
}

export interface YakuContext {
  isTsumo: boolean;
  isRiichi: boolean;
  isDoubleRiichi: boolean;
  isIppatsu: boolean;
  isHaitei: boolean;
  isHoutei: boolean;
  isRinshan: boolean;
  isChankan: boolean;
  isTenhou: boolean;
  isChiihou: boolean;
  /** 場風 (27=東, 28=南, 29=西, 30=北) */
  roundWindKind: number;
  /** 自風 (27=東, 28=南, 29=西, 30=北) */
  seatWindKind: number;
  /** 表ドラ枚数 */
  doraCount: number;
  /** 赤ドラ枚数 */
  redDoraCount: number;
  /** 裏ドラ枚数 */
  uraDoraCount: number;
}

export interface YakuEvaluation {
  /** ドラを除いた役のリスト */
  yakus: YakuItem[];
  /** ドラ明細（役がある場合のみ合算される） */
  doraItems: YakuItem[];
  /** 役のみの合計翻数 */
  yakuHan: number;
  /** ドラ合計翻数 */
  doraHan: number;
  /** 合計翻数 (役なし時は 0) */
  totalHan: number;
  /** 役満数 (通常1、非役満は0) */
  yakumanCount: number;
  /** 役があるか */
  hasYaku: boolean;
}

const WIND_LABELS: Record<number, string> = {
  27: '東',
  28: '南',
  29: '西',
  30: '北',
};

const DRAGON_LABELS: Record<number, string> = {
  31: '白',
  32: '發',
  33: '中',
};

const GREEN_KINDS = new Set([19, 20, 21, 23, 25, 32]); // 2s,3s,4s,6s,8s,發

/**
 * 1つの和了分解 (HandDecomposition) に対して成立する役・ドラをすべて判定する。
 */
export function evaluateYaku(
  decomp: HandDecomposition,
  ctx: YakuContext
): YakuEvaluation {
  const yakus: YakuItem[] = [];
  const yakumanYakus: YakuItem[] = [];

  // --- 天和・地和 ---
  if (ctx.isTenhou) {
    yakumanYakus.push({ id: 'tenhou', name: '天和', han: 13, isYakuman: true });
  } else if (ctx.isChiihou) {
    yakumanYakus.push({ id: 'chiihou', name: '地和', han: 13, isYakuman: true });
  }

  // --- 国士無双 ---
  if (decomp.form === 'kokushi') {
    yakumanYakus.push({
      id: decomp.isKokushi13Wait ? 'kokushi13' : 'kokushi',
      name: decomp.isKokushi13Wait ? '国士無双十三面待ち' : '国士無双',
      han: 13,
      isYakuman: true,
    });
    return buildResult(yakus, yakumanYakus, ctx);
  }

  // --- 七対子 ---
  if (decomp.form === 'chiitoitsu') {
    yakus.push({ id: 'chiitoitsu', name: '七対子', han: 2, isYakuman: false });

    const allKinds = collectAllKinds(decomp);
    // 門前・状況役
    addSituationalYakus(yakus, decomp.isMenzen, ctx);
    // 字一色（七対子形）
    if (allKinds.every(isHonor)) {
      yakumanYakus.push({ id: 'tsuuiisou', name: '字一色', han: 13, isYakuman: true });
    } else {
      addSuitColorYakus(yakus, allKinds, true);
      if (allKinds.every((k) => !isTerminalOrHonor(k))) {
        yakus.push({ id: 'tanyao', name: '断么九', han: 1, isYakuman: false });
      }
      if (allKinds.every(isTerminalOrHonor)) {
        yakus.push({ id: 'honroutou', name: '混老頭', han: 2, isYakuman: false });
      }
    }
    return buildResult(yakus, yakumanYakus, ctx);
  }

  // --- 標準形（4面子1雀頭） ---
  const melds = decomp.melds;
  const pairKind = decomp.pairKind!;
  const allKinds = collectAllKinds(decomp);
  const triplets = melds.filter((m) => m.type === 'koutsu' || m.type === 'kantsu');
  const sequences = melds.filter((m) => m.type === 'shuntsu');
  const concealedTriplets = triplets.filter((m) => m.isConcealed);
  const kans = melds.filter((m) => m.type === 'kantsu');

  // 役満判定
  if (concealedTriplets.length === 4) {
    yakumanYakus.push({
      id: decomp.waitType === 'tanki' ? 'suuankou_tanki' : 'suuankou',
      name: decomp.waitType === 'tanki' ? '四暗刻単騎' : '四暗刻',
      han: 13,
      isYakuman: true,
    });
  }

  const dragonTripletCount = triplets.filter((m) => m.baseKind >= 31).length;
  if (dragonTripletCount === 3) {
    yakumanYakus.push({ id: 'daisangen', name: '大三元', han: 13, isYakuman: true });
  }

  const windTripletCount = triplets.filter(
    (m) => m.baseKind >= 27 && m.baseKind <= 30
  ).length;
  const isWindPair = pairKind >= 27 && pairKind <= 30;
  if (windTripletCount === 4) {
    yakumanYakus.push({ id: 'daisuushii', name: '大四喜', han: 13, isYakuman: true });
  } else if (windTripletCount === 3 && isWindPair) {
    yakumanYakus.push({ id: 'shousuushii', name: '小四喜', han: 13, isYakuman: true });
  }

  if (allKinds.every(isHonor)) {
    yakumanYakus.push({ id: 'tsuuiisou', name: '字一色', han: 13, isYakuman: true });
  }
  if (allKinds.every((k) => isTerminal(k))) {
    yakumanYakus.push({ id: 'chinroutou', name: '清老頭', han: 13, isYakuman: true });
  }
  if (allKinds.every((k) => GREEN_KINDS.has(k))) {
    yakumanYakus.push({ id: 'ryuuiisou', name: '緑一色', han: 13, isYakuman: true });
  }
  if (kans.length === 4) {
    yakumanYakus.push({ id: 'suukantsu', name: '四槓子', han: 13, isYakuman: true });
  }

  // 九蓮宝燈（門前清一色かつ 1112345678999 + 1枚）
  if (decomp.isMenzen && checkChuuren(allKinds)) {
    yakumanYakus.push({ id: 'chuuren', name: '九蓮宝燈', han: 13, isYakuman: true });
  }

  // 役満成立時は通常役を数えない
  if (yakumanYakus.length > 0) {
    return buildResult(yakus, yakumanYakus, ctx);
  }

  // --- 通常役 ---
  addSituationalYakus(yakus, decomp.isMenzen, ctx);

  // 断么九（喰いタンあり）
  if (allKinds.every((k) => !isTerminalOrHonor(k))) {
    yakus.push({ id: 'tanyao', name: '断么九', han: 1, isYakuman: false });
  }

  // 平和（門前・4順子・非役牌雀頭・両面待ち）
  const isValuelessPair =
    pairKind < 27 ||
    (pairKind >= 27 &&
      pairKind <= 30 &&
      pairKind !== ctx.roundWindKind &&
      pairKind !== ctx.seatWindKind);
  if (
    decomp.isMenzen &&
    sequences.length === 4 &&
    isValuelessPair &&
    decomp.waitType === 'ryanmen'
  ) {
    yakus.push({ id: 'pinfu', name: '平和', han: 1, isYakuman: false });
  }

  // 一盃口・二盃口（門前）
  if (decomp.isMenzen && sequences.length >= 2) {
    const seqCounts = new Map<number, number>();
    for (const s of sequences) {
      seqCounts.set(s.baseKind, (seqCounts.get(s.baseKind) ?? 0) + 1);
    }
    let pairSeqs = 0;
    for (const cnt of seqCounts.values()) {
      pairSeqs += Math.floor(cnt / 2);
    }
    if (pairSeqs === 2) {
      yakus.push({ id: 'ryanpeikou', name: '二盃口', han: 3, isYakuman: false });
    } else if (pairSeqs === 1) {
      yakus.push({ id: 'iipeikou', name: '一盃口', han: 1, isYakuman: false });
    }
  }

  // 役牌（三元牌・場風・自風）
  for (const m of triplets) {
    if (m.baseKind >= 31) {
      yakus.push({
        id: `dragon_${m.baseKind}`,
        name: `役牌（${DRAGON_LABELS[m.baseKind]}）`,
        han: 1,
        isYakuman: false,
      });
    } else if (m.baseKind >= 27) {
      if (m.baseKind === ctx.roundWindKind) {
        yakus.push({
          id: 'round_wind',
          name: `場風（${WIND_LABELS[m.baseKind]}）`,
          han: 1,
          isYakuman: false,
        });
      }
      if (m.baseKind === ctx.seatWindKind) {
        yakus.push({
          id: 'seat_wind',
          name: `自風（${WIND_LABELS[m.baseKind]}）`,
          han: 1,
          isYakuman: false,
        });
      }
    }
  }

  // 対々和
  if (triplets.length === 4) {
    yakus.push({ id: 'toitoi', name: '対々和', han: 2, isYakuman: false });
  }

  // 三暗刻
  if (concealedTriplets.length === 3) {
    yakus.push({ id: 'sanankou', name: '三暗刻', han: 2, isYakuman: false });
  }

  // 三槓子
  if (kans.length === 3) {
    yakus.push({ id: 'sankantsu', name: '三槓子', han: 2, isYakuman: false });
  }

  // 小三元
  if (dragonTripletCount === 2 && pairKind >= 31) {
    yakus.push({ id: 'shousangen', name: '小三元', han: 2, isYakuman: false });
  }

  // 三色同順
  if (sequences.length >= 3) {
    const hasSanshoku = checkSanshoku(sequences.map((s) => s.baseKind));
    if (hasSanshoku) {
      yakus.push({
        id: 'sanshoku_doujun',
        name: '三色同順',
        han: decomp.isMenzen ? 2 : 1,
        isYakuman: false,
      });
    }
  }

  // 一気通貫
  if (sequences.length >= 3 && checkIttsu(sequences.map((s) => s.baseKind))) {
    yakus.push({
      id: 'ittsu',
      name: '一気通貫',
      han: decomp.isMenzen ? 2 : 1,
      isYakuman: false,
    });
  }

  // 三色同刻
  if (triplets.length >= 3 && checkSanshoku(triplets.map((t) => t.baseKind))) {
    yakus.push({ id: 'sanshoku_doukou', name: '三色同刻', han: 2, isYakuman: false });
  }

  // 混老頭 / チャンタ / 純チャン
  if (allKinds.every(isTerminalOrHonor)) {
    yakus.push({ id: 'honroutou', name: '混老頭', han: 2, isYakuman: false });
  } else {
    const allGroupsHaveTerminalOrHonor =
      isTerminalOrHonor(pairKind) &&
      melds.every((m) => m.kinds.some(isTerminalOrHonor));
    const allGroupsHaveTerminalOnly =
      isTerminal(pairKind) && melds.every((m) => m.kinds.some(isTerminal));

    if (allGroupsHaveTerminalOnly && sequences.length > 0) {
      yakus.push({
        id: 'junchan',
        name: '純全帯么九',
        han: decomp.isMenzen ? 3 : 2,
        isYakuman: false,
      });
    } else if (allGroupsHaveTerminalOrHonor && sequences.length > 0) {
      yakus.push({
        id: 'chanta',
        name: '混全帯么九',
        han: decomp.isMenzen ? 2 : 1,
        isYakuman: false,
      });
    }
  }

  // 混一色・清一色
  addSuitColorYakus(yakus, allKinds, decomp.isMenzen);

  return buildResult(yakus, yakumanYakus, ctx);
}

function addSituationalYakus(
  yakus: YakuItem[],
  isMenzen: boolean,
  ctx: YakuContext
) {
  if (ctx.isDoubleRiichi) {
    yakus.push({ id: 'double_riichi', name: 'ダブル立直', han: 2, isYakuman: false });
  } else if (ctx.isRiichi) {
    yakus.push({ id: 'riichi', name: '立直', han: 1, isYakuman: false });
  }

  if (ctx.isIppatsu && (ctx.isRiichi || ctx.isDoubleRiichi)) {
    yakus.push({ id: 'ippatsu', name: '一発', han: 1, isYakuman: false });
  }

  if (ctx.isTsumo && isMenzen) {
    yakus.push({ id: 'menzen_tsumo', name: '門前清自摸和', han: 1, isYakuman: false });
  }

  if (ctx.isRinshan) {
    yakus.push({ id: 'rinshan', name: '嶺上開花', han: 1, isYakuman: false });
  }
  if (ctx.isChankan) {
    yakus.push({ id: 'chankan', name: '槍槓', han: 1, isYakuman: false });
  }
  if (ctx.isHaitei && ctx.isTsumo) {
    yakus.push({ id: 'haitei', name: '海底摸月', han: 1, isYakuman: false });
  }
  if (ctx.isHoutei && !ctx.isTsumo) {
    yakus.push({ id: 'houtei', name: '河底撈魚', han: 1, isYakuman: false });
  }
}

function addSuitColorYakus(
  yakus: YakuItem[],
  allKinds: number[],
  isMenzen: boolean
) {
  const suits = new Set(allKinds.map(suitOf));
  const hasHonor = suits.has('honor');
  const numSuits = [...suits].filter((s) => s !== 'honor');

  if (numSuits.length === 1 && !hasHonor) {
    yakus.push({
      id: 'chinitsu',
      name: '清一色',
      han: isMenzen ? 6 : 5,
      isYakuman: false,
    });
  } else if (numSuits.length === 1 && hasHonor) {
    yakus.push({
      id: 'honitsu',
      name: '混一色',
      han: isMenzen ? 3 : 2,
      isYakuman: false,
    });
  }
}

function collectAllKinds(decomp: HandDecomposition): number[] {
  const out: number[] = [];
  if (decomp.form === 'standard') {
    if (decomp.pairKind !== null) {
      out.push(decomp.pairKind, decomp.pairKind);
    }
    for (const m of decomp.melds) {
      out.push(...m.kinds);
    }
  } else if (decomp.form === 'chiitoitsu') {
    // 呼び出し側が使う color 判定用：七対子の場合は手牌の代わりに全牌渡す設計が望ましいが、
    // 簡易評価時は pairKind 等ではなく外部配列を使うべきため、
    // decomp に含められるようにしておく。
    if (decomp.pairKind !== null) out.push(decomp.pairKind);
  }
  return out;
}

/**
 * 七対子・国士用の補助：和了牌を含む14枚から全牌種を参照できるようにするためのラッパー
 */
export function evaluateYakuWithTiles(
  decomp: HandDecomposition,
  all14Kinds: readonly number[],
  ctx: YakuContext
): YakuEvaluation {
  if (decomp.form !== 'chiitoitsu') {
    return evaluateYaku(decomp, ctx);
  }
  const yakus: YakuItem[] = [];
  const yakumanYakus: YakuItem[] = [];

  if (ctx.isTenhou) {
    yakumanYakus.push({ id: 'tenhou', name: '天和', han: 13, isYakuman: true });
  } else if (ctx.isChiihou) {
    yakumanYakus.push({ id: 'chiihou', name: '地和', han: 13, isYakuman: true });
  }

  if (all14Kinds.every(isHonor)) {
    yakumanYakus.push({ id: 'tsuuiisou', name: '字一色', han: 13, isYakuman: true });
    return buildResult(yakus, yakumanYakus, ctx);
  }

  yakus.push({ id: 'chiitoitsu', name: '七対子', han: 2, isYakuman: false });
  addSituationalYakus(yakus, true, ctx);
  addSuitColorYakus(yakus, [...all14Kinds], true);

  if (all14Kinds.every((k) => !isTerminalOrHonor(k))) {
    yakus.push({ id: 'tanyao', name: '断么九', han: 1, isYakuman: false });
  } else if (all14Kinds.every(isTerminalOrHonor)) {
    yakus.push({ id: 'honroutou', name: '混老頭', han: 2, isYakuman: false });
  }

  return buildResult(yakus, yakumanYakus, ctx);
}

function checkSanshoku(baseKinds: number[]): boolean {
  const numBases = baseKinds.filter((k) => k < 27);
  for (let r = 0; r <= 8; r++) {
    if (
      numBases.includes(r) &&
      numBases.includes(9 + r) &&
      numBases.includes(18 + r)
    ) {
      return true;
    }
  }
  return false;
}

function checkIttsu(baseKinds: number[]): boolean {
  for (const offset of [0, 9, 18]) {
    if (
      baseKinds.includes(offset) &&
      baseKinds.includes(offset + 3) &&
      baseKinds.includes(offset + 6)
    ) {
      return true;
    }
  }
  return false;
}

function checkChuuren(allKinds: number[]): boolean {
  if (allKinds.length !== 14) return false;
  const suits = new Set(allKinds.map(suitOf));
  if (suits.size !== 1 || suits.has('honor')) return false;
  const base = Math.floor(allKinds[0] / 9) * 9;
  const counts = new Array<number>(9).fill(0);
  for (const k of allKinds) counts[k - base]++;
  const req = [3, 1, 1, 1, 1, 1, 1, 1, 3];
  let extra = 0;
  for (let i = 0; i < 9; i++) {
    if (counts[i] < req[i]) return false;
    extra += counts[i] - req[i];
  }
  return extra === 1;
}

function buildResult(
  yakus: YakuItem[],
  yakumanYakus: YakuItem[],
  ctx: YakuContext
): YakuEvaluation {
  if (yakumanYakus.length > 0) {
    return {
      yakus: yakumanYakus,
      doraItems: [],
      yakuHan: 13 * yakumanYakus.length,
      doraHan: 0,
      totalHan: 13 * yakumanYakus.length,
      yakumanCount: 1, // 暫定ルール（docs/rules.md参照）：シングル役満扱い
      hasYaku: true,
    };
  }

  const hasYaku = yakus.length > 0;
  const yakuHan = yakus.reduce((sum, y) => sum + y.han, 0);
  const doraItems: YakuItem[] = [];

  if (hasYaku) {
    if (ctx.doraCount > 0) {
      doraItems.push({ id: 'dora', name: 'ドラ', han: ctx.doraCount, isYakuman: false });
    }
    if (ctx.redDoraCount > 0) {
      doraItems.push({
        id: 'aka_dora',
        name: '赤ドラ',
        han: ctx.redDoraCount,
        isYakuman: false,
      });
    }
    if (ctx.uraDoraCount > 0 && (ctx.isRiichi || ctx.isDoubleRiichi)) {
      doraItems.push({
        id: 'ura_dora',
        name: '裏ドラ',
        han: ctx.uraDoraCount,
        isYakuman: false,
      });
    }
  }

  const doraHan = doraItems.reduce((sum, d) => sum + d.han, 0);
  return {
    yakus,
    doraItems,
    yakuHan,
    doraHan,
    totalHan: hasYaku ? yakuHan + doraHan : 0,
    yakumanCount: 0,
    hasYaku,
  };
}
