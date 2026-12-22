import { tileName } from '../../mahjong.ts';
import {
  cpuChooseClaimAction,
  cpuChooseDiscard,
  cpuChooseSelfKan,
  cpuShouldTsumo,
  type CpuClaimOption,
  type CpuDifficulty,
  type CpuPersonalityId,
  type CpuVisibleView,
  DEFAULT_CPU_LINEUP,
  getCpuCharacter,
} from './cpuAi.ts';
import {
  computeShanten,
  computeWaits,
  evaluateTenpaiAndFuriten,
  type OpenMeld,
} from './handEvaluator.ts';
import { evaluateHandScore, type ScoreCalculationResult } from './scoring.ts';
import {
  countDoraInTiles,
  createWallAndDeal,
  drawFromLiveWall,
  drawRinshanTile,
  getUraDoraIndicators,
  getVisibleDoraIndicators,
  revealNextDoraIndicator,
  sortTiles,
  TOTAL_TILE_COUNT,
  type TileInstance,
  type WallState,
} from './wall.ts';
import type { YakuContext } from './yaku.ts';

export type MatchMode = 'tonpuu' | 'hanchan';

export type GamePhase =
  | 'player_turn'
  | 'cpu_turn'
  | 'claim_prompt'
  | 'round_result'
  | 'match_result';

export interface RiverEntry {
  tile: TileInstance;
  /** リーチ宣言牌として横向きに表示するか */
  isRiichiDeclare: boolean;
  /** 他家に鳴かれた牌か（河の見た目上は非表示でも履歴・フリテン判定に保持） */
  wasCalled: boolean;
}

export interface PlayerSeatState {
  seatIndex: number; // 0: 初期起家（東）, 1: 南, 2: 西, 3: 北
  isHuman: boolean;
  name: string;
  personalityId: CpuPersonalityId | null;
  styleLabel: string;
  score: number;
  hand: TileInstance[];
  melds: OpenMeld[];
  river: RiverEntry[];
  isRiichi: boolean;
  isDoubleRiichi: boolean;
  isIppatsu: boolean;
  /** この局で鳴きが入っていない最初のツモ前か（天和・地和・ダブリー判定用） */
  isFirstUninterruptedTurn: boolean;
  /** 同巡フリテン（直前のロン機会を見逃したか） */
  temporaryMissedRon: boolean;
  /** リーチ後フリテン（リーチ後にロンを見逃したか） */
  riichiMissedRon: boolean;
}

export interface PendingClaimState {
  discarderSeat: number;
  discardedTile: TileInstance;
  /** 槍槓（加槓に対するロン）の判定中か */
  isChankanCheck: boolean;
  /** 人間プレイヤーが選択可能なアクション */
  humanOptions: CpuClaimOption[];
  /** CPU 側の決定済み優先アクション（参考用・解決時に最終判定） */
  cpuDecisions: { seat: number; action: CpuClaimOption }[];
}

export interface RoundWinSummary {
  type: 'ron' | 'tsumo';
  winnerSeat: number;
  loserSeat: number | null; // ツモ時は null
  winningTile: TileInstance;
  winningHand: TileInstance[];
  winningMelds: OpenMeld[];
  scoreResult: ScoreCalculationResult;
  honbaBonus: number;
  riichiSticksBonus: number;
  uraDoraIndicators: TileInstance[];
  scoreChanges: [number, number, number, number];
}

export interface RoundDrawSummary {
  type: 'exhaustive_draw';
  tenpaiSeats: number[];
  scoreChanges: [number, number, number, number];
}

export type RoundSummary = RoundWinSummary | RoundDrawSummary;

export interface FinalStanding {
  seatIndex: number;
  rank: 1 | 2 | 3 | 4;
  name: string;
  isHuman: boolean;
  personalityId: CpuPersonalityId | null;
  styleLabel: string;
  score: number;
}

export interface GameState {
  matchId: string;
  mode: MatchMode;
  difficulty: CpuDifficulty;
  /** 現在の局番号: 東1=0..東3=3, 南1=4..南7=7 */
  roundIndex: number;
  /** 現在の親席 (0..3) */
  dealerSeat: number;
  honba: number;
  riichiSticks: number;
  turnCount: number;
  phase: GamePhase;
  currentTurnSeat: number;
  /** リンシャンツモ直後の打牌か */
  isRinshanTurn: boolean;
  wall: WallState;
  players: [PlayerSeatState, PlayerSeatState, PlayerSeatState, PlayerSeatState];
  pendingClaim: PendingClaimState | null;
  lastRoundSummary: RoundSummary | null;
  finalStandings: FinalStanding[] | null;
  /** 対局ログ（直近の出来事） */
  actionLog: string[];
}

export interface StartMatchConfig {
  mode: MatchMode;
  playerName: string;
  difficulty: CpuDifficulty;
  cpuLineup?: [CpuPersonalityId, CpuPersonalityId, CpuPersonalityId];
  matchId?: string;
}

const ROUND_KANJI = ['一', '二', '三', '四'] as const;

export function formatRoundLabel(roundIndex: number, honba: number = 0): string {
  const wind = roundIndex < 4 ? '東' : '南';
  const num = ROUND_KANJI[roundIndex % 4] ?? '一';
  return honba > 0 ? `${wind}${num}局 ${honba}本場` : `${wind}${num}局`;
}

export function seatWindKindFor(seatIndex: number, dealerSeat: number): number {
  const offset = (seatIndex - dealerSeat + 4) % 4;
  return 27 + offset; // 27=東, 28=南, 29=西, 30=北
}

export function roundWindKindFor(roundIndex: number): number {
  return roundIndex < 4 ? 27 : 28; // 東場 or 南場
}

export function seatWindLabel(seatIndex: number, dealerSeat: number): string {
  const labels = ['東', '南', '西', '北'];
  return labels[(seatIndex - dealerSeat + 4) % 4];
}

/**
 * 136枚すべての牌が重複・欠落なく存在することを検証する不変条件チェック。
 */
export function verifyTileConservation(state: GameState): {
  ok: boolean;
  totalCount: number;
  uniqueCount: number;
} {
  const uids: number[] = [];
  for (const t of state.wall.liveWall) uids.push(t.uid);
  for (const t of state.wall.deadWall) uids.push(t.uid);
  for (const p of state.players) {
    for (const t of p.hand) uids.push(t.uid);
    for (const r of p.river) {
      if (!r.wasCalled) uids.push(r.tile.uid);
    }
    for (const m of p.melds) {
      if (m.tileUids) {
        for (const uid of m.tileUids) uids.push(uid);
      }
    }
  }

  const uniqueCount = new Set(uids).size;
  const allInRange = uids.every((u) => u >= 0 && u < TOTAL_TILE_COUNT);
  return {
    ok: allInRange && uids.length === TOTAL_TILE_COUNT && uniqueCount === TOTAL_TILE_COUNT,
    totalCount: uids.length,
    uniqueCount,
  };
}

/**
 * 新しい対局を開始する。
 */
export function startMatch(
  config: StartMatchConfig,
  rng: () => number = Math.random
): GameState {
  const lineup = config.cpuLineup ?? DEFAULT_CPU_LINEUP;
  const matchId =
    config.matchId ?? `match-${Date.now()}-${Math.floor(rng() * 10000)}`;

  // 席0: 人間プレイヤー（起家・東スタート）、席1..3: CPU 3名
  const seatConfigs: Array<{
    isHuman: boolean;
    name: string;
    personalityId: CpuPersonalityId | null;
    styleLabel: string;
  }> = [
    {
      isHuman: true,
      name: config.playerName || 'Guest Member',
      personalityId: null,
      styleLabel: 'あなた',
    },
    ...lineup.map((pid) => {
      const char = getCpuCharacter(pid);
      return {
        isHuman: false,
        name: char.codeName,
        personalityId: pid,
        styleLabel: char.styleLabel,
      };
    }),
  ];

  const initialPlayers = seatConfigs.map((sc, idx) => ({
    seatIndex: idx,
    isHuman: sc.isHuman,
    name: sc.name,
    personalityId: sc.personalityId,
    styleLabel: sc.styleLabel,
    score: 25000,
    hand: [] as TileInstance[],
    melds: [] as OpenMeld[],
    river: [] as RiverEntry[],
    isRiichi: false,
    isDoubleRiichi: false,
    isIppatsu: false,
    isFirstUninterruptedTurn: true,
    temporaryMissedRon: false,
    riichiMissedRon: false,
  })) as unknown as [PlayerSeatState, PlayerSeatState, PlayerSeatState, PlayerSeatState];

  const baseState: GameState = {
    matchId,
    mode: config.mode,
    difficulty: config.difficulty,
    roundIndex: 0,
    dealerSeat: 0,
    honba: 0,
    riichiSticks: 0,
    turnCount: 0,
    phase: 'player_turn',
    currentTurnSeat: 0,
    isRinshanTurn: false,
    wall: {
      liveWall: [],
      deadWall: [],
      doraIndicatorCount: 1,
      rinshanUsed: 0,
    },
    players: initialPlayers,
    pendingClaim: null,
    lastRoundSummary: null,
    finalStandings: null,
    actionLog: [`対局開始（${config.mode === 'tonpuu' ? '東風戦' : '半荘戦'}・25,000点持ち）`],
  };

  return setupRound(baseState, rng);
}

/**
 * 新しい局をセットアップし、親の第1ツモを実行する。
 */
function setupRound(state: GameState, rng: () => number = Math.random): GameState {
  const { wall, hands } = createWallAndDeal(rng);

  const nextPlayers = state.players.map((p, idx) => ({
    ...p,
    hand: hands[idx],
    melds: [] as OpenMeld[],
    river: [] as RiverEntry[],
    isRiichi: false,
    isDoubleRiichi: false,
    isIppatsu: false,
    isFirstUninterruptedTurn: true,
    temporaryMissedRon: false,
    riichiMissedRon: false,
  })) as unknown as [PlayerSeatState, PlayerSeatState, PlayerSeatState, PlayerSeatState];

  const drawn = drawFromLiveWall(wall);
  const dealer = state.dealerSeat;
  if (drawn.tile) {
    nextPlayers[dealer] = {
      ...nextPlayers[dealer],
      hand: [...nextPlayers[dealer].hand, drawn.tile],
    };
  }

  const label = formatRoundLabel(state.roundIndex, state.honba);
  return {
    ...state,
    wall: drawn.wall,
    players: nextPlayers,
    currentTurnSeat: dealer,
    phase: nextPlayers[dealer].isHuman ? 'player_turn' : 'cpu_turn',
    isRinshanTurn: false,
    pendingClaim: null,
    lastRoundSummary: null,
    actionLog: [...state.actionLog.slice(-14), `${label} 開始（親：${nextPlayers[dealer].name}）`],
  };
}

/**
 * プレイヤーに見せてよいビューのみを構築する（CPU AI・初心者サポート共通）。
 */
export function buildVisibleViewForSeat(
  state: GameState,
  seatIndex: number
): CpuVisibleView {
  const p = state.players[seatIndex];
  return {
    seatIndex,
    hand: p.hand,
    ownMelds: p.melds,
    ownRiverKinds: p.river.map((r) => r.tile.kind),
    isOwnRiichi: p.isRiichi,
    isOwnMenzen: p.melds.every((m) => m.isConcealed),
    allRiverKinds: state.players.map((pl) => pl.river.map((r) => r.tile.kind)),
    allMelds: state.players.map((pl) => pl.melds),
    allRiichi: state.players.map((pl) => pl.isRiichi),
    doraIndicators: getVisibleDoraIndicators(state.wall),
    roundWindKind: roundWindKindFor(state.roundIndex),
    seatWindKind: seatWindKindFor(seatIndex, state.dealerSeat),
    remainingWallCount: state.wall.liveWall.length,
    honba: state.honba,
    scores: state.players.map((pl) => pl.score),
  };
}

/**
 * ある席が現在手番（14枚相当）でツモ和了可能かを計算する。
 */
export function evaluateTsumoOpportunity(
  state: GameState,
  seatIndex: number
): ScoreCalculationResult | null {
  const p = state.players[seatIndex];
  if (p.hand.length % 3 !== 2) return null;
  const winTile = p.hand[p.hand.length - 1];
  const doraInd = getVisibleDoraIndicators(state.wall);
  const uraInd =
    p.isRiichi || p.isDoubleRiichi ? getUraDoraIndicators(state.wall) : [];
  const allTilesInHandAndMelds = [...p.hand];
  const { dora, redDora, uraDora } = countDoraInTiles(
    allTilesInHandAndMelds,
    doraInd,
    uraInd
  );
  // 副露内の赤ドラも加算
  const meldRed = p.melds.reduce((s, m) => s + m.redCount, 0);
  const meldDora = countMeldDora(p.melds, doraInd, uraInd);

  const ctx: YakuContext = {
    isTsumo: true,
    isRiichi: p.isRiichi,
    isDoubleRiichi: p.isDoubleRiichi,
    isIppatsu: p.isIppatsu,
    isHaitei: state.wall.liveWall.length === 0 && !state.isRinshanTurn,
    isHoutei: false,
    isRinshan: state.isRinshanTurn,
    isChankan: false,
    isTenhou: p.isFirstUninterruptedTurn && seatIndex === state.dealerSeat,
    isChiihou: p.isFirstUninterruptedTurn && seatIndex !== state.dealerSeat,
    roundWindKind: roundWindKindFor(state.roundIndex),
    seatWindKind: seatWindKindFor(seatIndex, state.dealerSeat),
    doraCount: dora + meldDora.dora,
    redDoraCount: redDora + meldRed,
    uraDoraCount: uraDora + meldDora.uraDora,
  };

  const res = evaluateHandScore(
    p.hand.map((t) => t.kind),
    p.melds,
    winTile.kind,
    seatIndex === state.dealerSeat,
    ctx
  );
  return res.isValid ? res : null;
}

function countMeldDora(
  melds: readonly OpenMeld[],
  doraInd: readonly TileInstance[],
  uraInd: readonly TileInstance[]
): { dora: number; uraDora: number } {
  const fakeTiles: TileInstance[] = [];
  for (const m of melds) {
    for (const k of m.kinds) {
      fakeTiles.push({ uid: -1, kind: k, isRed: false });
    }
  }
  const { dora, uraDora } = countDoraInTiles(fakeTiles, doraInd, uraInd);
  return { dora, uraDora };
}

/**
 * リーチ宣言時に切って聴牌を保てる牌 UID セットを返す。
 */
export function getValidRiichiDiscardUids(
  state: GameState,
  seatIndex: number
): Set<number> {
  const p = state.players[seatIndex];
  const valid = new Set<number>();
  const isMenzen = p.melds.every((m) => m.isConcealed);
  if (
    p.isRiichi ||
    !isMenzen ||
    p.score < 1000 ||
    state.wall.liveWall.length < 4
  ) {
    return valid;
  }

  for (const candidate of p.hand) {
    const rest = p.hand.filter((t) => t.uid !== candidate.uid);
    const sh = computeShanten(
      rest.map((t) => t.kind),
      p.melds.length
    );
    if (sh === 0) {
      const waits = computeWaits(
        rest.map((t) => t.kind),
        p.melds
      );
      if (waits.length > 0) {
        valid.add(candidate.uid);
      }
    }
  }
  return valid;
}

/**
 * 暗槓・加槓できる候補を返す。
 */
export function getAvailableSelfKans(
  state: GameState,
  seatIndex: number
): { ankanKinds: number[]; kakanTiles: TileInstance[] } {
  const p = state.players[seatIndex];
  if (state.wall.liveWall.length === 0 || state.wall.rinshanUsed >= 4) {
    return { ankanKinds: [], kakanTiles: [] };
  }

  const ankanKinds: number[] = [];
  const counts = new Map<number, number>();
  for (const t of p.hand) {
    counts.set(t.kind, (counts.get(t.kind) ?? 0) + 1);
  }
  for (const [k, cnt] of counts.entries()) {
    if (cnt === 4) {
      // リーチ中の暗槓は待ちが変わらない場合のみ許可（簡易化：リーチ中は暗槓不可）
      if (!p.isRiichi) ankanKinds.push(k);
    }
  }

  const kakanTiles: TileInstance[] = [];
  if (!p.isRiichi) {
    for (const m of p.melds) {
      if (m.type === 'koutsu') {
        const match = p.hand.find((t) => t.kind === m.kinds[0]);
        if (match) kakanTiles.push(match);
      }
    }
  }

  return { ankanKinds, kakanTiles };
}

/**
 * 現在の手番プレイヤーが打牌する共通処理。
 */
function applyDiscard(
  state: GameState,
  seatIndex: number,
  tileUid: number,
  declareRiichi: boolean
): GameState {
  const p = state.players[seatIndex];
  const tileIdx = p.hand.findIndex((t) => t.uid === tileUid);
  if (tileIdx === -1) {
    throw new Error(`Tile uid ${tileUid} not found in seat ${seatIndex} hand`);
  }
  const discardedTile = p.hand[tileIdx];
  const remainingUnsorted = p.hand.filter((_, i) => i !== tileIdx);
  const nextHand = sortTiles(remainingUnsorted);

  let nextScore = p.score;
  let nextRiichiSticks = state.riichiSticks;
  let nextIsRiichi = p.isRiichi;
  let nextIsDoubleRiichi = p.isDoubleRiichi;
  let nextIsIppatsu = false;

  if (declareRiichi && !p.isRiichi) {
    const validRiichi = getValidRiichiDiscardUids(state, seatIndex);
    if (validRiichi.has(tileUid)) {
      nextScore -= 1000;
      nextRiichiSticks += 1;
      nextIsRiichi = true;
      nextIsDoubleRiichi = p.isFirstUninterruptedTurn;
      nextIsIppatsu = true;
    }
  }

  const nextPlayers = state.players.map((pl, idx) => {
    if (idx !== seatIndex) return pl;
    return {
      ...pl,
      score: nextScore,
      hand: nextHand,
      river: [
        ...pl.river,
        {
          tile: discardedTile,
          isRiichiDeclare: declareRiichi && !p.isRiichi && nextIsRiichi,
          wasCalled: false,
        },
      ],
      isRiichi: nextIsRiichi,
      isDoubleRiichi: nextIsDoubleRiichi,
      isIppatsu: nextIsIppatsu,
      isFirstUninterruptedTurn: false,
      temporaryMissedRon: false, // 自分の打牌で同巡フリテン解除
    };
  }) as [PlayerSeatState, PlayerSeatState, PlayerSeatState, PlayerSeatState];

  const riichiTag =
    declareRiichi && !p.isRiichi && nextIsRiichi ? '【リーチ】' : '';
  const nextState: GameState = {
    ...state,
    players: nextPlayers,
    riichiSticks: nextRiichiSticks,
    isRinshanTurn: false,
    turnCount: state.turnCount + 1,
    actionLog: [
      ...state.actionLog.slice(-14),
      `${p.name}: ${discardedTile.isRed ? '赤' : ''}${tileName(discardedTile.kind)} 打${riichiTag}`,
    ],
  };

  return evaluateClaimsOnDiscard(nextState, seatIndex, discardedTile, false);
}

/**
 * 捨て牌（または加槓の槍槓）に対して他家のロン・ポン・チー・カンを判定する。
 */
function evaluateClaimsOnDiscard(
  state: GameState,
  discarderSeat: number,
  discardedTile: TileInstance,
  isChankanCheck: boolean
): GameState {
  const humanSeat = state.players.findIndex((p) => p.isHuman);
  let humanOptions: CpuClaimOption[] = [];
  const cpuDecisions: { seat: number; action: CpuClaimOption }[] = [];

  for (let offset = 1; offset <= 3; offset++) {
    const seat = (discarderSeat + offset) % 4;
    const options = getClaimOptionsForSeat(
      state,
      seat,
      discarderSeat,
      discardedTile,
      isChankanCheck
    );
    if (options.length === 0) continue;

    if (seat === humanSeat) {
      humanOptions = options;
    } else {
      const p = state.players[seat];
      const view = buildVisibleViewForSeat(state, seat);
      const chosen = cpuChooseClaimAction(
        view,
        discardedTile,
        options,
        p.personalityId ?? 'lady',
        state.difficulty
      );
      if (chosen) {
        cpuDecisions.push({ seat, action: chosen });
      }
    }
  }

  // 人間に鳴き／ロンの選択肢がある場合はユーザー入力待ちへ
  if (humanOptions.length > 0) {
    return {
      ...state,
      phase: 'claim_prompt',
      pendingClaim: {
        discarderSeat,
        discardedTile,
        isChankanCheck,
        humanOptions,
        cpuDecisions,
      },
    };
  }

  // 人間に選択肢がなければ CPU の決定を優先順（ロン頭ハネ > ポン/カン > チー）で適用
  if (cpuDecisions.length > 0) {
    return resolveBestClaim(
      state,
      discarderSeat,
      discardedTile,
      isChankanCheck,
      cpuDecisions
    );
  }

  // 誰も鳴かない
  if (isChankanCheck) {
    // 槍槓が起きなかったので加槓の嶺上ツモを実行
    return drawAfterKan(state, discarderSeat);
  }
  return advanceToNextDraw(state, (discarderSeat + 1) % 4);
}

/**
 * 特定席が捨て牌に対して取れるアクション一覧（ロン・ポン・チー・カン）を返す。
 */
export function getClaimOptionsForSeat(
  state: GameState,
  seatIndex: number,
  discarderSeat: number,
  discardedTile: TileInstance,
  isChankanCheck: boolean
): CpuClaimOption[] {
  const p = state.players[seatIndex];
  const options: CpuClaimOption[] = [];

  // 1. ロン判定（フリテン時は不可）
  const tenpaiInfo = evaluateTenpaiAndFuriten(
    p.hand.map((t) => t.kind),
    p.melds,
    p.river.map((r) => r.tile.kind),
    p.temporaryMissedRon,
    p.riichiMissedRon
  );

  if (
    tenpaiInfo.isTenpai &&
    !tenpaiInfo.isFuriten &&
    tenpaiInfo.waits.includes(discardedTile.kind)
  ) {
    const ronScore = evaluateRonOpportunity(
      state,
      seatIndex,
      discardedTile,
      isChankanCheck
    );
    if (ronScore) {
      options.push({ type: 'ron' });
    }
  }

  // 槍槓チェック時はロンのみ
  if (isChankanCheck) return options;

  // リーチ中・残り山が4枚未満（最終巡相当）はポン・チー・カン不可
  if (p.isRiichi || state.wall.liveWall.length === 0) {
    return options;
  }

  const sameCount = p.hand.filter((t) => t.kind === discardedTile.kind).length;
  if (sameCount >= 2) {
    options.push({ type: 'pon' });
  }
  if (sameCount === 3 && state.wall.rinshanUsed < 4) {
    options.push({ type: 'kan' });
  }

  // チー（上家からのみ・数牌のみ）
  const isKamicha = (discarderSeat + 1) % 4 === seatIndex;
  if (isKamicha && discardedTile.kind < 27) {
    const k = discardedTile.kind;
    const r = k % 9;
    const handKinds = new Set(p.hand.map((t) => t.kind));

    if (r >= 2 && handKinds.has(k - 2) && handKinds.has(k - 1)) {
      options.push({ type: 'chii', chiiKinds: [k - 2, k - 1] });
    }
    if (r >= 1 && r <= 7 && handKinds.has(k - 1) && handKinds.has(k + 1)) {
      options.push({ type: 'chii', chiiKinds: [k - 1, k + 1] });
    }
    if (r <= 6 && handKinds.has(k + 1) && handKinds.has(k + 2)) {
      options.push({ type: 'chii', chiiKinds: [k + 1, k + 2] });
    }
  }

  return options;
}

/**
 * ロン和了が成立するか計算する（フリテン判定は呼び出し元で確認済み前提でも安全に再確認）。
 */
export function evaluateRonOpportunity(
  state: GameState,
  seatIndex: number,
  discardedTile: TileInstance,
  isChankan: boolean
): ScoreCalculationResult | null {
  const p = state.players[seatIndex];
  const tenpaiInfo = evaluateTenpaiAndFuriten(
    p.hand.map((t) => t.kind),
    p.melds,
    p.river.map((r) => r.tile.kind),
    p.temporaryMissedRon,
    p.riichiMissedRon
  );
  if (tenpaiInfo.isFuriten) return null;

  const doraInd = getVisibleDoraIndicators(state.wall);
  const uraInd =
    p.isRiichi || p.isDoubleRiichi ? getUraDoraIndicators(state.wall) : [];

  const handWithWin = [...p.hand, discardedTile];
  const { dora, redDora, uraDora } = countDoraInTiles(
    handWithWin,
    doraInd,
    uraInd
  );
  const meldRed = p.melds.reduce((s, m) => s + m.redCount, 0);
  const meldDora = countMeldDora(p.melds, doraInd, uraInd);

  const ctx: YakuContext = {
    isTsumo: false,
    isRiichi: p.isRiichi,
    isDoubleRiichi: p.isDoubleRiichi,
    isIppatsu: p.isIppatsu,
    isHaitei: false,
    isHoutei: state.wall.liveWall.length === 0 && !isChankan,
    isRinshan: false,
    isChankan,
    isTenhou: false,
    isChiihou: false,
    roundWindKind: roundWindKindFor(state.roundIndex),
    seatWindKind: seatWindKindFor(seatIndex, state.dealerSeat),
    doraCount: dora + meldDora.dora,
    redDoraCount: redDora + meldRed,
    uraDoraCount: uraDora + meldDora.uraDora,
  };

  const res = evaluateHandScore(
    handWithWin.map((t) => t.kind),
    p.melds,
    discardedTile.kind,
    seatIndex === state.dealerSeat,
    ctx
  );
  return res.isValid ? res : null;
}

/**
 * ロン（頭ハネ）＞ ポン／カン ＞ チー の優先順で鳴き・ロンを解決する。
 */
function resolveBestClaim(
  state: GameState,
  discarderSeat: number,
  discardedTile: TileInstance,
  isChankanCheck: boolean,
  decisions: { seat: number; action: CpuClaimOption }[]
): GameState {
  // 1. ロン（頭ハネ：放銃者から反時計回りで最短の席のみ）
  const rons = decisions.filter((d) => d.action.type === 'ron');
  if (rons.length > 0) {
    rons.sort(
      (a, b) =>
        ((a.seat - discarderSeat + 4) % 4) - ((b.seat - discarderSeat + 4) % 4)
    );
    const winnerSeat = rons[0].seat;
    return applyRonWin(state, winnerSeat, discarderSeat, discardedTile, isChankanCheck);
  }

  // 2. ポン / 大明槓
  const ponOrKan = decisions.find(
    (d) => d.action.type === 'pon' || d.action.type === 'kan'
  );
  if (ponOrKan) {
    if (ponOrKan.action.type === 'pon') {
      return applyPon(state, ponOrKan.seat, discarderSeat, discardedTile);
    }
    return applyDaiminkan(state, ponOrKan.seat, discarderSeat, discardedTile);
  }

  // 3. チー
  const chii = decisions.find((d) => d.action.type === 'chii');
  if (chii && chii.action.chiiKinds) {
    return applyChii(
      state,
      chii.seat,
      discarderSeat,
      discardedTile,
      chii.action.chiiKinds
    );
  }

  if (isChankanCheck) return drawAfterKan(state, discarderSeat);
  return advanceToNextDraw(state, (discarderSeat + 1) % 4);
}

function markLastRiverCalled(
  players: readonly PlayerSeatState[],
  discarderSeat: number
): [PlayerSeatState, PlayerSeatState, PlayerSeatState, PlayerSeatState] {
  return players.map((pl, idx) => {
    if (idx !== discarderSeat || pl.river.length === 0) return pl;
    const nextRiver = [...pl.river];
    const lastIdx = nextRiver.length - 1;
    nextRiver[lastIdx] = { ...nextRiver[lastIdx], wasCalled: true };
    return { ...pl, river: nextRiver };
  }) as [PlayerSeatState, PlayerSeatState, PlayerSeatState, PlayerSeatState];
}

function clearAllIppatsuAndFirstTurn(
  players: readonly PlayerSeatState[]
): [PlayerSeatState, PlayerSeatState, PlayerSeatState, PlayerSeatState] {
  return players.map((pl) => ({
    ...pl,
    isIppatsu: false,
    isFirstUninterruptedTurn: false,
  })) as [PlayerSeatState, PlayerSeatState, PlayerSeatState, PlayerSeatState];
}

function removeTilesByKinds(
  hand: readonly TileInstance[],
  kindsToRemove: readonly number[]
): { remaining: TileInstance[]; removed: TileInstance[] } {
  const remaining = [...hand];
  const removed: TileInstance[] = [];
  for (const k of kindsToRemove) {
    // 非赤牌を優先して消費し、手元に赤を残す
    let idx = remaining.findIndex((t) => t.kind === k && !t.isRed);
    if (idx === -1) {
      idx = remaining.findIndex((t) => t.kind === k);
    }
    if (idx === -1) {
      throw new Error(`Missing tile kind ${k} for meld`);
    }
    removed.push(remaining[idx]);
    remaining.splice(idx, 1);
  }
  return { remaining, removed };
}

function applyPon(
  state: GameState,
  callerSeat: number,
  discarderSeat: number,
  discardedTile: TileInstance
): GameState {
  let players = markLastRiverCalled(state.players, discarderSeat);
  players = clearAllIppatsuAndFirstTurn(players);

  const caller = players[callerSeat];
  const { remaining, removed } = removeTilesByKinds(caller.hand, [
    discardedTile.kind,
    discardedTile.kind,
  ]);
  const redCount =
    (discardedTile.isRed ? 1 : 0) + removed.filter((t) => t.isRed).length;

  const newMeld: OpenMeld = {
    type: 'koutsu',
    kinds: [discardedTile.kind, discardedTile.kind, discardedTile.kind],
    tileUids: [discardedTile.uid, ...removed.map((t) => t.uid)],
    isConcealed: false,
    fromSeat: discarderSeat,
    calledKind: discardedTile.kind,
    redCount,
  };

  players[callerSeat] = {
    ...caller,
    hand: sortTiles(remaining),
    melds: [...caller.melds, newMeld],
  };

  return {
    ...state,
    players,
    pendingClaim: null,
    currentTurnSeat: callerSeat,
    phase: caller.isHuman ? 'player_turn' : 'cpu_turn',
    isRinshanTurn: false,
    actionLog: [
      ...state.actionLog.slice(-14),
      `${caller.name} が ${tileName(discardedTile.kind)} をポン`,
    ],
  };
}

function applyChii(
  state: GameState,
  callerSeat: number,
  discarderSeat: number,
  discardedTile: TileInstance,
  chiiKinds: [number, number]
): GameState {
  let players = markLastRiverCalled(state.players, discarderSeat);
  players = clearAllIppatsuAndFirstTurn(players);

  const caller = players[callerSeat];
  const { remaining, removed } = removeTilesByKinds(caller.hand, chiiKinds);
  const redCount =
    (discardedTile.isRed ? 1 : 0) + removed.filter((t) => t.isRed).length;
  const meldKinds = [discardedTile.kind, ...chiiKinds].sort((a, b) => a - b);

  const newMeld: OpenMeld = {
    type: 'shuntsu',
    kinds: meldKinds,
    tileUids: [discardedTile.uid, ...removed.map((t) => t.uid)],
    isConcealed: false,
    fromSeat: discarderSeat,
    calledKind: discardedTile.kind,
    redCount,
  };

  players[callerSeat] = {
    ...caller,
    hand: sortTiles(remaining),
    melds: [...caller.melds, newMeld],
  };

  return {
    ...state,
    players,
    pendingClaim: null,
    currentTurnSeat: callerSeat,
    phase: caller.isHuman ? 'player_turn' : 'cpu_turn',
    isRinshanTurn: false,
    actionLog: [
      ...state.actionLog.slice(-14),
      `${caller.name} が ${tileName(discardedTile.kind)} をチー`,
    ],
  };
}

function applyDaiminkan(
  state: GameState,
  callerSeat: number,
  discarderSeat: number,
  discardedTile: TileInstance
): GameState {
  let players = markLastRiverCalled(state.players, discarderSeat);
  players = clearAllIppatsuAndFirstTurn(players);

  const caller = players[callerSeat];
  const { remaining, removed } = removeTilesByKinds(caller.hand, [
    discardedTile.kind,
    discardedTile.kind,
    discardedTile.kind,
  ]);
  const redCount =
    (discardedTile.isRed ? 1 : 0) + removed.filter((t) => t.isRed).length;

  const newMeld: OpenMeld = {
    type: 'kantsu',
    kinds: [
      discardedTile.kind,
      discardedTile.kind,
      discardedTile.kind,
      discardedTile.kind,
    ],
    tileUids: [discardedTile.uid, ...removed.map((t) => t.uid)],
    isConcealed: false,
    fromSeat: discarderSeat,
    calledKind: discardedTile.kind,
    redCount,
  };

  players[callerSeat] = {
    ...caller,
    hand: sortTiles(remaining),
    melds: [...caller.melds, newMeld],
  };

  const nextState: GameState = {
    ...state,
    players,
    pendingClaim: null,
    actionLog: [
      ...state.actionLog.slice(-14),
      `${caller.name} が ${tileName(discardedTile.kind)} を大明槓`,
    ],
  };

  return drawAfterKan(nextState, callerSeat);
}

function drawAfterKan(state: GameState, seatIndex: number): GameState {
  const rinshan = drawRinshanTile(state.wall);
  if (!rinshan.tile) {
    return resolveExhaustiveDraw(state);
  }
  const wallWithDora = revealNextDoraIndicator(rinshan.wall);
  const nextPlayers = state.players.map((pl, idx) =>
    idx === seatIndex
      ? { ...pl, hand: [...pl.hand, rinshan.tile!] }
      : pl
  ) as [PlayerSeatState, PlayerSeatState, PlayerSeatState, PlayerSeatState];

  return {
    ...state,
    wall: wallWithDora,
    players: nextPlayers,
    currentTurnSeat: seatIndex,
    phase: nextPlayers[seatIndex].isHuman ? 'player_turn' : 'cpu_turn',
    isRinshanTurn: true,
    pendingClaim: null,
  };
}

/**
 * 次の席へツモを進める。ツモ山が空なら荒牌流局。
 */
function advanceToNextDraw(state: GameState, nextSeat: number): GameState {
  if (state.wall.liveWall.length === 0) {
    return resolveExhaustiveDraw(state);
  }

  const drawn = drawFromLiveWall(state.wall);
  if (!drawn.tile) {
    return resolveExhaustiveDraw(state);
  }

  const nextPlayers = state.players.map((pl, idx) =>
    idx === nextSeat
      ? { ...pl, hand: [...pl.hand, drawn.tile!] }
      : pl
  ) as [PlayerSeatState, PlayerSeatState, PlayerSeatState, PlayerSeatState];

  return {
    ...state,
    wall: drawn.wall,
    players: nextPlayers,
    currentTurnSeat: nextSeat,
    phase: nextPlayers[nextSeat].isHuman ? 'player_turn' : 'cpu_turn',
    isRinshanTurn: false,
    pendingClaim: null,
  };
}

function applyRonWin(
  state: GameState,
  winnerSeat: number,
  loserSeat: number,
  winningTile: TileInstance,
  isChankan: boolean
): GameState {
  const scoreResult = evaluateRonOpportunity(
    state,
    winnerSeat,
    winningTile,
    isChankan
  );
  if (!scoreResult) {
    throw new Error(`Invalid Ron for seat ${winnerSeat}`);
  }

  const winner = state.players[winnerSeat];
  const honbaBonus = state.honba * 300;
  const riichiSticksBonus = state.riichiSticks * 1000;
  const totalFromLoser = scoreResult.ronPoints + honbaBonus;

  const scoreChanges: [number, number, number, number] = [0, 0, 0, 0];
  scoreChanges[winnerSeat] += totalFromLoser + riichiSticksBonus;
  scoreChanges[loserSeat] -= totalFromLoser;

  const nextPlayers = state.players.map((pl, idx) => ({
    ...pl,
    score: pl.score + scoreChanges[idx],
  })) as [PlayerSeatState, PlayerSeatState, PlayerSeatState, PlayerSeatState];

  const uraInd =
    winner.isRiichi || winner.isDoubleRiichi
      ? getUraDoraIndicators(state.wall)
      : [];

  return {
    ...state,
    players: nextPlayers,
    riichiSticks: 0,
    pendingClaim: null,
    phase: 'round_result',
    lastRoundSummary: {
      type: 'ron',
      winnerSeat,
      loserSeat,
      winningTile,
      winningHand: [...winner.hand, winningTile],
      winningMelds: winner.melds,
      scoreResult,
      honbaBonus,
      riichiSticksBonus,
      uraDoraIndicators: uraInd,
      scoreChanges,
    },
    actionLog: [
      ...state.actionLog.slice(-14),
      `${winner.name} が ${state.players[loserSeat].name} からロン和了（${scoreResult.scoreDisplay}）`,
    ],
  };
}

function applyTsumoWin(state: GameState, winnerSeat: number): GameState {
  const scoreResult = evaluateTsumoOpportunity(state, winnerSeat);
  if (!scoreResult) {
    throw new Error(`Invalid Tsumo for seat ${winnerSeat}`);
  }

  const winner = state.players[winnerSeat];
  const winningTile = winner.hand[winner.hand.length - 1];
  const isDealer = winnerSeat === state.dealerSeat;
  const honbaPerPlayer = state.honba * 100;
  const honbaBonus = state.honba * 300;
  const riichiSticksBonus = state.riichiSticks * 1000;

  const scoreChanges: [number, number, number, number] = [0, 0, 0, 0];
  for (let s = 0; s < 4; s++) {
    if (s === winnerSeat) continue;
    const pay =
      (isDealer || s === state.dealerSeat
        ? scoreResult.tsumoDealerPay
        : scoreResult.tsumoNonDealerPay) + honbaPerPlayer;
    scoreChanges[s] -= pay;
    scoreChanges[winnerSeat] += pay;
  }
  scoreChanges[winnerSeat] += riichiSticksBonus;

  const nextPlayers = state.players.map((pl, idx) => ({
    ...pl,
    score: pl.score + scoreChanges[idx],
  })) as [PlayerSeatState, PlayerSeatState, PlayerSeatState, PlayerSeatState];

  const uraInd =
    winner.isRiichi || winner.isDoubleRiichi
      ? getUraDoraIndicators(state.wall)
      : [];

  return {
    ...state,
    players: nextPlayers,
    riichiSticks: 0,
    pendingClaim: null,
    phase: 'round_result',
    lastRoundSummary: {
      type: 'tsumo',
      winnerSeat,
      loserSeat: null,
      winningTile,
      winningHand: winner.hand,
      winningMelds: winner.melds,
      scoreResult,
      honbaBonus,
      riichiSticksBonus,
      uraDoraIndicators: uraInd,
      scoreChanges,
    },
    actionLog: [
      ...state.actionLog.slice(-14),
      `${winner.name} がツモ和了（${scoreResult.scoreDisplay}）`,
    ],
  };
}

function resolveExhaustiveDraw(state: GameState): GameState {
  const tenpaiSeats: number[] = [];
  for (let s = 0; s < 4; s++) {
    const p = state.players[s];
    const sh = computeShanten(
      p.hand.map((t) => t.kind),
      p.melds.length
    );
    if (sh === 0) tenpaiSeats.push(s);
  }

  const scoreChanges: [number, number, number, number] = [0, 0, 0, 0];
  if (tenpaiSeats.length === 1) {
    for (let s = 0; s < 4; s++) {
      scoreChanges[s] = tenpaiSeats.includes(s) ? 3000 : -1000;
    }
  } else if (tenpaiSeats.length === 2) {
    for (let s = 0; s < 4; s++) {
      scoreChanges[s] = tenpaiSeats.includes(s) ? 1500 : -1500;
    }
  } else if (tenpaiSeats.length === 3) {
    for (let s = 0; s < 4; s++) {
      scoreChanges[s] = tenpaiSeats.includes(s) ? 1000 : -3000;
    }
  }

  const nextPlayers = state.players.map((pl, idx) => ({
    ...pl,
    score: pl.score + scoreChanges[idx],
  })) as [PlayerSeatState, PlayerSeatState, PlayerSeatState, PlayerSeatState];

  return {
    ...state,
    players: nextPlayers,
    pendingClaim: null,
    phase: 'round_result',
    lastRoundSummary: {
      type: 'exhaustive_draw',
      tenpaiSeats,
      scoreChanges,
    },
    actionLog: [
      ...state.actionLog.slice(-14),
      `荒牌流局（聴牌: ${
        tenpaiSeats.length > 0
          ? tenpaiSeats.map((s) => nextPlayers[s].name).join('・')
          : 'なし'
      }）`,
    ],
  };
}

// ==========================================================================
// 公開アクション API（UI やテストから呼び出す）
// ==========================================================================

export function playerDiscard(
  state: GameState,
  tileUid: number,
  declareRiichi: boolean = false
): GameState {
  if (state.phase !== 'player_turn') {
    throw new Error(`Cannot discard in phase ${state.phase}`);
  }
  const seat = state.currentTurnSeat;
  const p = state.players[seat];
  if (!p.isHuman) {
    throw new Error('Current turn seat is not human');
  }
  if (p.isRiichi) {
    const tsumoTile = p.hand[p.hand.length - 1];
    if (tileUid !== tsumoTile.uid) {
      throw new Error('While in Riichi, must discard drawn tile');
    }
  }
  return applyDiscard(state, seat, tileUid, declareRiichi);
}

export function playerTsumo(state: GameState): GameState {
  if (state.phase !== 'player_turn') {
    throw new Error(`Cannot tsumo in phase ${state.phase}`);
  }
  return applyTsumoWin(state, state.currentTurnSeat);
}

export function playerAnkan(state: GameState, kind: number): GameState {
  if (state.phase !== 'player_turn') {
    throw new Error(`Cannot ankan in phase ${state.phase}`);
  }
  const seat = state.currentTurnSeat;
  const p = state.players[seat];
  const { remaining, removed } = removeTilesByKinds(p.hand, [kind, kind, kind, kind]);
  const redCount = removed.filter((t) => t.isRed).length;

  const newMeld: OpenMeld = {
    type: 'kantsu',
    kinds: [kind, kind, kind, kind],
    tileUids: removed.map((t) => t.uid),
    isConcealed: true,
    fromSeat: null,
    calledKind: null,
    redCount,
  };

  let players = clearAllIppatsuAndFirstTurn(state.players);
  players[seat] = {
    ...p,
    hand: sortTiles(remaining),
    melds: [...p.melds, newMeld],
  };

  const nextState: GameState = {
    ...state,
    players,
    actionLog: [
      ...state.actionLog.slice(-14),
      `${p.name} が ${tileName(kind)} を暗槓`,
    ],
  };
  return drawAfterKan(nextState, seat);
}

export function playerKakan(state: GameState, tileUid: number): GameState {
  if (state.phase !== 'player_turn') {
    throw new Error(`Cannot kakan in phase ${state.phase}`);
  }
  const seat = state.currentTurnSeat;
  const p = state.players[seat];
  const tile = p.hand.find((t) => t.uid === tileUid);
  if (!tile) throw new Error(`Tile ${tileUid} not found for kakan`);

  const meldIdx = p.melds.findIndex(
    (m) => m.type === 'koutsu' && m.kinds[0] === tile.kind
  );
  if (meldIdx === -1) throw new Error('Matching pon meld not found for kakan');

  const nextMelds = p.melds.map((m, idx) =>
    idx === meldIdx
      ? {
          ...m,
          type: 'kantsu' as const,
          kinds: [...m.kinds, tile.kind],
          tileUids: [...(m.tileUids ?? []), tile.uid],
          redCount: m.redCount + (tile.isRed ? 1 : 0),
        }
      : m
  );

  let players = clearAllIppatsuAndFirstTurn(state.players);
  players[seat] = {
    ...p,
    hand: sortTiles(p.hand.filter((t) => t.uid !== tileUid)),
    melds: nextMelds,
  };

  const nextState: GameState = {
    ...state,
    players,
    actionLog: [
      ...state.actionLog.slice(-14),
      `${p.name} が ${tileName(tile.kind)} を加槓`,
    ],
  };

  // 槍槓チェック（他家がロンできるか）
  return evaluateClaimsOnDiscard(nextState, seat, tile, true);
}

export function playerRespondToClaim(
  state: GameState,
  action: 'ron' | 'pon' | 'chii' | 'kan' | 'pass',
  chiiKinds?: [number, number]
): GameState {
  if (state.phase !== 'claim_prompt' || !state.pendingClaim) {
    throw new Error('No pending claim prompt');
  }
  const humanSeat = state.players.findIndex((p) => p.isHuman);
  const { discarderSeat, discardedTile, isChankanCheck, humanOptions, cpuDecisions } =
    state.pendingClaim;

  if (action === 'pass') {
    const hadRonOption = humanOptions.some((o) => o.type === 'ron');
    let nextPlayers = state.players;
    if (hadRonOption) {
      nextPlayers = state.players.map((pl, idx) =>
        idx === humanSeat
          ? {
              ...pl,
              temporaryMissedRon: true,
              riichiMissedRon: pl.riichiMissedRon || pl.isRiichi,
            }
          : pl
      ) as [PlayerSeatState, PlayerSeatState, PlayerSeatState, PlayerSeatState];
    }
    const baseState = { ...state, players: nextPlayers };
    if (cpuDecisions.length > 0) {
      return resolveBestClaim(
        baseState,
        discarderSeat,
        discardedTile,
        isChankanCheck,
        cpuDecisions
      );
    }
    if (isChankanCheck) return drawAfterKan(baseState, discarderSeat);
    return advanceToNextDraw(baseState, (discarderSeat + 1) % 4);
  }

  const chosen: CpuClaimOption =
    action === 'chii' ? { type: 'chii', chiiKinds } : { type: action };

  return resolveBestClaim(
    state,
    discarderSeat,
    discardedTile,
    isChankanCheck,
    [...cpuDecisions, { seat: humanSeat, action: chosen }]
  );
}

/**
 * CPU の1手番を実行する（phase === 'cpu_turn' のとき）。
 */
export function stepCpu(
  state: GameState,
  rng: () => number = Math.random
): GameState {
  if (state.phase !== 'cpu_turn') {
    throw new Error(`stepCpu called in invalid phase ${state.phase}`);
  }
  const seat = state.currentTurnSeat;
  const cpu = state.players[seat];
  if (cpu.isHuman) {
    throw new Error('stepCpu called on human seat');
  }

  const view = buildVisibleViewForSeat(state, seat);

  // 1. ツモ和了判定
  const tsumoRes = evaluateTsumoOpportunity(state, seat);
  if (tsumoRes && cpuShouldTsumo(view, true)) {
    return applyTsumoWin(state, seat);
  }

  // 2. 暗槓・加槓判定
  const { ankanKinds, kakanTiles } = getAvailableSelfKans(state, seat);
  const kanChoice = cpuChooseSelfKan(
    view,
    ankanKinds,
    kakanTiles,
    cpu.personalityId ?? 'lady',
    state.difficulty
  );
  if (kanChoice) {
    if (kanChoice.type === 'ankan') {
      const { remaining, removed } = removeTilesByKinds(cpu.hand, [
        kanChoice.kind,
        kanChoice.kind,
        kanChoice.kind,
        kanChoice.kind,
      ]);
      const newMeld: OpenMeld = {
        type: 'kantsu',
        kinds: [kanChoice.kind, kanChoice.kind, kanChoice.kind, kanChoice.kind],
        tileUids: removed.map((t) => t.uid),
        isConcealed: true,
        fromSeat: null,
        calledKind: null,
        redCount: removed.filter((t) => t.isRed).length,
      };
      let players = clearAllIppatsuAndFirstTurn(state.players);
      players[seat] = { ...cpu, hand: sortTiles(remaining), melds: [...cpu.melds, newMeld] };
      const afterAnkan: GameState = {
        ...state,
        players,
        actionLog: [
          ...state.actionLog.slice(-14),
          `${cpu.name} が ${tileName(kanChoice.kind)} を暗槓`,
        ],
      };
      return drawAfterKan(afterAnkan, seat);
    } else {
      const tile = cpu.hand.find((t) => t.uid === kanChoice.tileUid);
      if (tile) {
        const nextMelds = cpu.melds.map((m) =>
          m.type === 'koutsu' && m.kinds[0] === tile.kind
            ? {
                ...m,
                type: 'kantsu' as const,
                kinds: [...m.kinds, tile.kind],
                tileUids: [...(m.tileUids ?? []), tile.uid],
                redCount: m.redCount + (tile.isRed ? 1 : 0),
              }
            : m
        );
        let players = clearAllIppatsuAndFirstTurn(state.players);
        players[seat] = {
          ...cpu,
          hand: sortTiles(cpu.hand.filter((t) => t.uid !== tile.uid)),
          melds: nextMelds,
        };
        const afterKakan: GameState = {
          ...state,
          players,
          actionLog: [
            ...state.actionLog.slice(-14),
            `${cpu.name} が ${tileName(tile.kind)} を加槓`,
          ],
        };
        return evaluateClaimsOnDiscard(afterKakan, seat, tile, true);
      }
    }
  }

  // 3. 打牌＋リーチ選択（公開情報のみ渡す）
  const validRiichi = getValidRiichiDiscardUids(state, seat);
  const decision = cpuChooseDiscard(
    view,
    cpu.personalityId ?? 'lady',
    state.difficulty,
    validRiichi,
    rng
  );
  return applyDiscard(state, seat, decision.tileUid, decision.declareRiichi);
}

/**
 * 局結果画面から次局（または終局）へ進める。
 */
export function proceedToNextRound(
  state: GameState,
  rng: () => number = Math.random
): GameState {
  if (state.phase !== 'round_result' || !state.lastRoundSummary) {
    throw new Error('Cannot proceed round outside round_result phase');
  }

  const summary = state.lastRoundSummary;
  const maxRoundIndex = state.mode === 'tonpuu' ? 3 : 7; // 東風: 東4(3), 半荘: 南4(7)

  let isDealerRenchan = false;
  let nextHonba = state.honba;

  if (summary.type === 'exhaustive_draw') {
    isDealerRenchan = summary.tenpaiSeats.includes(state.dealerSeat);
    nextHonba = state.honba + 1;
  } else {
    isDealerRenchan = summary.winnerSeat === state.dealerSeat;
    nextHonba = isDealerRenchan ? state.honba + 1 : 0;
  }

  if (isDealerRenchan) {
    return setupRound(
      {
        ...state,
        honba: nextHonba,
      },
      rng
    );
  }

  // 親流れ：最終局が終わっていれば終局
  if (state.roundIndex >= maxRoundIndex) {
    const standings = computeFinalStandings(state.players);
    // 残った供託リーチ棒があればトップへ加算
    const remainingSticks = state.riichiSticks * 1000;
    let finalPlayers = state.players;
    if (remainingSticks > 0) {
      const topSeat = standings[0].seatIndex;
      finalPlayers = state.players.map((pl, idx) =>
        idx === topSeat ? { ...pl, score: pl.score + remainingSticks } : pl
      ) as [PlayerSeatState, PlayerSeatState, PlayerSeatState, PlayerSeatState];
      standings[0] = { ...standings[0], score: standings[0].score + remainingSticks };
    }

    return {
      ...state,
      players: finalPlayers,
      riichiSticks: 0,
      phase: 'match_result',
      finalStandings: standings,
      actionLog: [
        ...state.actionLog.slice(-14),
        `終局！ 1位: ${standings[0].name}（${standings[0].score}点）`,
      ],
    };
  }

  return setupRound(
    {
      ...state,
      roundIndex: state.roundIndex + 1,
      dealerSeat: (state.dealerSeat + 1) % 4,
      honba: nextHonba,
    },
    rng
  );
}

export function computeFinalStandings(
  players: readonly PlayerSeatState[]
): FinalStanding[] {
  const sorted = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.seatIndex - b.seatIndex; // 同点は起家優先
  });
  return sorted.map((p, idx) => ({
    seatIndex: p.seatIndex,
    rank: (idx + 1) as 1 | 2 | 3 | 4,
    name: p.name,
    isHuman: p.isHuman,
    personalityId: p.personalityId,
    styleLabel: p.styleLabel,
    score: p.score,
  }));
}
