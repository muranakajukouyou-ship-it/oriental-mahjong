// 麻雀ロジック：牌は 0-33 で表す
// 0-8: 萬子1-9 / 9-17: 筒子1-9 / 18-26: 索子1-9 / 27-33: 東南西北白發中

export const HONOR_NAMES = ["東", "南", "西", "北", "白", "發", "中"];
export const KANJI_NUM = ["一", "二", "三", "四", "五", "六", "七", "八", "九"];

export function tileName(t: number): string {
  if (t < 9) return `${KANJI_NUM[t]}萬`;
  if (t < 18) return `${t - 8}筒`;
  if (t < 27) return `${t - 17}索`;
  return HONOR_NAMES[t - 27];
}

export function countsFrom(tiles: number[]): number[] {
  const c = new Array(34).fill(0);
  for (const t of tiles) c[t]++;
  return c;
}

export function tilesFromCounts(c: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < 34; i++) for (let k = 0; k < c[i]; k++) out.push(i);
  return out;
}

// ---------- シャンテン数 ----------

const shantenCache = new Map<string, number>();

export function shanten(counts: number[]): number {
  const key = counts.join(",");
  const hit = shantenCache.get(key);
  if (hit !== undefined) return hit;
  const v = Math.min(
    standardShanten(counts.slice()),
    chiitoiShanten(counts),
    kokushiShanten(counts)
  );
  shantenCache.set(key, v);
  return v;
}

function standardShanten(c: number[]): number {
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
    // 刻子
    if (c[i] >= 3) {
      c[i] -= 3;
      dfs(melds + 1, taatsu, pair);
      c[i] += 3;
    }
    // 順子
    if (suit < 3 && r <= 6 && c[i + 1] > 0 && c[i + 2] > 0) {
      c[i]--; c[i + 1]--; c[i + 2]--;
      dfs(melds + 1, taatsu, pair);
      c[i]++; c[i + 1]++; c[i + 2]++;
    }
    // 雀頭
    if (pair === 0 && c[i] >= 2) {
      c[i] -= 2;
      dfs(melds, taatsu, 1);
      c[i] += 2;
    }
    // 対子を搭子として使う
    if (c[i] >= 2) {
      c[i] -= 2;
      dfs(melds, taatsu + 1, pair);
      c[i] += 2;
    }
    // 両面・辺張搭子
    if (suit < 3 && r <= 7 && c[i + 1] > 0) {
      c[i]--; c[i + 1]--;
      dfs(melds, taatsu + 1, pair);
      c[i]++; c[i + 1]++;
    }
    // 嵌張搭子
    if (suit < 3 && r <= 6 && c[i + 2] > 0) {
      c[i]--; c[i + 2]--;
      dfs(melds, taatsu + 1, pair);
      c[i]++; c[i + 2]++;
    }
    // 1枚だけ外す
    c[i]--;
    dfs(melds, taatsu, pair);
    c[i]++;
  }
  dfs(0, 0, 0);
  return best;
}

function chiitoiShanten(c: number[]): number {
  let pairs = 0;
  let kinds = 0;
  for (let i = 0; i < 34; i++) {
    if (c[i] > 0) kinds++;
    if (c[i] >= 2) pairs++;
  }
  let s = 6 - pairs;
  if (kinds < 7) s += 7 - kinds;
  return s;
}

function kokushiShanten(c: number[]): number {
  const terminals = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  let kinds = 0;
  let hasPair = 0;
  for (const t of terminals) {
    if (c[t] > 0) kinds++;
    if (c[t] >= 2) hasPair = 1;
  }
  return 13 - kinds - hasPair;
}

// ---------- 待ち・受け入れ ----------

/** 13枚（3n+1）の手牌の待ち牌（これを引くと和了＝シャンテン-1） */
export function waitsOf(counts13: number[]): number[] {
  const out: number[] = [];
  for (let t = 0; t < 34; t++) {
    if (counts13[t] >= 4) continue;
    counts13[t]++;
    if (shanten(counts13) === -1) out.push(t);
    counts13[t]--;
  }
  return out;
}

/** 13枚の手牌の受け入れ（シャンテンが下がる牌）の種類と残り枚数 */
export function ukeire(counts13: number[]): { kinds: number[]; total: number } {
  const base = shanten(counts13);
  const kinds: number[] = [];
  let total = 0;
  for (let t = 0; t < 34; t++) {
    if (counts13[t] >= 4) continue;
    counts13[t]++;
    if (shanten(counts13) < base) {
      kinds.push(t);
      total += 4 - (counts13[t] - 1);
    }
    counts13[t]--;
  }
  return { kinds, total };
}

// ---------- 問題生成 ----------

function rand(n: number): number {
  return Math.floor(Math.random() * n);
}

function tryAddMeld(c: number[]): boolean {
  // ランダムな面子を1つ追加できたら true
  for (let attempt = 0; attempt < 20; attempt++) {
    if (Math.random() < 0.45) {
      // 刻子
      const t = rand(34);
      if (c[t] <= 1) {
        c[t] += 3;
        return true;
      }
    } else {
      // 順子
      const suit = rand(3);
      const r = rand(7);
      const a = suit * 9 + r;
      if (c[a] < 4 && c[a + 1] < 4 && c[a + 2] < 4) {
        c[a]++; c[a + 1]++; c[a + 2]++;
        return true;
      }
    }
  }
  return false;
}

function tryAddPair(c: number[]): boolean {
  for (let attempt = 0; attempt < 20; attempt++) {
    const t = rand(34);
    if (c[t] <= 2) {
      c[t] += 2;
      return true;
    }
  }
  return false;
}

function tryAddTaatsu(c: number[]): boolean {
  for (let attempt = 0; attempt < 20; attempt++) {
    const kind = Math.random();
    if (kind < 0.35) {
      // 対子搭子
      const t = rand(34);
      if (c[t] + 2 <= 4) {
        c[t] += 2;
        return true;
      }
    } else {
      const suit = rand(3);
      const r = rand(8);
      const a = suit * 9 + r;
      const gap = Math.random() < 0.6 ? 1 : 2; // 両面・辺張 or 嵌張
      if (r + gap <= 8 && c[a] < 4 && c[a + gap] < 4) {
        c[a]++; c[a + gap]++;
        return true;
      }
    }
  }
  return false;
}

/** テンパイ13枚を構成から作る */
export function genTenpai13(): number[] {
  for (let attempt = 0; attempt < 200; attempt++) {
    const c = new Array(34).fill(0);
    const pattern = Math.random();
    let ok = true;
    if (pattern < 0.55) {
      // 3面子 + 搭子 + 雀頭
      for (let i = 0; i < 3 && ok; i++) ok = tryAddMeld(c);
      if (ok) ok = tryAddTaatsu(c);
      if (ok) ok = tryAddPair(c);
    } else if (pattern < 0.8) {
      // 4面子 + 単騎
      for (let i = 0; i < 4 && ok; i++) ok = tryAddMeld(c);
      if (ok) {
        let added = false;
        for (let k = 0; k < 20 && !added; k++) {
          const t = rand(34);
          if (c[t] < 4) {
            c[t]++;
            added = true;
          }
        }
        ok = added;
      }
    } else {
      // 七対子テンパイ（6対子+単騎）
      let pairs = 0;
      for (let k = 0; k < 60 && pairs < 6; k++) {
        const before = c.slice();
        if (tryAddPair(c)) pairs++;
        else c.splice(0, 34, ...before);
      }
      if (pairs < 6) continue;
      let added = false;
      for (let k = 0; k < 20 && !added; k++) {
        const t = rand(34);
        if (c[t] === 0) {
          c[t]++;
          added = true;
        }
      }
      if (!added) continue;
    }
    if (!ok) continue;
    const tiles = tilesFromCounts(c);
    if (tiles.length !== 13) continue;
    if (shanten(c) !== 0) continue;
    if (waitsOf(c).length === 0) continue;
    return tiles;
  }
  // フォールバック（固定のテンパイ形）
  return [0, 0, 0, 1, 2, 3, 10, 11, 12, 20, 21, 22, 30];
}

export interface DiscardProblem {
  hand: number[];
  bestDiscards: number[];
  shantenAfter: number;
  ukeireKinds: number[];
  ukeireTotal: number;
  waits: number[]; // テンパイになる場合は待ち牌
}

export function genDiscardProblem(): DiscardProblem {
  for (let attempt = 0; attempt < 100; attempt++) {
    const base = genTenpai13();
    const c = countsFrom(base);
    // ランダムな1枚を足して14枚にする
    let added = -1;
    for (let k = 0; k < 30; k++) {
      const t = rand(34);
      if (c[t] < 4) {
        added = t;
        break;
      }
    }
    if (added < 0) continue;
    const hand = [...base, added].sort((a, b) => a - b);
    return analyzeDiscard(hand);
  }
  return analyzeDiscard([0, 0, 0, 1, 2, 3, 10, 11, 12, 20, 21, 22, 30, 31]);
}

export function analyzeDiscard(hand: number[]): DiscardProblem {
  const distinct = [...new Set(hand)];
  let bestShanten = 99;
  const results = distinct.map((d) => {
    const rest = hand.filter((_, idx) => idx !== hand.indexOf(d));
    const c = countsFrom(rest);
    const s = shanten(c);
    const u = ukeire(c);
    if (s < bestShanten) bestShanten = s;
    return { d, s, u };
  });
  const best = results.filter((r) => r.s === bestShanten);
  const maxU = Math.max(...best.map((r) => r.u.total));
  const winners = best.filter((r) => r.u.total === maxU);
  const w0 = winners[0];
  const rest0 = hand.filter((_, idx) => idx !== hand.indexOf(w0.d));
  const c0 = countsFrom(rest0);
  return {
    hand,
    bestDiscards: winners.map((r) => r.d),
    shantenAfter: bestShanten,
    ukeireKinds: w0.u.kinds,
    ukeireTotal: w0.u.total,
    waits: bestShanten === 0 ? waitsOf(c0) : [],
  };
}

export interface WaitProblem {
  hand: number[];
  waits: number[];
}

export function genWaitProblem(): WaitProblem {
  const hand = genTenpai13();
  const waits = waitsOf(countsFrom(hand));
  return { hand: [...hand].sort((a, b) => a - b), waits };
}

// ---------- 点数計算 ----------

export interface ScoreProblem {
  dealer: boolean;
  tsumo: boolean;
  fu: number;
  han: number;
  answer: string;
  choices: string[];
}

function ceil100(x: number): number {
  return Math.ceil(x / 100) * 100;
}

export function scoreText(dealer: boolean, tsumo: boolean, fu: number, han: number): string {
  let base: number;
  if (han >= 13) base = 8000;
  else if (han >= 11) base = 6000;
  else if (han >= 8) base = 4000;
  else if (han >= 6) base = 3000;
  else if (han >= 5) base = 2000;
  else base = Math.min(fu * Math.pow(2, han + 2), 2000);

  if (!tsumo) {
    return `${dealer ? ceil100(base * 6) : ceil100(base * 4)}点`;
  }
  if (dealer) {
    return `${ceil100(base * 2)}点オール`;
  }
  return `${ceil100(base)}・${ceil100(base * 2)}点`;
}

export function genScoreProblem(): ScoreProblem {
  const fuList = [25, 30, 30, 40, 40, 50, 60, 70];
  const dealer = Math.random() < 0.5;
  const tsumo = Math.random() < 0.5;
  let fu = fuList[rand(fuList.length)];
  let han = 1 + rand(5); // 1-5翻
  if (Math.random() < 0.15) han = 6 + rand(3); // たまに跳満以上
  if (fu === 25 && han < 2) han = 2; // 七対子は2翻から
  const answer = scoreText(dealer, tsumo, fu, han);

  const variants = new Set<string>();
  variants.add(answer);
  const candidates: Array<[boolean, boolean, number, number]> = [
    [dealer, tsumo, fu, Math.max(1, han - 1)],
    [dealer, tsumo, fu, han + 1],
    [!dealer, tsumo, fu, han],
    [dealer, !tsumo, fu, han],
    [dealer, tsumo, fu === 30 ? 40 : 30, han],
    [!dealer, !tsumo, fu, han],
  ];
  for (const [d, t, f, h] of candidates) {
    if (variants.size >= 4) break;
    variants.add(scoreText(d, t, f, h));
  }
  const choices = [...variants];
  // 4つに満たない場合は近い点数を足す
  while (choices.length < 4) {
    choices.push(scoreText(dealer, tsumo, fu + 10, han));
    if (!variants.has(choices[choices.length - 1])) variants.add(choices[choices.length - 1]);
    else break;
  }
  // シャッフル
  for (let i = choices.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  return { dealer, tsumo, fu, han, answer, choices: choices.slice(0, 4) };
}
