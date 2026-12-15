import { tileName } from '../../mahjong.ts';
import { buildVisibleTileCounts, type CpuVisibleView } from './cpuAi.ts';
import {
  computeShanten,
  computeUkeire,
  computeWaits,
  isHonor,
} from './handEvaluator.ts';
import { doraKindFromIndicator } from './wall.ts';

export interface DiscardRecommendation {
  tileUid: number;
  kind: number;
  tileLabel: string;
  shantenAfter: number;
  ukeireTotal: number;
  ukeireKinds: number[];
  waits: number[];
  isSafeAgainstRiichi: boolean;
  reason: string;
}

function shantenLabel(s: number): string {
  if (s === 0) return '聴牌（テンパイ）';
  if (s === 1) return '一向聴（イーシャンテン）';
  return `${s}向聴`;
}

/**
 * 初心者サポート ON 時に人間プレイヤーへ提示する打牌候補と理由解説を生成する。
 */
export function buildBeginnerRecommendations(
  view: CpuVisibleView
): DiscardRecommendation[] {
  if (view.hand.length === 0) return [];
  const visibleCounts = buildVisibleTileCounts(view);
  const anyoneRiichi = view.allRiichi.some((r, idx) => r && idx !== view.seatIndex);
  const doraKinds = new Set(
    view.doraIndicators.map((d) => doraKindFromIndicator(d.kind))
  );

  // 同種牌で重複候補を出さない（赤でない方を優先提案）
  const seenKinds = new Set<number>();
  const scored: {
    rec: DiscardRecommendation;
    rankScore: number;
  }[] = [];

  const sortedHand = [...view.hand].sort((a, b) => {
    if (a.kind !== b.kind) return a.kind - b.kind;
    return Number(a.isRed) - Number(b.isRed);
  });

  for (const tile of sortedHand) {
    if (seenKinds.has(tile.kind)) continue;
    seenKinds.add(tile.kind);

    const rest = view.hand.filter((t) => t.uid !== tile.uid);
    const restKinds = rest.map((t) => t.kind);
    const sh = computeShanten(restKinds, view.ownMelds.length);
    const uke = computeUkeire(restKinds, view.ownMelds, visibleCounts);
    const waits = sh === 0 ? computeWaits(restKinds, view.ownMelds) : [];

    let isSafe = false;
    if (anyoneRiichi) {
      isSafe = view.allRiverKinds.some(
        (river, idx) => idx !== view.seatIndex && view.allRiichi[idx] && river.includes(tile.kind)
      );
    }

    let rankScore = -sh * 120 + uke.total * 4;
    if (tile.isRed) rankScore -= 18;
    if (doraKinds.has(tile.kind)) rankScore -= 16;
    if (anyoneRiichi && isSafe) rankScore += 55;
    if (isHonor(tile.kind)) rankScore += 2;

    const tileLabel = `${tile.isRed ? '赤' : ''}${tileName(tile.kind)}`;
    const reasons: string[] = [];

    if (sh === 0) {
      const waitText =
        waits.length > 0 ? waits.map((w) => tileName(w)).join('・') : 'なし';
      reasons.push(`聴牌（待ち：${waitText}／残り${uke.total}枚）になります。`);
    } else {
      reasons.push(
        `${shantenLabel(sh)}になり、有効牌の受け入れは${uke.kinds.length}種・残り${uke.total}枚です。`
      );
    }

    if (anyoneRiichi && isSafe) {
      reasons.push('リーチ者の現物（すでに捨てられている牌）のため安全です。');
    } else if (tile.isRed || doraKinds.has(tile.kind)) {
      reasons.push('ドラ牌のため、他候補と受け入れが同じなら残す選択もあります。');
    } else if (isHonor(tile.kind)) {
      reasons.push('孤立しやすい字牌を整理し、数牌の伸びを保ちます。');
    }

    scored.push({
      rec: {
        tileUid: tile.uid,
        kind: tile.kind,
        tileLabel,
        shantenAfter: sh,
        ukeireTotal: uke.total,
        ukeireKinds: uke.kinds,
        waits,
        isSafeAgainstRiichi: isSafe,
        reason: reasons.join(' '),
      },
      rankScore,
    });
  }

  scored.sort((a, b) => b.rankScore - a.rankScore);
  return scored.slice(0, 3).map((s) => s.rec);
}
