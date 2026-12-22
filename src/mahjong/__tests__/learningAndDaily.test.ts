import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeDiscard } from '../../../mahjong.ts';
import {
  ACADEMY_LESSONS,
  checkAcademyQuizAnswer,
  evaluateAcademyExample,
  evaluateDefenseAnswer,
  evaluateDiscardAnswer,
  evaluateWaitAnswer,
  getDailyChallengeForDate,
  STRATEGY_DEFENSE_PROBLEMS,
  STRATEGY_DISCARD_PROBLEMS,
  STRATEGY_WAIT_PROBLEMS,
} from '../learningData.ts';
import { computeWaits } from '../handEvaluator.ts';
import { migrateSaveData } from '../../storage/localStorageAdapter.ts';
import { SAVE_DATA_VERSION } from '../../storage/types.ts';

test('ACADEMY 全レッスンの実例手牌と理解クイズが麻雀エンジン判定と一致する', () => {
  assert.ok(ACADEMY_LESSONS.length >= 8);

  for (const lesson of ACADEMY_LESSONS) {
    const exampleRes = evaluateAcademyExample(lesson);
    if (lesson.id === 'acad-rule-yaku-required') {
      assert.equal(exampleRes.isValid, false, '役なし実例はエンジンでも和了不可');
    } else {
      assert.equal(
        exampleRes.isValid,
        true,
        `${lesson.id} の実例手牌がエンジンで和了成立すること`
      );
    }

    // クイズの1番目の選択肢（正解設定）または2番目がエンジン判定で正解になることを検証
    const choices = lesson.quiz.candidateChoices ?? [];
    assert.ok(choices.length >= 2, `${lesson.id} に選択肢があること`);
    const results = choices.map((c) => checkAcademyQuizAnswer(lesson, c.value));
    assert.equal(
      results.some((r) => r.isCorrect),
      true,
      `${lesson.id} の選択肢にエンジン判定の正解が含まれること`
    );
    assert.equal(
      results.some((r) => !r.isCorrect),
      true,
      `${lesson.id} の選択肢に不正解も含まれること`
    );
  }
});

test('STRATEGY 何切る問題の正解が mahjong.ts analyzeDiscard() と完全一致する', () => {
  for (const prob of STRATEGY_DISCARD_PROBLEMS) {
    assert.equal(prob.hand14.length, 14, `${prob.id} は14枚`);
    const engineExpected = analyzeDiscard(prob.hand14);
    assert.ok(engineExpected.bestDiscards.length >= 1);

    const bestChoice = engineExpected.bestDiscards[0];
    const evalBest = evaluateDiscardAnswer(prob, bestChoice);
    assert.equal(evalBest.isCorrect, true, `${prob.id} 最善手は正解`);
    assert.deepEqual(evalBest.bestKinds, engineExpected.bestDiscards);
    assert.equal(evalBest.bestShanten, engineExpected.shantenAfter);
    assert.equal(evalBest.bestUkeireTotal, engineExpected.ukeireTotal);

    // 最善手以外の牌を選んだ場合は不正解になり、解説が返ること
    const nonBest = prob.hand14.find((k) => !engineExpected.bestDiscards.includes(k));
    if (nonBest !== undefined) {
      const evalWrong = evaluateDiscardAnswer(prob, nonBest);
      assert.equal(evalWrong.isCorrect, false, `${prob.id} 非最善手は不正解`);
      assert.ok(evalWrong.explanation.length > 10);
    }
  }
});

test('STRATEGY 待ち牌問題の正解が handEvaluator computeWaits() と完全一致する', () => {
  for (const prob of STRATEGY_WAIT_PROBLEMS) {
    assert.equal(prob.hand13.length, 13, `${prob.id} は13枚`);
    const expectedWaits = computeWaits(prob.hand13, []);
    assert.ok(expectedWaits.length >= 1, `${prob.id} に待ちがあること`);

    const evalRight = evaluateWaitAnswer(prob, expectedWaits);
    assert.equal(evalRight.isCorrect, true, `${prob.id} 全待ち選択で正解`);
    assert.deepEqual(evalRight.engineWaits, expectedWaits);

    // 1つ欠けた回答は不正解
    const partial = expectedWaits.length > 1 ? expectedWaits.slice(0, 1) : [33];
    if (partial[0] !== expectedWaits[0] || expectedWaits.length > 1) {
      const evalWrong = evaluateWaitAnswer(prob, partial);
      assert.equal(evalWrong.isCorrect, false, `${prob.id} 過不足ありは不正解`);
    }
  }
});

test('STRATEGY 安全牌問題の正解が cpuAi.ts 安全度評価エンジンと一致する', () => {
  // 各問題が意図した守備理論（現物・3枚見え字牌・筋・壁）をエンジンが最善として返すか検証
  const expectedTopByProblem: Record<string, number> = {
    'str-def-1': 27, // 現物 東
    'str-def-2': 31, // 3枚見え 白
    'str-def-3': 0,  // 四萬切りの筋 一萬
    'str-def-4': 10, // 三筒4枚見えの壁 二筒
  };

  for (const prob of STRATEGY_DEFENSE_PROBLEMS) {
    assert.equal(prob.hand14.length, 14, `${prob.id} は14枚`);
    const expectedSafeKind = expectedTopByProblem[prob.id];
    const res = evaluateDefenseAnswer(prob, expectedSafeKind);
    assert.equal(
      res.isCorrect,
      true,
      `${prob.id}: エンジン最善 (${res.bestKinds.join(',')}) に ${expectedSafeKind} が含まれること`
    );
    assert.ok(res.explanation.length > 10);
  }
});

test('デイリーチャレンジは日付文字列によって一意に決定される', () => {
  const d1a = getDailyChallengeForDate('2026-12-22');
  const d1b = getDailyChallengeForDate('2026-12-22');
  assert.equal(d1a.dateKey, '2026-12-22');
  assert.equal(d1a.problem.id, d1b.problem.id, '同じ日付なら同じ問題が選ばれる');

  const distinctIds = new Set<string>();
  for (let day = 20; day <= 31; day++) {
    const c = getDailyChallengeForDate(`2026-12-${day}`);
    distinctIds.add(c.problem.id);
  }
  assert.ok(distinctIds.size >= 4, '日付が変わると日替わりで異なる問題が出題される');
});

test('ストレージ v2 から v3 へのマイグレーションで設定・中断対局・戦績を壊さない', () => {
  const v2Raw = {
    version: 2,
    updatedAt: '2026-12-22T00:00:00.000Z',
    settings: {
      playerName: 'Lady Eleanor',
      difficulty: 'master',
      beginnerSupport: true,
      soundEnabled: false,
      tileAssist: true,
    },
    activeMatchSlot: {
      matchId: 'm-123',
      mode: 'tonpuu',
      roundLabel: '東二局',
      turnCount: 15,
      playerScore: 27000,
      savedAt: '2026-12-22T00:00:00.000Z',
      engineSnapshot: { roundIndex: 1 },
    },
    matchRecords: [
      {
        matchId: 'm-old',
        mode: 'tonpuu',
        difficulty: 'standard',
        playedAt: '2026-12-21T00:00:00.000Z',
        humanRank: 1,
        humanScore: 34000,
        roundsPlayed: 4,
        standings: [],
      },
    ],
  };

  const migrated = migrateSaveData(v2Raw);
  assert.equal(migrated.version, SAVE_DATA_VERSION);
  assert.equal(migrated.settings.playerName, 'Lady Eleanor');
  assert.equal(migrated.settings.difficulty, 'master');
  assert.equal(migrated.activeMatchSlot?.matchId, 'm-123');
  assert.equal(migrated.activeMatchSlot?.roundLabel, '東二局');
  assert.equal(migrated.matchRecords.length, 1);
  assert.deepEqual(migrated.learningProgress.academyCompletedIds, []);
  assert.equal(migrated.learningProgress.totalAnswered, 0);
});
