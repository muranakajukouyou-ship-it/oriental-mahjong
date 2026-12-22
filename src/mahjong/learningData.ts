import { analyzeDiscard, tileName } from '../../mahjong.ts';
import {
  type CpuVisibleView,
  evaluateSafeTileCandidates,
  type SafeTileAssessment,
} from './cpuAi.ts';
import {
  computeShanten,
  computeUkeire,
  computeWaits,
  evaluateTenpaiAndFuriten,
} from './handEvaluator.ts';
import { evaluateHandScore, type ScoreCalculationResult } from './scoring.ts';
import type { TileInstance } from './wall.ts';
import type { YakuContext } from './yaku.ts';

// ==========================================================================
// 1. ACADEMY（麻雀教室）：ルール・役の解説＋エンジン実測＋理解チェック
// ==========================================================================

export type AcademyCategory = 'rules' | 'yaku';

export interface AcademyQuiz {
  prompt: string;
  /** 'win_check' (和了判定) / 'wait_pick' (待ち牌1択) / 'compare_pinfu' / 'furiten_check' */
  type: 'win_check' | 'wait_pick' | 'compare_pinfu' | 'furiten_check';
  handKinds: number[];
  winKind?: number;
  isTsumo?: boolean;
  riverKinds?: number[];
  /** 選択肢（wait_pick / compare_pinfu 用） */
  candidateChoices?: { label: string; value: string }[];
  explanation: string;
}

export interface AcademyLesson {
  id: string;
  category: AcademyCategory;
  title: string;
  subtitle: string;
  /** 初心者向けに「なぜそうなるか」を伝える解説段落 */
  whyParagraphs: string[];
  /** 実例14枚（視覚表示＆エンジン実測用） */
  exampleHand14: number[];
  exampleWinKind: number;
  exampleContext: Partial<YakuContext>;
  exampleNote: string;
  quiz: AcademyQuiz;
}

function defaultYakuCtx(overrides: Partial<YakuContext> = {}): YakuContext {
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
    roundWindKind: 27,
    seatWindKind: 28,
    doraCount: 0,
    redDoraCount: 0,
    uraDoraCount: 0,
    ...overrides,
  };
}

/**
 * ACADEMY の実例手牌を既存の scoring.ts エンジンで実測する。
 */
export function evaluateAcademyExample(lesson: AcademyLesson): ScoreCalculationResult {
  return evaluateHandScore(
    lesson.exampleHand14,
    [],
    lesson.exampleWinKind,
    false,
    defaultYakuCtx(lesson.exampleContext)
  );
}

/**
 * ACADEMY ミニクイズの正誤を既存エンジンで判定する。
 */
export function checkAcademyQuizAnswer(
  lesson: AcademyLesson,
  selectedValue: string
): { isCorrect: boolean; correctValue: string; detail: string } {
  const q = lesson.quiz;
  if (q.type === 'win_check') {
    const score = evaluateHandScore(
      q.handKinds,
      [],
      q.winKind ?? q.handKinds[q.handKinds.length - 1],
      false,
      defaultYakuCtx({ isTsumo: Boolean(q.isTsumo), doraCount: 1 })
    );
    const correctValue = score.isValid ? 'yes' : 'no';
    return {
      isCorrect: selectedValue === correctValue,
      correctValue,
      detail: score.isValid
        ? `エンジン判定：成立（${score.yakus.map((y) => y.name).join('・')} ／ ${score.scoreDisplay}）`
        : 'エンジン判定：和了不可（4面子1雀頭でも「役」が1つもないためアガれません）',
    };
  }

  if (q.type === 'wait_pick') {
    const waits = computeWaits(q.handKinds, []);
    const correctValue = String(waits[0] ?? 0);
    return {
      isCorrect: waits.map(String).includes(selectedValue),
      correctValue,
      detail: `エンジン判定の待ち牌：${waits.map((w) => tileName(w)).join('・')}`,
    };
  }

  if (q.type === 'furiten_check') {
    const info = evaluateTenpaiAndFuriten(
      q.handKinds,
      [],
      q.riverKinds ?? [],
      false,
      false
    );
    const correctValue = info.isFuriten ? 'yes' : 'no';
    return {
      isCorrect: selectedValue === correctValue,
      correctValue,
      detail: info.isFuriten
        ? `エンジン判定：待ち（${info.waits.map((w) => tileName(w)).join('・')}）のうち捨て牌が含まれるためフリテン（ロン不可）`
        : 'エンジン判定：フリテンなし（ロン可能）',
    };
  }

  // compare_pinfu: 手牌14枚が平和として成立するかどうか
  const score = evaluateHandScore(
    q.handKinds,
    [],
    q.winKind ?? q.handKinds[q.handKinds.length - 1],
    false,
    defaultYakuCtx({ isTsumo: false })
  );
  const hasPinfu = score.yakus.some((y) => y.id === 'pinfu');
  const correctValue = hasPinfu ? 'yes' : 'no';
  return {
    isCorrect: selectedValue === correctValue,
    correctValue,
    detail: hasPinfu
      ? `エンジン判定：平和が成立（${score.han}翻${score.fu}符 ${score.scoreDisplay}）`
      : `エンジン判定：平和は不成立（${score.isValid ? score.yakus.map((y) => y.name).join('・') : '役なし'}）`,
  };
}

export const ACADEMY_LESSONS: AcademyLesson[] = [
  {
    id: 'acad-rule-mentsu',
    category: 'rules',
    title: '1. アガりの基本形「4面子1雀頭」',
    subtitle: 'なぜ手牌13枚にツモ1枚を足した14枚で完成するのか',
    whyParagraphs: [
      '麻雀のアガり形は原則として「3枚1組（面子・メンツ）を4つ」と「同じ牌2枚のペア（雀頭・ジャントウ）を1つ」揃えた合計14枚（3×4＋2＝14）です。',
      '普段の手牌が13枚なのは「あと1枚で完成する状態（聴牌・テンパイ）」を待つためです。自分のツモ番や他家の捨て牌で14枚目を揃えた瞬間に和了（アガり）となります。',
      '面子には階段状の「順子（シュンツ：例 二萬・三萬・四萬）」と、同じ牌3枚の「刻子（コーツ：例 東・東・東）」の2種類があります。',
    ],
    exampleHand14: [1, 2, 3, 10, 11, 12, 21, 22, 23, 27, 27, 27, 16, 16],
    exampleWinKind: 3,
    exampleContext: { isTsumo: true, seatWindKind: 27 },
    exampleNote: '二三四萬・二三四筒・四五六索・東東東（刻子）＋ 八筒2枚（雀頭）の4面子1雀頭。',
    quiz: {
      prompt: '確認問題：この13枚「一二三萬 四五六筒 七八九索 六七索 白白」が聴牌しているとき、待ち牌（14枚目を完成させる牌）はどれ？',
      type: 'wait_pick',
      handKinds: [0, 1, 2, 12, 13, 14, 24, 25, 26, 23, 24, 31, 31],
      candidateChoices: [
        { label: '四索（4s）', value: '21' },
        { label: '五索（5s）', value: '22' },
        { label: '九索（9s）', value: '26' },
      ],
      explanation: '「六索・七索」の両面（リャンメン）を完成させるのは五索（22）または八索（25）です。選択肢では五索が4面子1雀頭を完成させます。',
    },
  },
  {
    id: 'acad-rule-yaku-required',
    category: 'rules',
    title: '2. 「役」がなければアガれない理由',
    subtitle: '形が揃ってもドラだけでは和了できない大原則',
    whyParagraphs: [
      '初心者が最もつまずきやすいのが「4面子1雀頭が揃ったのにロン／ツモできない」ケースです。麻雀では、ただ形を揃えるだけでなく最低1つの「役（ヤク）」が必要です。',
      '理由は、何も条件なしにアガれると運だけで一瞬で決着がついてしまい、手牌を組み立てる知的な駆け引きが失われるためです。',
      'なお「ドラ」や「赤ドラ」は点数を増やすボーナスであり、それ自体は役になりません。迷ったらまず「鳴かずにリーチ」か「役牌（白・發・中など）を3枚揃える」を目指すのが確実です。',
    ],
    // 123m 234p 456p 789s 99s で3p(11)ロン＝カンチャンで平和もタンヤオも役牌もなし
    exampleHand14: [0, 1, 2, 10, 11, 12, 12, 13, 14, 24, 25, 26, 26, 26],
    exampleWinKind: 11,
    exampleContext: { isTsumo: false, doraCount: 2 },
    exampleNote: '右の例は4面子1雀頭＋ドラ2枚ですが、嵌張待ちのため平和にならず「役なし」で和了不可になります。',
    quiz: {
      prompt: '確認問題：この14枚「一二三萬 二三四筒 四五六筒 七八九索 九九索」（ロン牌：三筒・ドラ1枚）はアガれるでしょうか？',
      type: 'win_check',
      handKinds: [0, 1, 2, 10, 11, 12, 12, 13, 14, 24, 25, 26, 26, 26],
      winKind: 11,
      isTsumo: false,
      candidateChoices: [
        { label: 'アガれる（ドラ1翻がある）', value: 'yes' },
        { label: 'アガれない（役なし）', value: 'no' },
      ],
      explanation: 'ドラは役ではないため、他に立直・門前ツモ・断么九・平和・役牌などの役が1つもないこの手はアガれません。',
    },
  },
  {
    id: 'acad-rule-furiten',
    category: 'rules',
    title: '3. フリテンとリーチの仕組み',
    subtitle: 'なぜ自分の捨て牌の待ちではロンできないのか',
    whyParagraphs: [
      '「自分の待ち牌の中に、過去に自分が捨てた牌が1枚でも含まれている状態」をフリテンと呼びます。フリテン中は他家からロン和了ができません（自分のツモ和了だけは可能です）。',
      'なぜこのルールがあるかというと、もし自分の捨て牌の待ちでロンできると「狙った相手からだけロンするために、直前の人を見逃す」という不公平な待ち伏せが可能になるからです。',
      '同様に「リーチ後にロンを見逃した」場合や「同じ巡目でロンを見逃した」場合もフリテンになります。リーチ（1,000点供託）をかける前は、必ず自分の河に待ち牌が落ちていないか確認しましょう。',
    ],
    exampleHand14: [1, 2, 3, 11, 12, 13, 21, 22, 23, 24, 25, 26, 15, 15],
    exampleWinKind: 1,
    exampleContext: { isRiichi: true, isTsumo: true },
    exampleNote: 'リーチ後にツモ和了する例。フリテン状態でも「自分でツモる」ことによる和了は認められます。',
    quiz: {
      prompt: '確認問題：手牌「一二三萬 四五六筒 七八九索 二三筒 八八索」の待ち牌（一筒・四筒・七筒）のうち、自分の河に「一筒」が捨ててあった場合、四筒でロンできる？',
      type: 'furiten_check',
      handKinds: [0, 1, 2, 12, 13, 14, 24, 25, 26, 10, 11, 25, 25],
      riverKinds: [9], // 一筒(9)が自分の河にある
      candidateChoices: [
        { label: '一筒が河にあるのでフリテンになり、四筒でもロンできない', value: 'yes' },
        { label: '四筒を捨てていなければロンできる', value: 'no' },
      ],
      explanation: '待ち牌の「どれか1つでも」自分の河にあれば手牌全体がフリテンになり、他の待ち牌でもロンできなくなります（ツモ和了のみ可能です）。',
    },
  },
  {
    id: 'acad-yaku-tanyao',
    category: 'yaku',
    title: '役1：断么九（タンヤオ・1翻）',
    subtitle: '2〜8の牌だけで作る、最も応用範囲が広い基本役',
    whyParagraphs: [
      '「1・9・字牌（東南西北白發中）」を1枚も使わず、数字の「2〜8」だけで4面子1雀頭を作ると成立します。',
      '本ルールは「喰いタンあり」なので、ポンやチーをして鳴いても1翻として成立します。中央の数字（2〜8）は順子を作りやすいため、初心者でも実戦で最も狙いやすい役です。',
      '平和・リーチ・赤ドラとも非常に相性がよく、高打点への土台になります。',
    ],
    exampleHand14: [1, 2, 3, 4, 5, 6, 11, 12, 13, 21, 22, 23, 15, 15],
    exampleWinKind: 3,
    exampleContext: { isTsumo: false },
    exampleNote: 'すべて2〜8のみで構成された手牌。喰いタンありのため鳴いても成立します。',
    quiz: {
      prompt: '確認問題：手牌「二三四萬 五六七萬 三四五筒 四五六索 七七筒」（ロン牌：四萬）はアガれるでしょうか？',
      type: 'win_check',
      handKinds: [1, 2, 3, 4, 5, 6, 11, 12, 13, 21, 22, 23, 15, 15],
      winKind: 3,
      isTsumo: false,
      candidateChoices: [
        { label: 'アガれる（断么九・平和など）', value: 'yes' },
        { label: 'アガれない', value: 'no' },
      ],
      explanation: '1・9・字牌が一切ないため断么九（1翻）が確実に成立し、さらに門前両面待ちで平和（1翻）も複合します。',
    },
  },
  {
    id: 'acad-yaku-pinfu',
    category: 'yaku',
    title: '役2：平和（ピンフ・1翻）',
    subtitle: '4つの条件がなぜ必要なのかを理屈で理解する',
    whyParagraphs: [
      '平和（ピンフ）は「符（追加ポイント）が一切つかない、最も美しい順子だけのアガり」に与えられる1翻役です。',
      'そのため「①門前（鳴かない）」「②4面子がすべて順子」「③雀頭が役牌ではない」「④最後の待ちが両面（リャンメン）待ち」の4条件がすべて必要になります。',
      'もし刻子・役牌の雀頭・嵌張や辺張待ちが混ざると「符」が発生してしまい、「平（ひら＝符がない）和」ではなくなる、と覚えると理由ごと忘れにくくなります。',
    ],
    exampleHand14: [0, 1, 2, 12, 13, 14, 21, 22, 23, 4, 5, 6, 16, 16],
    exampleWinKind: 6,
    exampleContext: { isTsumo: false },
    exampleNote: '一二三萬・五六七萬・四五六筒・四五六索＋八筒雀頭で七萬（五六萬の両面）ロン＝平和成立。',
    quiz: {
      prompt: '確認問題：手牌「一二三萬 四五六筒 四五六索 五六七萬 白白」（ロン牌：七萬）では「平和」が成立するでしょうか？',
      type: 'compare_pinfu',
      handKinds: [0, 1, 2, 12, 13, 14, 21, 22, 23, 4, 5, 6, 31, 31],
      winKind: 6,
      candidateChoices: [
        { label: '平和が成立する', value: 'yes' },
        { label: '白が雀頭なので平和は不成立', value: 'no' },
      ],
      explanation: '「白・發・中」や場風・自風といった役牌が雀頭になると2符が発生するため、平和の条件を満たさなくなります（この手は平和なし＝役なしになります）。',
    },
  },
  {
    id: 'acad-yaku-chiitoitsu',
    category: 'yaku',
    title: '役3：七対子（チートイツ・2翻・25符）',
    subtitle: '4面子1雀頭を作らない例外の美しい手役',
    whyParagraphs: [
      '七対子は「異なる7種類の牌のペア（対子）を集める」特殊な2翻役です（同じ牌を4枚集めて2組の対子と数えることはできません）。',
      '面子が1つも不要なため、手牌に対子が4つ以上あるときは4面子1雀頭よりも七対子の方が早くアガれる場合があります。',
      '門前限定で鳴くことはできず、符は必ず「25符」固定になります。立直やドラと絡むと満貫・跳満へ一気に伸びます。',
    ],
    exampleHand14: [1, 1, 4, 4, 11, 11, 14, 14, 21, 21, 24, 24, 25, 25],
    exampleWinKind: 25,
    exampleContext: { isTsumo: false, doraCount: 2 },
    exampleNote: '7種類の異なる対子（すべて2〜8なので断么九も複合）。25符・七対子2翻＋断么九1翻＋ドラ2＝満貫。',
    quiz: {
      prompt: '確認問題：七対子の「七種類の異なる対子＋断么九（2〜8のみ）」を和了したとき、成立するでしょうか？',
      type: 'win_check',
      handKinds: [1, 1, 4, 4, 11, 11, 14, 14, 21, 21, 24, 24, 25, 25],
      winKind: 25,
      isTsumo: false,
      candidateChoices: [
        { label: '七対子＋断么九でアガれる', value: 'yes' },
        { label: '七対子に断么九はつかない', value: 'no' },
      ],
      explanation: '七対子にも「断么九」「混一色」「清一色」「混老頭」などが複合します。2〜8だけならタンヤオ七対子となり3翻からスタートできます。',
    },
  },
  {
    id: 'acad-yaku-honitsu',
    category: 'yaku',
    title: '役4：混一色（ホンイツ・門前3翻／鳴き2翻）',
    subtitle: '1種類の数牌＋字牌で打点を引き上げる戦略役',
    whyParagraphs: [
      '「萬子・筒子・索子のうち1種類だけ」と「字牌」だけで手牌をまとめたときに成立します。',
      '鳴いても2翻（門前なら3翻）と打点が高く、役牌のポンと組み合わせればそれだけで満貫近くまで狙えます。',
      '反面、河に他の色の牌ばかりが並ぶため他家に警戒されやすい特徴があります。配牌で同じ色が8〜9枚あるときに有力な選択肢になります。',
    ],
    exampleHand14: [9, 10, 11, 12, 13, 14, 16, 16, 16, 27, 27, 27, 31, 31],
    exampleWinKind: 14,
    exampleContext: { isTsumo: false, roundWindKind: 27, seatWindKind: 27 },
    exampleNote: '筒子と字牌（東・白）のみで揃えた門前混一色。高打点が狙えます。',
    quiz: {
      prompt: '確認問題：この筒子と字牌だけの手「一二三筒 四五六筒 七七七筒 東東東 白白」（ロン牌：六筒）はアガれる？',
      type: 'win_check',
      handKinds: [9, 10, 11, 12, 13, 14, 15, 15, 15, 27, 27, 27, 31, 31],
      winKind: 14,
      isTsumo: false,
      candidateChoices: [
        { label: '混一色＋場風（東）でアガれる', value: 'yes' },
        { label: '字牌が混ざっているのでアガれない', value: 'no' },
      ],
      explanation: '字牌が混ざっていても「数牌が1種類だけ」なら混一色（門前3翻）が成立します。字牌なしですべて1色の数牌なら清一色（門前6翻）になります。',
    },
  },
  {
    id: 'acad-yaku-kokushi',
    category: 'yaku',
    title: '役5：国士無双（コクシムソウ・役満）',
    subtitle: '1・9・字牌の全13種を1枚ずつ＋どれか1枚を重ねる究極の役満',
    whyParagraphs: [
      '国士無双も七対子と同じく「4面子1雀頭」を作らない特殊なアガり形で、最高の「役満（子32,000点／親48,000点）」になります。',
      '1萬・9萬・1筒・9筒・1索・9索・東・南・西・北・白・發・中の全13種類を1枚ずつ揃え、そのうちどれか1種だけを2枚（ペア）にすれば完成です。',
      '最初から1・9・字牌が9種以上あるような、普通の手が作りにくいバラバラの配牌こそ大逆転のチャンスになります。',
    ],
    exampleHand14: [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33, 0],
    exampleWinKind: 8,
    exampleContext: { isTsumo: false },
    exampleNote: '1・9・字牌13種すべてを含み、一萬を雀頭にした国士無双。',
    quiz: {
      prompt: '確認問題：1・9・字牌13種を1枚ずつ持った13枚「一九萬 一九筒 一九索 東南西北白發中」は、何の牌をツモれば国士無双になる？',
      type: 'wait_pick',
      handKinds: [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33],
      candidateChoices: [
        { label: '一萬〜九索・字牌のうち、1・9・字牌ならどれでも（13面待ち）', value: '0' },
        { label: '五萬（真ん中の牌）', value: '4' },
        { label: '二索（2s）', value: '19' },
      ],
      explanation: '13種が1枚ずつ揃っているときは、その13種類の「どれを引いても」2枚目のペアができて国士無双十三面待ちになります。',
    },
  },
];

// ==========================================================================
// 2. STRATEGY（戦術研究室）：何切る・待ち牌・安全牌（すべてエンジン判定）
// ==========================================================================

export interface StrategyDiscardProblem {
  id: string;
  category: 'discard';
  title: string;
  situation: string;
  hand14: number[];
  hint: string;
}

export interface StrategyWaitProblem {
  id: string;
  category: 'wait';
  title: string;
  situation: string;
  hand13: number[];
  hint: string;
}

export interface StrategyDefenseProblem {
  id: string;
  category: 'defense';
  title: string;
  situation: string;
  hand14: number[];
  riichiRiverKinds: number[];
  otherRiverKinds: number[];
  doraIndicatorKind: number;
  hint: string;
}

export type StrategyProblem =
  | StrategyDiscardProblem
  | StrategyWaitProblem
  | StrategyDefenseProblem;

export const STRATEGY_DISCARD_PROBLEMS: StrategyDiscardProblem[] = [
  {
    id: 'str-discard-1',
    category: 'discard',
    title: '受け入れ最大の1打（孤立牌の選択）',
    situation: '東一局・親・6巡目（門前）。最も受け入れが広くなる打牌を選んでください。',
    hand14: [1, 2, 3, 4, 10, 11, 12, 13, 21, 22, 24, 25, 25, 30],
    hint: '孤立している字牌と数牌のつながりを比べてみましょう。',
  },
  {
    id: 'str-discard-2',
    category: 'discard',
    title: '辺張（ペンチャン）か両面（リャンメン）か',
    situation: '東二局・子・8巡目。最も広く聴牌を取れる、あるいは受け入れ最大になる打牌は？',
    hand14: [0, 1, 3, 4, 5, 11, 12, 13, 14, 16, 16, 20, 21, 22],
    hint: '一二萬と三四五六筒の組み合わせに注目し、端のペンチャンを整理できないか確認しましょう。',
  },
  {
    id: 'str-discard-3',
    category: 'discard',
    title: '1向聴のくっつき選択',
    situation: '東三局・子・7巡目。対子や順子の候補を残しつつ向聴数を最良に保つ1打はどれ？',
    hand14: [2, 3, 4, 5, 6, 10, 11, 14, 15, 21, 22, 23, 26, 26],
    hint: '孤立牌ではなく、すでに形になっている両面と辺張・嵌張のバランスを見ます。',
  },
  {
    id: 'str-discard-4',
    category: 'discard',
    title: '聴牌を取る1打（単騎 vs 両面）',
    situation: '南一局・子・10巡目。この手牌を最も待ちが広い聴牌（テンパイ）にする打牌は？',
    hand14: [1, 2, 3, 5, 6, 11, 12, 13, 15, 15, 20, 21, 22, 26],
    hint: '九索（9s）を残して単騎にするか、両面待ちに受けるかを比べましょう。',
  },
  {
    id: 'str-discard-5',
    category: 'discard',
    title: '七対子も視野に入る2向聴の手組',
    situation: '東四局・子・5巡目。受け入れ枚数が最も広い（向聴数が最小になる）1打は？',
    hand14: [0, 0, 3, 4, 11, 11, 14, 15, 16, 20, 21, 25, 25, 33],
    hint: '3つの対子と両面・ペンチャンが混在しています。孤立の「中」や「一二索」との比較がポイントです。',
  },
];

export const STRATEGY_WAIT_PROBLEMS: StrategyWaitProblem[] = [
  {
    id: 'str-wait-1',
    category: 'wait',
    title: '3面張の基本形（23456）',
    situation: '下記の13枚が聴牌しています。アガれる「待ち牌」をすべて選んでください。',
    hand13: [0, 1, 2, 10, 11, 12, 13, 14, 21, 22, 23, 25, 25],
    hint: '「二三四五六筒」の5連続形は、123+45・234+56・23+456の3通りに分解できます。',
  },
  {
    id: 'str-wait-2',
    category: 'wait',
    title: 'ノベタン待ち（4枚連続＋3面子）',
    situation: '下記の13枚の待ち牌をすべて選んでください。',
    hand13: [1, 2, 3, 11, 12, 13, 14, 20, 21, 22, 24, 25, 26],
    hint: '「三四五六筒」の4連続形から雀頭を作る場合、端のどちらを引いても雀頭＋順子になります。',
  },
  {
    id: 'str-wait-3',
    category: 'wait',
    title: '暗刻と順子が絡む複合待ち（33345）',
    situation: '下記の13枚の待ち牌をすべて選んでください。',
    hand13: [2, 2, 2, 3, 4, 11, 12, 13, 21, 22, 23, 26, 26],
    hint: '「三三三四五萬」を「三三三＋四五」と見るか「三三＋三四五」と見るかで待ちが増えます。',
  },
  {
    id: 'str-wait-4',
    category: 'wait',
    title: '七対子（単騎）の待ち牌',
    situation: '下記の13枚は七対子の聴牌です。アガれる待ち牌を選んでください。',
    hand13: [1, 1, 4, 4, 10, 10, 15, 15, 20, 20, 24, 24, 31],
    hint: '6つの対子が完成しています。残る1枚に重なる牌が待ちです。',
  },
  {
    id: 'str-wait-5',
    category: 'wait',
    title: '一気通貫絡みの変則待ち（1112345）',
    situation: '萬子が複雑な形になっています。すべての待ち牌を見つけてください。',
    hand13: [0, 0, 0, 1, 2, 3, 4, 12, 13, 14, 22, 23, 24],
    hint: '「一一一二三四五萬」を「一一一＋二三四五」と「一一＋一二三＋四五」の両方で分解してみましょう。',
  },
];

export const STRATEGY_DEFENSE_PROBLEMS: StrategyDefenseProblem[] = [
  {
    id: 'str-def-1',
    category: 'defense',
    title: '対面のリーチに対する完全安全牌（現物）',
    situation:
      '10巡目に対面がリーチを宣言しました。自分の手牌は2向聴で無理に攻める価値が低い場面です。最も安全な1枚を選んでください。',
    hand14: [1, 4, 5, 10, 12, 13, 16, 20, 22, 23, 26, 27, 30, 32],
    riichiRiverKinds: [0, 8, 11, 24, 27, 17, 18, 25],
    otherRiverKinds: [19, 28, 29, 31, 31, 7],
    doraIndicatorKind: 3,
    hint: 'まずはリーチ者の捨て牌（河）を端から確認しましょう。すでに捨てられている牌は「現物」です。',
  },
  {
    id: 'str-def-2',
    category: 'defense',
    title: '現物がないときの「3枚見え字牌」',
    situation:
      '下家からリーチが入り、現物が1枚もありません。場に見えている枚数を手がかりに最も安全な牌を選んでください。',
    hand14: [2, 3, 5, 6, 11, 13, 14, 16, 21, 22, 24, 25, 29, 31],
    riichiRiverKinds: [0, 9, 18, 27, 28, 17],
    otherRiverKinds: [31, 31, 31, 8, 26],
    doraIndicatorKind: 12,
    hint: '「白（31）」が他家の河に何枚見えているか数えてみましょう。自分の手牌と合わせると残り枚数は…？',
  },
  {
    id: 'str-def-3',
    category: 'defense',
    title: '筋（スジ）の安全度を見極める',
    situation:
      '対面がリーチを宣言。現物や3枚見え字牌はありませんが、相手の河に手がかりがあります。最も安全な1枚を選んでください。',
    hand14: [0, 2, 4, 5, 10, 12, 14, 15, 20, 21, 23, 24, 25, 28],
    riichiRiverKinds: [3, 17, 19, 26, 27, 30], // 四萬(3)が切れている → 一萬(0)は片筋(七萬なし)、中筋？いや4m切りの1mは筋！
    otherRiverKinds: [7, 16, 22, 32],
    doraIndicatorKind: 6,
    hint: 'リーチ者が「四萬（4m）」を捨てています。筋（1-4-7）の関係から両面待ちに当たらない数牌を探しましょう。',
  },
  {
    id: 'str-def-4',
    category: 'defense',
    title: '壁（ノーチャンス）による安全牌判断',
    situation:
      '下家がリーチ。自分の手牌には現物も字牌もありませんが、場に「三筒（3p）」が4枚すべて見えています。最も安全な牌はどれ？',
    hand14: [2, 3, 4, 5, 10, 13, 14, 15, 20, 21, 22, 23, 24, 25],
    riichiRiverKinds: [11, 11, 1, 19, 27, 30],
    otherRiverKinds: [11, 11, 28, 31], // 三筒(11)が河に計4枚見え → 二筒(10)がノーチャンス壁！
    doraIndicatorKind: 22,
    hint: '三筒（11）が4枚見えていると、二三筒・三四筒の両面待ちは作れません。したがって「二筒（10）」が両面待ちに当たらない壁の安全牌になります。',
  },
];

export const ALL_STRATEGY_PROBLEMS: StrategyProblem[] = [
  ...STRATEGY_DISCARD_PROBLEMS,
  ...STRATEGY_WAIT_PROBLEMS,
  ...STRATEGY_DEFENSE_PROBLEMS,
];

// ==========================================================================
// エンジンを使った解答検証関数（UIはこの関数のみを呼ぶ）
// ==========================================================================

export interface DiscardEvaluationResult {
  isCorrect: boolean;
  chosenKind: number;
  bestKinds: number[];
  chosenShanten: number;
  chosenUkeireTotal: number;
  bestShanten: number;
  bestUkeireTotal: number;
  bestWaits: number[];
  explanation: string;
}

export function evaluateDiscardAnswer(
  problem: StrategyDiscardProblem,
  chosenKind: number
): DiscardEvaluationResult {
  // プロジェクト直下の検証済み mahjong.ts の analyzeDiscard をそのまま使用
  const engineRes = analyzeDiscard(problem.hand14);
  const idx = problem.hand14.indexOf(chosenKind);
  const restChosen = problem.hand14.filter((_, i) => i !== idx);
  const chosenShanten = computeShanten(restChosen, 0);
  const chosenUke = computeUkeire(restChosen, []);

  const isCorrect = engineRes.bestDiscards.includes(chosenKind);
  const bestLabels = engineRes.bestDiscards.map((k) => tileName(k)).join(' または ');
  const shLabel = (s: number) =>
    s === 0 ? '聴牌（テンパイ）' : s === 1 ? '一向聴' : `${s}向聴`;

  const waitText =
    engineRes.shantenAfter === 0 && engineRes.waits.length > 0
      ? `（待ち牌：${engineRes.waits.map((w) => tileName(w)).join('・')}）`
      : '';

  const ukeKindsText = engineRes.ukeireKinds.map((k) => tileName(k)).join('・');

  const explanation = isCorrect
    ? `正解です！「${tileName(chosenKind)}」を切ると ${shLabel(engineRes.shantenAfter)}${waitText} になり、有効牌は ${engineRes.ukeireKinds.length}種（${ukeKindsText}）・計${engineRes.ukeireTotal}枚で最大となります。`
    : `選択した「${tileName(chosenKind)}」切りは ${shLabel(chosenShanten)}（有効牌${chosenUke.total}枚）です。エンジンの最善手は「${bestLabels}」で、${shLabel(engineRes.shantenAfter)}${waitText}・有効牌 ${engineRes.ukeireKinds.length}種（${ukeKindsText}）・計${engineRes.ukeireTotal}枚となります。`;

  return {
    isCorrect,
    chosenKind,
    bestKinds: engineRes.bestDiscards,
    chosenShanten,
    chosenUkeireTotal: chosenUke.total,
    bestShanten: engineRes.shantenAfter,
    bestUkeireTotal: engineRes.ukeireTotal,
    bestWaits: engineRes.waits,
    explanation,
  };
}

export interface WaitEvaluationResult {
  isCorrect: boolean;
  chosenKinds: number[];
  engineWaits: number[];
  explanation: string;
}

export function evaluateWaitAnswer(
  problem: StrategyWaitProblem,
  chosenKinds: readonly number[]
): WaitEvaluationResult {
  const engineWaits = computeWaits(problem.hand13, []);
  const normChosen = [...new Set(chosenKinds)].sort((a, b) => a - b);
  const normExpected = [...engineWaits].sort((a, b) => a - b);

  const isCorrect =
    normChosen.length === normExpected.length &&
    normChosen.every((v, i) => v === normExpected[i]);

  const waitNames = normExpected.map((k) => tileName(k)).join('・');
  const chosenNames =
    normChosen.length > 0 ? normChosen.map((k) => tileName(k)).join('・') : '未選択';

  const explanation = isCorrect
    ? `正解です！この13枚の待ち牌は「${waitNames}」の${normExpected.length}種すべてが正しく揃っています。`
    : `あなたの選択は「${chosenNames}」でしたが、エンジンの待ち判定による正解は「${waitNames}」（${normExpected.length}種）です。面子と雀頭の組み替えを確認してみてください。`;

  return {
    isCorrect,
    chosenKinds: normChosen,
    engineWaits: normExpected,
    explanation,
  };
}

export interface DefenseEvaluationResult {
  isCorrect: boolean;
  chosenKind: number;
  bestKinds: number[];
  topAssessments: SafeTileAssessment[];
  explanation: string;
}

export function buildDefenseVisibleView(
  problem: StrategyDefenseProblem
): CpuVisibleView {
  const toInst = (k: number, idx: number): TileInstance => ({
    uid: idx,
    kind: k,
    isRed: false,
  });

  return {
    seatIndex: 0,
    hand: problem.hand14.map((k, idx) => toInst(k, idx)),
    ownMelds: [],
    ownRiverKinds: [],
    isOwnRiichi: false,
    isOwnMenzen: true,
    allRiverKinds: [
      [],
      problem.otherRiverKinds,
      problem.riichiRiverKinds,
      [],
    ],
    allMelds: [[], [], [], []],
    allRiichi: [false, false, true, false],
    doraIndicators: [toInst(problem.doraIndicatorKind, 99)],
    roundWindKind: 27,
    seatWindKind: 27,
    remainingWallCount: 30,
    honba: 0,
    scores: [25000, 25000, 25000, 25000],
  };
}

export function evaluateDefenseAnswer(
  problem: StrategyDefenseProblem,
  chosenKind: number
): DefenseEvaluationResult {
  const view = buildDefenseVisibleView(problem);
  const ranked = evaluateSafeTileCandidates(view);
  const topScore = ranked[0]?.safetyScore ?? 0;
  const bestKinds = ranked
    .filter((a) => a.safetyScore === topScore)
    .map((a) => a.kind);

  const isCorrect = bestKinds.includes(chosenKind);
  const chosenAssessment = ranked.find((a) => a.kind === chosenKind);
  const bestAssessment = ranked[0];
  const bestLabels = bestKinds.map((k) => tileName(k)).join('・');

  const explanation = isCorrect
    ? `正解です！「${tileName(chosenKind)}」は安全度スコア ${bestAssessment.safetyScore} で最も安全です。${bestAssessment.reason}`
    : `選択した「${tileName(chosenKind)}」（安全度 ${chosenAssessment?.safetyScore ?? 0}）よりも、「${bestLabels}」（安全度 ${topScore}）がより安全な選択です。${bestAssessment.reason}`;

  return {
    isCorrect,
    chosenKind,
    bestKinds,
    topAssessments: ranked.slice(0, 4),
    explanation,
  };
}

// ==========================================================================
// 3. DAILY CHALLENGE（日付で決定される日替わり問題）
// ==========================================================================

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * 日付文字列 (YYYY-MM-DD) から決定論的にシード値を計算する。
 */
export function hashDateKey(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface DailyChallengeInfo {
  dateKey: string;
  problem: StrategyProblem;
  categoryLabel: string;
  rewardPoints: number;
}

const CATEGORY_LABELS: Record<StrategyProblem['category'], string> = {
  discard: '何切る問題',
  wait: '待ち牌問題',
  defense: '安全牌・守備問題',
};

/**
 * 指定された日付（既定は本日のローカル日付）に対して決定論的に1問を選出する。
 * 同じ日付であればブラウザを閉じても何度開いても同一の問題が出題される。
 */
export function getDailyChallengeForDate(
  dateKey: string = getLocalDateKey()
): DailyChallengeInfo {
  const hash = hashDateKey(dateKey);
  const index = hash % ALL_STRATEGY_PROBLEMS.length;
  const problem = ALL_STRATEGY_PROBLEMS[index];

  return {
    dateKey,
    problem,
    categoryLabel: CATEGORY_LABELS[problem.category],
    rewardPoints: 120,
  };
}
