import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVisibleViewForSeat,
  playerDiscard,
  playerRespondToClaim,
  playerTsumo,
  proceedToNextRound,
  startMatch,
  stepCpu,
  verifyTileConservation,
  evaluateTsumoOpportunity,
  getValidRiichiDiscardUids,
  type GameState,
} from '../gameEngine.ts';
import {
  CPU_CHARACTERS,
  cpuChooseDiscard,
  type CpuDifficulty,
  type CpuPersonalityId,
} from '../cpuAi.ts';
import { buildBeginnerRecommendations } from '../beginnerAdvisor.ts';

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('東風戦を最後まで通しでプレイでき、全手番で136枚が保存される', () => {
  const rng = createSeededRng(20261215);
  let state = startMatch(
    {
      mode: 'tonpuu',
      playerName: 'Tester',
      difficulty: 'standard',
      cpuLineup: ['gentleman', 'adventurer', 'scholar'],
    },
    rng
  );

  let steps = 0;
  const maxSteps = 2500;

  while (state.phase !== 'match_result' && steps < maxSteps) {
    const conserved = verifyTileConservation(state);
    assert.equal(
      conserved.ok,
      true,
      `Step ${steps} (${state.phase}): 136枚保存違反 total=${conserved.totalCount}, unique=${conserved.uniqueCount}`
    );

    if (state.phase === 'player_turn') {
      const tsumo = evaluateTsumoOpportunity(state, 0);
      if (tsumo) {
        state = playerTsumo(state);
      } else {
        const view = buildVisibleViewForSeat(state, 0);
        const recs = buildBeginnerRecommendations(view);
        assert.ok(recs.length > 0, '初心者サポート候補が生成されること');
        const human = state.players[0];
        const tileUid = human.isRiichi
          ? human.hand[human.hand.length - 1].uid
          : recs[0].tileUid;
        const validRiichi = getValidRiichiDiscardUids(state, 0);
        state = playerDiscard(state, tileUid, validRiichi.has(tileUid));
      }
    } else if (state.phase === 'cpu_turn') {
      state = stepCpu(state, rng);
    } else if (state.phase === 'claim_prompt' && state.pendingClaim) {
      const ronOpt = state.pendingClaim.humanOptions.find((o) => o.type === 'ron');
      if (ronOpt) {
        state = playerRespondToClaim(state, 'ron');
      } else {
        state = playerRespondToClaim(state, 'pass');
      }
    } else if (state.phase === 'round_result') {
      // JSON シリアライズ／復元テストも途中局で挟む
      const restored = JSON.parse(JSON.stringify(state)) as GameState;
      state = proceedToNextRound(restored, rng);
    }
    steps++;
  }

  assert.equal(state.phase, 'match_result', '東風戦が途中で止まらず終局すること');
  assert.ok(state.finalStandings && state.finalStandings.length === 4);
  const finalTotalScore = state.players.reduce((sum, p) => sum + p.score, 0);
  assert.equal(finalTotalScore, 100000, '4人の合計点数は常に100,000点（25,000×4）');
});

test('CPU 4キャラクター × 3難易度が独立して動作し、非公開情報（山・他家手牌）を受け取らない', () => {
  const rng = createSeededRng(777);
  const state = startMatch(
    {
      mode: 'tonpuu',
      playerName: 'Observer',
      difficulty: 'master',
      cpuLineup: ['gentleman', 'lady', 'adventurer'],
    },
    rng
  );

  // 席1の公開ビューを検証
  const view = buildVisibleViewForSeat(state, 1);
  const viewKeys = Object.keys(view);
  assert.equal(viewKeys.includes('liveWall'), false);
  assert.equal(viewKeys.includes('deadWall'), false);
  assert.equal(viewKeys.includes('players'), false);
  assert.equal(view.hand.length, 13);

  const difficulties: CpuDifficulty[] = ['beginner', 'standard', 'master'];
  for (const char of CPU_CHARACTERS) {
    for (const diff of difficulties) {
      // 14枚状態にして全キャラ×全難易度で合法打牌を選べるか検証
      const fake14 = [...state.players[1].hand, state.wall.liveWall[0]];
      const view14 = { ...view, hand: fake14 };
      const decision = cpuChooseDiscard(
        view14,
        char.id as CpuPersonalityId,
        diff,
        new Set(),
        rng
      );
      assert.ok(
        fake14.some((t) => t.uid === decision.tileUid),
        `${char.codeName} (${diff}) が自分の手牌から合法打牌を選択すること`
      );
    }
  }
});

test('ダブロン時は頭ハネで放銃者から反時計回りに最も近い和了者のみ成立する', () => {
  const rng = createSeededRng(99);
  const base = startMatch(
    {
      mode: 'tonpuu',
      playerName: 'Player0',
      difficulty: 'standard',
    },
    rng
  );

  // 席0が 27(東) を捨てて、席1(南)と席2(西)が両方 東待ちでロン可能な状況を作る
  // 席0の手牌に 27(東) を1枚確保し、席1・席2を平和系でなく役牌東シャボでロン可能にする
  // 席1: 123m 456p 789s 11p 27,27 (13枚, 27=東で自風? 席1は南なので場風東の刻子で役あり!)
  // 席2: 234m 567p 345s 99s 27,27 (13枚, 場風東の刻子で役あり!)
  const p0Hand = [
    { uid: 108, kind: 27, isRed: false }, // 東
    ...base.players[0].hand.slice(0, 13),
  ];
  const makeWaitEastHand = (kinds: number[], uidOffset: number) =>
    kinds.map((k, i) => ({ uid: uidOffset + i, kind: k, isRed: false }));

  const testState: GameState = {
    ...base,
    roundIndex: 0, // 東場 (27=東が場風)
    dealerSeat: 0,
    phase: 'player_turn',
    currentTurnSeat: 0,
    players: [
      { ...base.players[0], hand: p0Hand },
      {
        ...base.players[1],
        hand: makeWaitEastHand([0, 1, 2, 12, 13, 14, 24, 25, 26, 9, 9, 27, 27], 200),
      },
      {
        ...base.players[2],
        hand: makeWaitEastHand([1, 2, 3, 13, 14, 15, 20, 21, 22, 26, 26, 27, 27], 300),
      },
      base.players[3],
    ],
  };

  const afterDiscard = playerDiscard(testState, 108, false);
  assert.equal(afterDiscard.phase, 'round_result');
  assert.ok(afterDiscard.lastRoundSummary);
  assert.equal(afterDiscard.lastRoundSummary.type, 'ron');
  if (afterDiscard.lastRoundSummary.type === 'ron') {
    assert.equal(
      afterDiscard.lastRoundSummary.winnerSeat,
      1,
      '席0の放銃に対し、席1と席2が同時ロン可能なときは頭ハネで席1のみ勝つ'
    );
  }
});
