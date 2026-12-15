import {
  decomposeWinningHands,
  type HandDecomposition,
  isTerminalOrHonor,
  type OpenMeld,
} from './handEvaluator.ts';
import {
  evaluateYakuWithTiles,
  type YakuContext,
  type YakuEvaluation,
  type YakuItem,
} from './yaku.ts';

export interface ScoreCalculationResult {
  /** 役があり和了可能か */
  isValid: boolean;
  /** 採用された最良分解 */
  decomposition: HandDecomposition | null;
  /** 成立役＋ドラ一覧 */
  yakus: YakuItem[];
  /** 役合計翻数（ドラ含まず） */
  yakuHan: number;
  /** ドラ翻数 */
  doraHan: number;
  /** 合計翻数 */
  han: number;
  /** 符 */
  fu: number;
  /** 基本点 */
  basePoints: number;
  /** 満貫・跳満などの等級名（満貫未満は空文字） */
  tierLabel: string;
  /** ロン時の合計獲得点数（本場・供託除く） */
  ronPoints: number;
  /** ツモ時の親支払い点数 */
  tsumoDealerPay: number;
  /** ツモ時の子支払い点数 */
  tsumoNonDealerPay: number;
  /** ツモ時の合計獲得点数（本場・供託除く） */
  tsumoTotalPoints: number;
  /** 表示用点数テキスト (例: "8000点", "2000・4000点") */
  scoreDisplay: string;
}

function ceil100(x: number): number {
  return Math.ceil(x / 100) * 100;
}

/**
 * 符計算。
 * - 七対子は 25符固定
 * - 門前平和ツモは 20符固定
 * - 喰い平和形ロンは 30符固定
 * - それ以外は 20 + 門前ロン10 + ツモ2 + 面子符 + 雀頭符 + 待ち符 を10符単位で切り上げ
 */
export function calculateFu(
  decomp: HandDecomposition,
  yakus: readonly YakuItem[],
  ctx: Pick<YakuContext, 'isTsumo' | 'roundWindKind' | 'seatWindKind'>
): number {
  if (decomp.form === 'kokushi') return 30;
  if (decomp.form === 'chiitoitsu') return 25;

  const hasPinfu = yakus.some((y) => y.id === 'pinfu');
  if (hasPinfu && ctx.isTsumo) return 20;
  if (hasPinfu && !ctx.isTsumo) return 30;

  let fu = 20;

  if (decomp.isMenzen && !ctx.isTsumo) {
    fu += 10;
  } else if (ctx.isTsumo) {
    fu += 2;
  }

  // 面子符
  for (const m of decomp.melds) {
    if (m.type === 'koutsu') {
      const base = m.isConcealed ? 4 : 2;
      fu += isTerminalOrHonor(m.baseKind) ? base * 2 : base;
    } else if (m.type === 'kantsu') {
      const base = m.isConcealed ? 16 : 8;
      fu += isTerminalOrHonor(m.baseKind) ? base * 2 : base;
    }
  }

  // 雀頭符（三元牌 +2、場風・自風各 +2、連風牌は 4符）
  const p = decomp.pairKind;
  if (p !== null) {
    if (p >= 31) fu += 2;
    if (p === ctx.roundWindKind) fu += 2;
    if (p === ctx.seatWindKind) fu += 2;
  }

  // 待ち符
  if (
    decomp.waitType === 'kanchan' ||
    decomp.waitType === 'penchan' ||
    decomp.waitType === 'tanki'
  ) {
    fu += 2;
  }

  // 喰い平和形ロン（20符のまま加算が一切ない場合）は30符
  if (!decomp.isMenzen && !ctx.isTsumo && fu === 20) {
    return 30;
  }

  return Math.ceil(fu / 10) * 10;
}

/**
 * 翻・符から基本点と等級ラベルを求める。
 */
export function calculateBasePoints(
  han: number,
  fu: number,
  yakumanCount: number = 0
): { basePoints: number; tierLabel: string } {
  if (yakumanCount > 0) {
    return { basePoints: 8000 * yakumanCount, tierLabel: '役満' };
  }
  if (han >= 13) return { basePoints: 8000, tierLabel: '数え役満' };
  if (han >= 11) return { basePoints: 6000, tierLabel: '三倍満' };
  if (han >= 8) return { basePoints: 4000, tierLabel: '倍満' };
  if (han >= 6) return { basePoints: 3000, tierLabel: '跳満' };
  if (han === 5 || (han === 4 && fu >= 40) || (han === 3 && fu >= 70)) {
    return { basePoints: 2000, tierLabel: '満貫' };
  }
  const raw = fu * Math.pow(2, han + 2);
  if (raw >= 2000) {
    return { basePoints: 2000, tierLabel: '満貫' };
  }
  return { basePoints: raw, tierLabel: '' };
}

/**
 * 和了手牌（面前牌＋副露）から高点法に基づき最良の点数計算結果を返す。
 */
export function evaluateHandScore(
  concealedKindsWithWin: readonly number[],
  openMelds: readonly OpenMeld[],
  winKind: number,
  isDealer: boolean,
  ctx: YakuContext
): ScoreCalculationResult {
  const allKinds: number[] = [...concealedKindsWithWin];
  for (const m of openMelds) {
    allKinds.push(...m.kinds);
  }

  const decompositions = decomposeWinningHands(
    concealedKindsWithWin,
    openMelds,
    winKind,
    ctx.isTsumo
  );

  let best: ScoreCalculationResult | null = null;

  for (const decomp of decompositions) {
    const evalYaku: YakuEvaluation = evaluateYakuWithTiles(decomp, allKinds, ctx);
    if (!evalYaku.hasYaku) continue;

    const fu = calculateFu(decomp, evalYaku.yakus, ctx);
    const { basePoints, tierLabel } = calculateBasePoints(
      evalYaku.totalHan,
      fu,
      evalYaku.yakumanCount
    );

    const ronPoints = isDealer ? ceil100(basePoints * 6) : ceil100(basePoints * 4);
    const tsumoDealerPay = ceil100(basePoints * 2);
    const tsumoNonDealerPay = ceil100(basePoints);
    const tsumoTotalPoints = isDealer
      ? tsumoDealerPay * 3
      : tsumoDealerPay + tsumoNonDealerPay * 2;
    const effectiveTotal = ctx.isTsumo ? tsumoTotalPoints : ronPoints;

    const scoreDisplay = !ctx.isTsumo
      ? `${ronPoints}点`
      : isDealer
        ? `${tsumoDealerPay}点オール`
        : `${tsumoNonDealerPay}・${tsumoDealerPay}点`;

    const candidate: ScoreCalculationResult = {
      isValid: true,
      decomposition: decomp,
      yakus: [...evalYaku.yakus, ...evalYaku.doraItems],
      yakuHan: evalYaku.yakuHan,
      doraHan: evalYaku.doraHan,
      han: evalYaku.totalHan,
      fu,
      basePoints,
      tierLabel,
      ronPoints,
      tsumoDealerPay,
      tsumoNonDealerPay,
      tsumoTotalPoints,
      scoreDisplay,
    };

    if (
      !best ||
      effectiveTotal > (ctx.isTsumo ? best.tsumoTotalPoints : best.ronPoints) ||
      (effectiveTotal === (ctx.isTsumo ? best.tsumoTotalPoints : best.ronPoints) &&
        candidate.han > best.han)
    ) {
      best = candidate;
    }
  }

  if (best) return best;

  return {
    isValid: false,
    decomposition: null,
    yakus: [],
    yakuHan: 0,
    doraHan: 0,
    han: 0,
    fu: 0,
    basePoints: 0,
    tierLabel: '',
    ronPoints: 0,
    tsumoDealerPay: 0,
    tsumoNonDealerPay: 0,
    tsumoTotalPoints: 0,
    scoreDisplay: '0点（役なし）',
  };
}
