import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDeck136,
  createWallAndDeal,
  doraKindFromIndicator,
  drawFromLiveWall,
  drawRinshanTile,
  getUraDoraIndicators,
  getVisibleDoraIndicators,
  revealNextDoraIndicator,
  TOTAL_TILE_COUNT,
} from '../wall.ts';
import {
  computeShanten,
  computeWaits,
  evaluateTenpaiAndFuriten,
} from '../handEvaluator.ts';
import { evaluateHandScore } from '../scoring.ts';
import type { YakuContext } from '../yaku.ts';

function baseCtx(overrides: Partial<YakuContext> = {}): YakuContext {
  return {
    isTsumo: false,
    isRiichi: false,
    isDoubleRiichi: false,
    isIppatsu: false,
    isHaitei: false,
    isHoutei: false,
    isRinshan: false,
    isChankan: false,
    isTenhou: false,
    isChiihou: false,
    roundWindKind: 27, // 東
    seatWindKind: 28,  // 南
    doraCount: 0,
    redDoraCount: 0,
    uraDoraCount: 0,
    ...overrides,
  };
}

// 0-8: 1m-9m, 9-17: 1p-9p, 18-26: 1s-9s, 27-30: ESWN, 31-33: 白發中

test('136枚の牌管理と山・嶺上ツモでも総数136枚が保存される', () => {
  const deck = createDeck136();
  assert.equal(deck.length, TOTAL_TILE_COUNT);
  const redCount = deck.filter((t) => t.isRed).length;
  assert.equal(redCount, 3, '赤ドラは各色1枚の計3枚');

  const { wall: w0, hands } = createWallAndDeal();
  const initialSum =
    w0.liveWall.length +
    w0.deadWall.length +
    hands.reduce((acc, h) => acc + h.length, 0);
  assert.equal(initialSum, 136);
  assert.equal(w0.deadWall.length, 14);
  assert.equal(w0.liveWall.length, 70);

  const doraBefore = getVisibleDoraIndicators(w0);
  const uraBefore = getUraDoraIndicators(w0);
  assert.equal(doraBefore.length, 1);
  assert.equal(uraBefore.length, 1);

  const drawn = drawFromLiveWall(w0);
  assert.ok(drawn.tile);
  const rinshan = drawRinshanTile(drawn.wall);
  assert.ok(rinshan.tile);
  const afterKan = revealNextDoraIndicator(rinshan.wall);

  const doraAfter = getVisibleDoraIndicators(afterKan);
  assert.equal(doraAfter.length, 2);
  assert.equal(doraAfter[0].uid, doraBefore[0].uid, 'カン後も既存表ドラ表示牌がずれない');
  assert.equal(afterKan.deadWall.length, 14, '王牌14枚維持');
  assert.equal(
    afterKan.liveWall.length + afterKan.deadWall.length + 52 + 2,
    136,
    '総数136枚が常に保存される'
  );
  assert.equal(doraKindFromIndicator(8), 0, '九萬表示→一萬ドラ');
  assert.equal(doraKindFromIndicator(30), 27, '北表示→東ドラ');
  assert.equal(doraKindFromIndicator(33), 31, '中表示→白ドラ');
});

test('満貫：リーチ・一発・門前ツモ・平和・赤ドラ1（子 2000・4000点）', () => {
  // 234m 567p 345678s 99p (5pは赤ドラ1と仮定) 和了牌: 8s
  const hand14 = [1, 2, 3, 13, 14, 15, 20, 21, 22, 23, 24, 25, 17, 17];
  const res = evaluateHandScore(
    hand14,
    [],
    25,
    false,
    baseCtx({ isTsumo: true, isRiichi: true, isIppatsu: true, redDoraCount: 1 })
  );
  assert.equal(res.isValid, true);
  assert.equal(res.han, 5);
  assert.equal(res.tierLabel, '満貫');
  assert.equal(res.tsumoNonDealerPay, 2000);
  assert.equal(res.tsumoDealerPay, 4000);
  assert.equal(res.scoreDisplay, '2000・4000点');
});

test('跳満：門前清一色（6翻・子ロン 12000点）', () => {
  // 1112345678999m + 5m (清一色・一盃口/平和でなくとも清一色6翻以上、ここは111234567789m+789? 234567m+111m+456m+88m)
  // 111m 234m 456m 789m 55m (待ち: 7m, 役: 清一色6 + 一気通貫2? いや 111m 234m 567m 678m 99m: 9m単騎)
  const hand14 = [0, 0, 0, 1, 2, 3, 1, 2, 3, 4, 5, 6, 8, 8]; // 111 22 33 44 5 6 7 99m -> 111 + 234 + 234 + 567 + 99m (清一色6 + 一盃口1 = 7翻 跳満)
  const res = evaluateHandScore(
    hand14,
    [],
    6,
    false,
    baseCtx({ isTsumo: false })
  );
  assert.equal(res.isValid, true);
  assert.equal(res.han, 7);
  assert.equal(res.tierLabel, '跳満');
  assert.equal(res.ronPoints, 12000);
  assert.equal(res.scoreDisplay, '12000点');
});

test('役満：四暗刻（親ツモ 16000点オール）', () => {
  // 111m 555p 888s 東東東 中中 (ツモ: 8s)
  const hand14 = [0, 0, 0, 13, 13, 13, 25, 25, 25, 27, 27, 27, 33, 33];
  const res = evaluateHandScore(
    hand14,
    [],
    25,
    true,
    baseCtx({ isTsumo: true, seatWindKind: 27 })
  );
  assert.equal(res.isValid, true);
  assert.equal(res.tierLabel, '役満');
  assert.ok(res.yakus.some((y) => y.id === 'suuankou'));
  assert.equal(res.tsumoDealerPay, 16000);
  assert.equal(res.scoreDisplay, '16000点オール');
});

test('七対子：25符2翻（子ロン 1600点）と七対子＋断么九＋ドラ2（満貫8000点）', () => {
  // 22m 44m 66p 88p 33s 77s 東東 (ロン: 東)
  const chiitoi2 = [1, 1, 3, 3, 14, 14, 16, 16, 20, 20, 24, 24, 27, 27];
  const res1 = evaluateHandScore(chiitoi2, [], 27, false, baseCtx());
  assert.equal(res1.isValid, true);
  assert.equal(res1.fu, 25);
  assert.equal(res1.han, 2);
  assert.equal(res1.ronPoints, 1600);
  assert.ok(res1.yakus.some((y) => y.id === 'chiitoitsu'));

  // 22m 55m 33p 66p 44s 77s 88s + ドラ2 (七対子2 + 断么九1 + ドラ2 = 5翻満貫)
  const chiitoiMangan = [1, 1, 4, 4, 11, 11, 14, 14, 21, 21, 24, 24, 25, 25];
  const res2 = evaluateHandScore(
    chiitoiMangan,
    [],
    25,
    false,
    baseCtx({ doraCount: 2 })
  );
  assert.equal(res2.isValid, true);
  assert.equal(res2.han, 5);
  assert.equal(res2.tierLabel, '満貫');
  assert.equal(res2.ronPoints, 8000);
});

test('国士無双（通常・十三面待ち）の判定と点数計算（子ロン 32000点）', () => {
  // 1m 9m 1p 9p 1s 9s 東南西北白發中 + 1m (ロン: 9m -> 通常国士)
  const kokushiHand = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33, 0];
  const resNormal = evaluateHandScore(kokushiHand, [], 8, false, baseCtx());
  assert.equal(resNormal.isValid, true);
  assert.equal(resNormal.tierLabel, '役満');
  assert.ok(resNormal.yakus.some((y) => y.id === 'kokushi'));
  assert.equal(resNormal.ronPoints, 32000);

  // 13面待ち (和了牌が0＝雀頭になった牌)
  const res13 = evaluateHandScore(kokushiHand, [], 0, false, baseCtx());
  assert.equal(res13.isValid, true);
  assert.ok(res13.yakus.some((y) => y.id === 'kokushi13'));
  assert.equal(res13.ronPoints, 32000);
});

test('役なし（ドラのみ）は和了不可になること', () => {
  // 123m 234p 456p 789s 99s で嵌張 3p(11) ロン → 役なし（平和なし・タンヤオなし）
  const noYakuHand = [0, 1, 2, 10, 11, 12, 12, 13, 14, 24, 25, 26, 26, 26];
  const res = evaluateHandScore(
    noYakuHand,
    [],
    11,
    false,
    baseCtx({ doraCount: 2 })
  );
  assert.equal(res.isValid, false);
  assert.equal(res.ronPoints, 0);
});

test('フリテン判定：捨て牌フリテン・同巡フリテン・リーチ後フリテン', () => {
  // 123m 456p 789s 23p 88s (23456p なので待ち: 1p(9), 4p(12), 7p(15))
  const hand13 = [0, 1, 2, 12, 13, 14, 24, 25, 26, 10, 11, 25, 25];
  assert.equal(computeShanten(hand13, 0), 0);
  const waits = computeWaits(hand13, []);
  assert.deepEqual(waits, [9, 12, 15]);

  // 捨て牌に 1p(9) がある → フリテン
  const riverFuriten = evaluateTenpaiAndFuriten(hand13, [], [9, 30], false, false);
  assert.equal(riverFuriten.isTenpai, true);
  assert.equal(riverFuriten.isRiverFuriten, true);
  assert.equal(riverFuriten.isFuriten, true);

  // 捨て牌になくても同巡フリテン → フリテン
  const tempFuriten = evaluateTenpaiAndFuriten(hand13, [], [30, 31], true, false);
  assert.equal(tempFuriten.isRiverFuriten, false);
  assert.equal(tempFuriten.isFuriten, true);

  // リーチ後見逃しフリテン → フリテン
  const riichiFuriten = evaluateTenpaiAndFuriten(hand13, [], [30], false, true);
  assert.equal(riichiFuriten.isFuriten, true);

  // どれにも該当しない → フリテンなし
  const clean = evaluateTenpaiAndFuriten(hand13, [], [30, 31], false, false);
  assert.equal(clean.isFuriten, false);
});
