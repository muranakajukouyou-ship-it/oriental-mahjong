import React, { useEffect, useMemo, useRef, useState } from 'react';
import { tileName } from '../../mahjong.ts';
import { ArrowLeftIcon } from '../components/SalonIcons';
import { Tile } from '../components/Tile';
import { buildBeginnerRecommendations } from '../mahjong/beginnerAdvisor.ts';
import {
  CPU_CHARACTERS,
  type CpuPersonalityId,
  DEFAULT_CPU_LINEUP,
} from '../mahjong/cpuAi.ts';
import {
  buildVisibleViewForSeat,
  evaluateTsumoOpportunity,
  formatRoundLabel,
  type GameState,
  getAvailableSelfKans,
  getValidRiichiDiscardUids,
  playerAnkan,
  playerDiscard,
  playerKakan,
  playerRespondToClaim,
  playerTsumo,
  proceedToNextRound,
  seatWindLabel,
  startMatch,
  stepCpu,
  type MatchMode,
} from '../mahjong/gameEngine.ts';
import { evaluateTenpaiAndFuriten } from '../mahjong/handEvaluator.ts';
import { getTileById } from '../mahjong/tileData.ts';
import {
  getVisibleDoraIndicators,
  kindToTileDataId,
  type TileInstance,
} from '../mahjong/wall.ts';
import type { MatchRecord, PlayerSettings, SavedMatchState } from '../storage';

interface PlayRoomPageProps {
  settings: PlayerSettings;
  savedMatchSlot: SavedMatchState | null;
  onPersistMatch: (state: GameState) => Promise<void>;
  onCompleteMatch: (record: MatchRecord) => Promise<void>;
  onDiscardSavedSlot: () => Promise<void>;
  onBackHome: () => void;
  onOpenRecords: () => void;
  onOpenSettings: () => void;
}

const DIFFICULTY_LABELS: Record<PlayerSettings['difficulty'], string> = {
  beginner: '初級',
  standard: '中級',
  master: '上級',
};

function restoreGameState(slot: SavedMatchState | null): GameState | null {
  if (!slot || !slot.engineSnapshot) return null;
  const snap = slot.engineSnapshot as unknown as GameState;
  if (!snap || !Array.isArray(snap.players) || snap.players.length !== 4 || !snap.wall) {
    return null;
  }
  return snap;
}

function renderTileFromInstance(
  inst: TileInstance,
  size: 'hand' | 'river' | 'small',
  opts?: {
    selected?: boolean;
    dimmed?: boolean;
    riichi?: boolean;
    onClick?: () => void;
    tileAssist?: boolean;
  }
) {
  const def = getTileById(kindToTileDataId(inst.kind));
  return (
    <Tile
      key={inst.uid}
      tile={def}
      size={size}
      isRed={inst.isRed}
      selected={opts?.selected}
      dimmed={opts?.dimmed}
      riichi={opts?.riichi}
      onClick={opts?.onClick}
      title={
        def
          ? opts?.tileAssist
            ? `${inst.isRed ? '赤' : ''}${def.name}（${def.reading}）`
            : `${inst.isRed ? '赤' : ''}${def.name}`
          : undefined
      }
    />
  );
}

export const PlayRoomPage: React.FC<PlayRoomPageProps> = ({
  settings,
  savedMatchSlot,
  onPersistMatch,
  onCompleteMatch,
  onDiscardSavedSlot,
  onBackHome,
  onOpenRecords,
  onOpenSettings,
}) => {
  const [gameState, setGameState] = useState<GameState | null>(() =>
    restoreGameState(savedMatchSlot)
  );
  const [lobbyMode, setLobbyMode] = useState<MatchMode>('tonpuu');
  const [selectedCpus, setSelectedCpus] = useState<CpuPersonalityId[]>(
    DEFAULT_CPU_LINEUP
  );
  const [selectedTileUid, setSelectedTileUid] = useState<number | null>(null);
  const [riichiMode, setRiichiMode] = useState(false);
  const [fastCpu, setFastCpu] = useState(false);

  const completedMatchIdRef = useRef<string | null>(null);
  const lastSavedKeyRef = useRef<string>('');

  // savedMatchSlot が非同期に読み込まれた場合、まだ対局未開なら復元する
  useEffect(() => {
    if (!gameState && savedMatchSlot?.engineSnapshot) {
      const restored = restoreGameState(savedMatchSlot);
      if (restored) {
        setGameState(restored);
      }
    }
  }, [gameState, savedMatchSlot]);

  // 手番・状態の変化ごとに自動保存、終局時はセーブ削除＆戦績保存
  useEffect(() => {
    if (!gameState) return;

    if (gameState.phase === 'match_result' && gameState.finalStandings) {
      if (completedMatchIdRef.current !== gameState.matchId) {
        completedMatchIdRef.current = gameState.matchId;
        const humanStanding = gameState.finalStandings.find((s) => s.isHuman);
        const record: MatchRecord = {
          matchId: gameState.matchId,
          mode: gameState.mode,
          difficulty: gameState.difficulty,
          playedAt: new Date().toISOString(),
          humanRank: humanStanding?.rank ?? 4,
          humanScore: humanStanding?.score ?? 25000,
          roundsPlayed: gameState.roundIndex + 1,
          standings: gameState.finalStandings.map((s) => ({
            rank: s.rank,
            name: s.name,
            isHuman: s.isHuman,
            styleLabel: s.styleLabel,
            score: s.score,
          })),
        };
        void onCompleteMatch(record);
      }
      return;
    }

    const persistKey = `${gameState.matchId}:${gameState.roundIndex}:${gameState.honba}:${gameState.turnCount}:${gameState.phase}:${gameState.currentTurnSeat}:${gameState.players[0].hand.length}`;
    if (lastSavedKeyRef.current !== persistKey) {
      lastSavedKeyRef.current = persistKey;
      void onPersistMatch(gameState);
    }
  }, [gameState, onCompleteMatch, onPersistMatch]);

  // CPU 手番を自動で進める
  useEffect(() => {
    if (!gameState || gameState.phase !== 'cpu_turn') return;
    const delay = fastCpu ? 90 : 340;
    const timer = window.setTimeout(() => {
      setGameState((prev) => {
        if (!prev || prev.phase !== 'cpu_turn') return prev;
        return stepCpu(prev);
      });
    }, delay);
    return () => window.clearTimeout(timer);
  }, [gameState, fastCpu]);

  // 状態変更時に選択状態をリセット
  useEffect(() => {
    setSelectedTileUid(null);
    setRiichiMode(false);
  }, [gameState?.turnCount, gameState?.phase, gameState?.roundIndex]);

  const humanSeat = useMemo(
    () => (gameState ? gameState.players.findIndex((p) => p.isHuman) : 0),
    [gameState]
  );

  const humanPlayer = gameState?.players[humanSeat] ?? null;

  const tsumoResult = useMemo(() => {
    if (!gameState || gameState.phase !== 'player_turn') return null;
    return evaluateTsumoOpportunity(gameState, humanSeat);
  }, [gameState, humanSeat]);

  const validRiichiUids = useMemo(() => {
    if (!gameState || gameState.phase !== 'player_turn') return new Set<number>();
    return getValidRiichiDiscardUids(gameState, humanSeat);
  }, [gameState, humanSeat]);

  const selfKans = useMemo(() => {
    if (!gameState || gameState.phase !== 'player_turn') {
      return { ankanKinds: [], kakanTiles: [] };
    }
    return getAvailableSelfKans(gameState, humanSeat);
  }, [gameState, humanSeat]);

  const tenpaiAndFuriten = useMemo(() => {
    if (!humanPlayer) return null;
    const base13 =
      humanPlayer.hand.length % 3 === 2
        ? humanPlayer.hand.slice(0, -1)
        : humanPlayer.hand;
    return evaluateTenpaiAndFuriten(
      base13.map((t) => t.kind),
      humanPlayer.melds,
      humanPlayer.river.map((r) => r.tile.kind),
      humanPlayer.temporaryMissedRon,
      humanPlayer.riichiMissedRon
    );
  }, [humanPlayer]);

  const beginnerRecs = useMemo(() => {
    if (
      !settings.beginnerSupport ||
      !gameState ||
      gameState.phase !== 'player_turn' ||
      humanPlayer?.isRiichi
    ) {
      return [];
    }
    return buildBeginnerRecommendations(buildVisibleViewForSeat(gameState, humanSeat));
  }, [settings.beginnerSupport, gameState, humanSeat, humanPlayer?.isRiichi]);

  const toggleCpuSelection = (id: CpuPersonalityId) => {
    setSelectedCpus((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev;
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  const handleStartNewMatch = () => {
    if (selectedCpus.length !== 3) return;
    completedMatchIdRef.current = null;
    lastSavedKeyRef.current = '';
    const next = startMatch({
      mode: lobbyMode,
      playerName: settings.playerName,
      difficulty: settings.difficulty,
      cpuLineup: [selectedCpus[0], selectedCpus[1], selectedCpus[2]],
    });
    setGameState(next);
  };

  const handleTileClick = (tile: TileInstance) => {
    if (!gameState || gameState.phase !== 'player_turn' || !humanPlayer) return;
    if (humanPlayer.isRiichi) {
      const drawnUid = humanPlayer.hand[humanPlayer.hand.length - 1]?.uid;
      if (tile.uid !== drawnUid) return;
    }
    if (riichiMode && !validRiichiUids.has(tile.uid)) return;

    if (selectedTileUid === tile.uid) {
      setGameState((prev) =>
        prev && prev.phase === 'player_turn'
          ? playerDiscard(prev, tile.uid, riichiMode)
          : prev
      );
      setSelectedTileUid(null);
      setRiichiMode(false);
    } else {
      setSelectedTileUid(tile.uid);
    }
  };

  const handleConfirmDiscard = () => {
    if (selectedTileUid === null) return;
    setGameState((prev) =>
      prev && prev.phase === 'player_turn'
        ? playerDiscard(prev, selectedTileUid, riichiMode)
        : prev
    );
  };

  // ========================================================================
  // ロビー画面（中断データがない場合）
  // ========================================================================
  if (!gameState) {
    return (
      <div className="om-play-lobby">
        <div className="om-page-topbar">
          <button
            type="button"
            className="om-btn om-btn--secondary"
            onClick={onBackHome}
          >
            <ArrowLeftIcon className="om-btn-icon" />
            エントランスへ戻る
          </button>
          <div className="om-page-heading">
            <p className="om-eyebrow">SOUTH PARLOR</p>
            <h1 className="om-page-title">
              PLAY ROOM — <span className="om-nowrap">対局</span>
            </h1>
          </div>
        </div>

        <div className="om-panel om-lobby-panel">
          <div className="om-lobby-section">
            <p className="om-eyebrow">MATCH FORMAT &amp; RULES</p>
            <h2 className="om-panel-title">対局形式と卓の設え</h2>
            <p className="om-panel-text">
              25,000点持ち・喰いタンあり・赤ドラ各1枚・一発裏ドラあり・ダブロン頭ハネの日本式リーチ麻雀です。毎手番ごとに自動保存されます。
            </p>

            <div className="om-mode-grid">
              <button
                type="button"
                className={`om-mode-card ${lobbyMode === 'tonpuu' ? 'is-active' : ''}`}
                onClick={() => setLobbyMode('tonpuu')}
              >
                <span className="om-mode-en">TONPUU</span>
                <strong className="om-mode-jp">東風戦（東一局〜東四局）</strong>
                <span className="om-mode-desc">テンポよく愉しめる標準ショート対局</span>
              </button>
              <button
                type="button"
                className={`om-mode-card ${lobbyMode === 'hanchan' ? 'is-active' : ''}`}
                onClick={() => setLobbyMode('hanchan')}
              >
                <span className="om-mode-en">HANCHAN</span>
                <strong className="om-mode-jp">半荘戦（東一局〜南四局）</strong>
                <span className="om-mode-desc">深い駆け引きを味わう本格対局</span>
              </button>
            </div>
          </div>

          <div className="om-lobby-section">
            <div className="om-panel-head">
              <div>
                <p className="om-eyebrow">SALON OPPONENTS (SELECT 3)</p>
                <h2 className="om-panel-title">同卓する CPU メンバー（3名選択）</h2>
              </div>
              <span className="om-pill">
                現在選択中: {selectedCpus.length} / 3 名
              </span>
            </div>

            <div className="om-cpu-grid">
              {CPU_CHARACTERS.map((char) => {
                const active = selectedCpus.includes(char.id);
                return (
                  <button
                    key={char.id}
                    type="button"
                    className={`om-cpu-card ${active ? 'is-selected' : ''}`}
                    aria-pressed={active}
                    onClick={() => toggleCpuSelection(char.id)}
                  >
                    <div className="om-cpu-card-top">
                      <span className="om-cpu-style">{char.styleLabel}</span>
                      <span className={`om-cpu-check ${active ? 'is-active' : ''}`}>
                        {active ? '同卓' : '待機'}
                      </span>
                    </div>
                    <strong className="om-cpu-codename">{char.codeName}</strong>
                    <span className="om-cpu-titlejp">{char.titleJp}</span>
                    <p className="om-cpu-desc">{char.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="om-lobby-footer">
            <div className="om-member-pills">
              <span className="om-pill">会員: {settings.playerName}</span>
              <span className="om-pill">
                CPU難易度: {DIFFICULTY_LABELS[settings.difficulty]}
              </span>
              <span
                className={`om-pill ${settings.beginnerSupport ? 'om-pill--active' : ''}`}
              >
                初心者サポート: {settings.beginnerSupport ? 'ON' : 'OFF'}
              </span>
              <button
                type="button"
                className="om-btn om-btn--ghost om-btn--sm"
                onClick={onOpenSettings}
              >
                設定を変更
              </button>
            </div>

            <button
              type="button"
              className="om-btn om-btn--primary"
              disabled={selectedCpus.length !== 3}
              onClick={handleStartNewMatch}
            >
              対局を開始する
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ========================================================================
  // 対局テーブル画面
  // ========================================================================
  const bottomPlayer = gameState.players[humanSeat];
  const rightPlayer = gameState.players[(humanSeat + 1) % 4];
  const topPlayer = gameState.players[(humanSeat + 2) % 4];
  const leftPlayer = gameState.players[(humanSeat + 3) % 4];

  const doraIndicators = getVisibleDoraIndicators(gameState.wall);
  const roundTitle = formatRoundLabel(gameState.roundIndex, gameState.honba);
  const isPlayerTurn = gameState.phase === 'player_turn';

  // 手牌表示：ツモ番 (14枚相当) は最後の1枚を少し離して表示
  const hasDrawnGap =
    isPlayerTurn && bottomPlayer.hand.length % 3 === 2;
  const mainHand = hasDrawnGap
    ? bottomPlayer.hand.slice(0, -1)
    : bottomPlayer.hand;
  const drawnTile = hasDrawnGap
    ? bottomPlayer.hand[bottomPlayer.hand.length - 1]
    : null;

  return (
    <div className="om-play-table-wrap">
      <div className="om-table-toolbar">
        <button
          type="button"
          className="om-btn om-btn--secondary om-btn--sm"
          onClick={onBackHome}
        >
          <ArrowLeftIcon className="om-btn-icon" />
          中断してエントランスへ（自動保存済み）
        </button>

        <div className="om-table-toolbar-right">
          <span className="om-pill">
            {gameState.mode === 'tonpuu' ? '東風戦' : '半荘戦'} · 難易度{' '}
            {DIFFICULTY_LABELS[gameState.difficulty]}
          </span>
          <button
            type="button"
            className={`om-chip-btn ${fastCpu ? 'is-active' : ''}`}
            onClick={() => setFastCpu((v) => !v)}
          >
            CPU速度: {fastCpu ? '早送り' : '標準'}
          </button>
          <button
            type="button"
            className="om-btn om-btn--outline om-btn--sm"
            onClick={onOpenSettings}
          >
            設定
          </button>
        </div>
      </div>

      {/* 麻雀卓ボード（深緑フェルト + 金彩フレーム） */}
      <section className="om-table-board" aria-label="麻雀対局卓">
        {/* 対面 (TOP) */}
        <div className="om-seat-top">
          <div className="om-seat-banner">
            <span className="om-wind-tag">
              {seatWindLabel(topPlayer.seatIndex, gameState.dealerSeat)}
            </span>
            <span className="om-seat-name">
              {topPlayer.name}
              <small>（{topPlayer.styleLabel}）</small>
            </span>
            <strong className="om-seat-score">
              {topPlayer.score.toLocaleString()}
            </strong>
            {topPlayer.isRiichi && <span className="om-riichi-tag">立直</span>}
          </div>
          <div className="om-opponent-tiles">
            {topPlayer.hand.map((t) => (
              <Tile key={t.uid} face="back" size="small" />
            ))}
            {topPlayer.melds.map((m, i) => (
              <span key={i} className="om-meld-group">
                {m.kinds.map((k, ki) => (
                  <Tile
                    key={ki}
                    tile={getTileById(kindToTileDataId(k))}
                    face={m.isConcealed && (ki === 0 || ki === 3) ? 'back' : 'front'}
                    size="small"
                  />
                ))}
              </span>
            ))}
          </div>
          <div className="om-river-row">
            {topPlayer.river
              .filter((r) => !r.wasCalled)
              .map((r) =>
                renderTileFromInstance(r.tile, 'river', {
                  riichi: r.isRiichiDeclare,
                  tileAssist: settings.tileAssist,
                })
              )}
          </div>
        </div>

        {/* 中段：上家 (LEFT) + 中央場情報 + 下家 (RIGHT) */}
        <div className="om-table-middle">
          {/* 上家 */}
          <div className="om-seat-side">
            <div className="om-seat-banner">
              <span className="om-wind-tag">
                {seatWindLabel(leftPlayer.seatIndex, gameState.dealerSeat)}
              </span>
              <span className="om-seat-name">
                {leftPlayer.name}
                <small>（{leftPlayer.styleLabel}）</small>
              </span>
              <strong className="om-seat-score">
                {leftPlayer.score.toLocaleString()}
              </strong>
              {leftPlayer.isRiichi && <span className="om-riichi-tag">立直</span>}
            </div>
            <div className="om-opponent-tiles om-opponent-tiles--compact">
              <span className="om-back-count">手牌 {leftPlayer.hand.length}枚</span>
              {leftPlayer.melds.map((m, i) => (
                <span key={i} className="om-meld-group">
                  {m.kinds.map((k, ki) => (
                    <Tile
                      key={ki}
                      tile={getTileById(kindToTileDataId(k))}
                      face={m.isConcealed && (ki === 0 || ki === 3) ? 'back' : 'front'}
                      size="small"
                    />
                  ))}
                </span>
              ))}
            </div>
            <div className="om-river-row">
              {leftPlayer.river
                .filter((r) => !r.wasCalled)
                .map((r) =>
                  renderTileFromInstance(r.tile, 'river', {
                    riichi: r.isRiichiDeclare,
                    tileAssist: settings.tileAssist,
                  })
                )}
            </div>
          </div>

          {/* 中央プラケット（局・本場・供託・残り山・ドラ） */}
          <div className="om-center-plinth">
            <div className="om-plinth-round">{roundTitle}</div>
            <div className="om-plinth-counters">
              <span>供託 {gameState.riichiSticks}本</span>
              <span>残り山 {gameState.wall.liveWall.length}枚</span>
            </div>
            <div className="om-plinth-dora">
              <span className="om-dora-label">ドラ表示</span>
              <div className="om-dora-tiles">
                {doraIndicators.map((d) =>
                  renderTileFromInstance(d, 'small', {
                    tileAssist: settings.tileAssist,
                  })
                )}
              </div>
            </div>
            <div className="om-plinth-turn">
              手番:{' '}
              <strong>
                {gameState.players[gameState.currentTurnSeat]?.name}
              </strong>
            </div>
            {gameState.actionLog.length > 0 && (
              <div className="om-plinth-log">
                {gameState.actionLog[gameState.actionLog.length - 1]}
              </div>
            )}
          </div>

          {/* 下家 */}
          <div className="om-seat-side">
            <div className="om-seat-banner">
              <span className="om-wind-tag">
                {seatWindLabel(rightPlayer.seatIndex, gameState.dealerSeat)}
              </span>
              <span className="om-seat-name">
                {rightPlayer.name}
                <small>（{rightPlayer.styleLabel}）</small>
              </span>
              <strong className="om-seat-score">
                {rightPlayer.score.toLocaleString()}
              </strong>
              {rightPlayer.isRiichi && <span className="om-riichi-tag">立直</span>}
            </div>
            <div className="om-opponent-tiles om-opponent-tiles--compact">
              <span className="om-back-count">手牌 {rightPlayer.hand.length}枚</span>
              {rightPlayer.melds.map((m, i) => (
                <span key={i} className="om-meld-group">
                  {m.kinds.map((k, ki) => (
                    <Tile
                      key={ki}
                      tile={getTileById(kindToTileDataId(k))}
                      face={m.isConcealed && (ki === 0 || ki === 3) ? 'back' : 'front'}
                      size="small"
                    />
                  ))}
                </span>
              ))}
            </div>
            <div className="om-river-row">
              {rightPlayer.river
                .filter((r) => !r.wasCalled)
                .map((r) =>
                  renderTileFromInstance(r.tile, 'river', {
                    riichi: r.isRiichiDeclare,
                    tileAssist: settings.tileAssist,
                  })
                )}
            </div>
          </div>
        </div>

        {/* 自分の河 */}
        <div className="om-seat-bottom-river">
          <span className="om-river-label">あなたの河</span>
          <div className="om-river-row">
            {bottomPlayer.river
              .filter((r) => !r.wasCalled)
              .map((r) =>
                renderTileFromInstance(r.tile, 'river', {
                  riichi: r.isRiichiDeclare,
                  tileAssist: settings.tileAssist,
                })
              )}
          </div>
        </div>

        {/* 自分の手牌・副露・操作パネル */}
        <div className="om-player-dock">
          <div className="om-player-status-bar">
            <div className="om-seat-banner om-seat-banner--human">
              <span className="om-wind-tag">
                {seatWindLabel(bottomPlayer.seatIndex, gameState.dealerSeat)}
              </span>
              <span className="om-seat-name">{bottomPlayer.name}</span>
              <strong className="om-seat-score">
                {bottomPlayer.score.toLocaleString()} 点
              </strong>
              {bottomPlayer.isRiichi && <span className="om-riichi-tag">立直中</span>}
            </div>

            {tenpaiAndFuriten && (
              <div className="om-hand-status-pills">
                <span className="om-pill">
                  {tenpaiAndFuriten.isTenpai
                    ? `聴牌（待ち: ${tenpaiAndFuriten.waits
                        .map((w) => tileName(w))
                        .join('・')}）`
                    : `${tenpaiAndFuriten.shantenCount}向聴`}
                </span>
                {tenpaiAndFuriten.isFuriten && (
                  <span className="om-badge om-badge--muted">
                    フリテン（ロンのみ不可）
                  </span>
                )}
              </div>
            )}
          </div>

          {/* 自分の手牌 */}
          <div className="om-player-hand-row">
            <div className="om-hand-tiles" role="group" aria-label="自分の手牌">
              {mainHand.map((tile) => {
                const lockedByRiichi =
                  bottomPlayer.isRiichi ||
                  (riichiMode && !validRiichiUids.has(tile.uid));
                return renderTileFromInstance(tile, 'hand', {
                  selected: selectedTileUid === tile.uid,
                  dimmed: lockedByRiichi,
                  tileAssist: settings.tileAssist,
                  onClick: isPlayerTurn ? () => handleTileClick(tile) : undefined,
                });
              })}
              {drawnTile && (
                <span className="om-tsumo-gap">
                  {renderTileFromInstance(drawnTile, 'hand', {
                    selected: selectedTileUid === drawnTile.uid,
                    dimmed: riichiMode && !validRiichiUids.has(drawnTile.uid),
                    tileAssist: settings.tileAssist,
                    onClick: isPlayerTurn
                      ? () => handleTileClick(drawnTile)
                      : undefined,
                  })}
                </span>
              )}
            </div>

            {bottomPlayer.melds.length > 0 && (
              <div className="om-player-melds" aria-label="自分の副露">
                {bottomPlayer.melds.map((m, i) => (
                  <span key={i} className="om-meld-group">
                    {m.kinds.map((k, ki) => (
                      <Tile
                        key={ki}
                        tile={getTileById(kindToTileDataId(k))}
                        face={m.isConcealed && (ki === 0 || ki === 3) ? 'back' : 'front'}
                        size="river"
                      />
                    ))}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* アクションバー（自分の手番） */}
          {isPlayerTurn && (
            <div className="om-action-bar">
              {tsumoResult && (
                <button
                  type="button"
                  className="om-btn om-btn--win"
                  onClick={() =>
                    setGameState((prev) =>
                      prev && prev.phase === 'player_turn' ? playerTsumo(prev) : prev
                    )
                  }
                >
                  ツモ和了（{tsumoResult.scoreDisplay}）
                </button>
              )}

              {validRiichiUids.size > 0 && (
                <button
                  type="button"
                  className={`om-btn ${riichiMode ? 'om-btn--rose' : 'om-btn--secondary'}`}
                  onClick={() => {
                    setRiichiMode((v) => !v);
                    setSelectedTileUid(null);
                  }}
                >
                  {riichiMode ? 'リーチ宣言中（切る牌を選択）' : 'リーチ宣言'}
                </button>
              )}

              {selfKans.ankanKinds.map((kind) => (
                <button
                  key={`ankan-${kind}`}
                  type="button"
                  className="om-btn om-btn--secondary"
                  onClick={() =>
                    setGameState((prev) =>
                      prev && prev.phase === 'player_turn'
                        ? playerAnkan(prev, kind)
                        : prev
                    )
                  }
                >
                  暗槓（{tileName(kind)}）
                </button>
              ))}

              {selfKans.kakanTiles.map((kt) => (
                <button
                  key={`kakan-${kt.uid}`}
                  type="button"
                  className="om-btn om-btn--secondary"
                  onClick={() =>
                    setGameState((prev) =>
                      prev && prev.phase === 'player_turn'
                        ? playerKakan(prev, kt.uid)
                        : prev
                    )
                  }
                >
                  加槓（{tileName(kt.kind)}）
                </button>
              ))}

              {selectedTileUid !== null && (
                <button
                  type="button"
                  className="om-btn om-btn--primary"
                  onClick={handleConfirmDiscard}
                >
                  {riichiMode ? 'この牌でリーチ打牌' : '選択中の牌を切る'}
                </button>
              )}

              <span className="om-action-hint">
                {bottomPlayer.isRiichi
                  ? 'リーチ中：ツモ牌をクリックしてツモ切りしてください'
                  : '牌をクリックして選択、もう一度クリック（またはボタン）で打牌します'}
              </span>
            </div>
          )}

          {/* 鳴き／ロン確認バー */}
          {gameState.phase === 'claim_prompt' && gameState.pendingClaim && (
            <div className="om-claim-bar" role="region" aria-label="鳴き・ロンの確認">
              <div className="om-claim-tile-preview">
                <span>
                  {gameState.players[gameState.pendingClaim.discarderSeat].name} の打牌:
                </span>
                {renderTileFromInstance(gameState.pendingClaim.discardedTile, 'river', {
                  tileAssist: settings.tileAssist,
                })}
              </div>
              <div className="om-claim-buttons">
                {gameState.pendingClaim.humanOptions.map((opt, idx) => {
                  if (opt.type === 'ron') {
                    return (
                      <button
                        key={`ron-${idx}`}
                        type="button"
                        className="om-btn om-btn--win"
                        onClick={() =>
                          setGameState((prev) =>
                            prev ? playerRespondToClaim(prev, 'ron') : prev
                          )
                        }
                      >
                        ロン和了
                      </button>
                    );
                  }
                  if (opt.type === 'pon') {
                    return (
                      <button
                        key={`pon-${idx}`}
                        type="button"
                        className="om-btn om-btn--primary"
                        onClick={() =>
                          setGameState((prev) =>
                            prev ? playerRespondToClaim(prev, 'pon') : prev
                          )
                        }
                      >
                        ポン
                      </button>
                    );
                  }
                  if (opt.type === 'kan') {
                    return (
                      <button
                        key={`kan-${idx}`}
                        type="button"
                        className="om-btn om-btn--primary"
                        onClick={() =>
                          setGameState((prev) =>
                            prev ? playerRespondToClaim(prev, 'kan') : prev
                          )
                        }
                      >
                        大明槓
                      </button>
                    );
                  }
                  if (opt.type === 'chii' && opt.chiiKinds) {
                    const pairLabel = opt.chiiKinds
                      .map((k) => tileName(k))
                      .join('・');
                    return (
                      <button
                        key={`chii-${idx}`}
                        type="button"
                        className="om-btn om-btn--secondary"
                        onClick={() =>
                          setGameState((prev) =>
                            prev
                              ? playerRespondToClaim(prev, 'chii', opt.chiiKinds)
                              : prev
                          )
                        }
                      >
                        チー（{pairLabel}）
                      </button>
                    );
                  }
                  return null;
                })}

                <button
                  type="button"
                  className="om-btn om-btn--ghost"
                  onClick={() =>
                    setGameState((prev) =>
                      prev ? playerRespondToClaim(prev, 'pass') : prev
                    )
                  }
                >
                  スルー
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 初心者サポートパネル（設定で ON のときのみ表示） */}
      {settings.beginnerSupport && isPlayerTurn && beginnerRecs.length > 0 && (
        <section className="om-panel om-advisor-panel" aria-label="初心者サポートガイド">
          <div className="om-panel-head">
            <div>
              <p className="om-eyebrow">BEGINNER SUPPORT</p>
              <h2 className="om-panel-title">おすすめ打牌候補と理由</h2>
            </div>
            <span className="om-pill om-pill--active">会員設定連動: ON</span>
          </div>
          <div className="om-advisor-list">
            {beginnerRecs.map((rec, idx) => (
              <button
                key={rec.tileUid}
                type="button"
                className={`om-advisor-item ${selectedTileUid === rec.tileUid ? 'is-selected' : ''}`}
                onClick={() => setSelectedTileUid(rec.tileUid)}
              >
                <span className="om-advisor-rank">候補 {idx + 1}</span>
                <strong className="om-advisor-tile">{rec.tileLabel}</strong>
                <span className="om-advisor-reason">{rec.reason}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 局結果オーバーレイ */}
      {gameState.phase === 'round_result' && gameState.lastRoundSummary && (
        <div className="om-modal-backdrop" role="dialog" aria-modal="true" aria-label="局の結果">
          <div className="om-modal-card om-result-modal">
            <p className="om-eyebrow">{roundTitle} RESULT</p>
            {gameState.lastRoundSummary.type === 'exhaustive_draw' ? (
              <>
                <h2 className="om-modal-title">荒牌流局</h2>
                <p className="om-panel-text">
                  聴牌者:{' '}
                  {gameState.lastRoundSummary.tenpaiSeats.length > 0
                    ? gameState.lastRoundSummary.tenpaiSeats
                        .map((s) => gameState.players[s].name)
                        .join('・')
                    : '全員ノーテン'}
                </p>
              </>
            ) : (
              <>
                <h2 className="om-modal-title">
                  {gameState.players[gameState.lastRoundSummary.winnerSeat].name} の
                  {gameState.lastRoundSummary.type === 'tsumo' ? 'ツモ和了' : 'ロン和了'}
                </h2>
                <div className="om-result-tiles">
                  {gameState.lastRoundSummary.winningHand.map((t) =>
                    renderTileFromInstance(t, 'river')
                  )}
                  {gameState.lastRoundSummary.winningMelds.map((m, mi) => (
                    <span key={mi} className="om-meld-group">
                      {m.kinds.map((k, ki) => (
                        <Tile
                          key={ki}
                          tile={getTileById(kindToTileDataId(k))}
                          size="river"
                        />
                      ))}
                    </span>
                  ))}
                </div>

                {gameState.lastRoundSummary.uraDoraIndicators.length > 0 && (
                  <div className="om-ura-row">
                    <span>裏ドラ表示:</span>
                    {gameState.lastRoundSummary.uraDoraIndicators.map((u) =>
                      renderTileFromInstance(u, 'small')
                    )}
                  </div>
                )}

                <div className="om-yaku-list">
                  {gameState.lastRoundSummary.scoreResult.yakus.map((y, idx) => (
                    <span key={`${y.id}-${idx}`} className="om-yaku-chip">
                      {y.name} <strong>{y.isYakuman ? '役満' : `${y.han}翻`}</strong>
                    </span>
                  ))}
                </div>
                <p className="om-result-score-big">
                  {gameState.lastRoundSummary.scoreResult.han}翻{' '}
                  {gameState.lastRoundSummary.scoreResult.fu}符{' '}
                  {gameState.lastRoundSummary.scoreResult.tierLabel && (
                    <span className="om-badge om-badge--muted">
                      {gameState.lastRoundSummary.scoreResult.tierLabel}
                    </span>
                  )}{' '}
                  <strong>
                    {gameState.lastRoundSummary.scoreResult.scoreDisplay}
                  </strong>
                </p>
              </>
            )}

            <div className="om-score-delta-list">
              {gameState.players.map((pl, idx) => {
                const delta = gameState.lastRoundSummary!.scoreChanges[idx];
                return (
                  <div key={pl.seatIndex} className="om-score-delta-row">
                    <span>{pl.name}</span>
                    <span>
                      {delta > 0 ? `+${delta}` : delta === 0 ? '±0' : `${delta}`} →{' '}
                      <strong>{pl.score.toLocaleString()}点</strong>
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="om-modal-actions">
              <button
                type="button"
                className="om-btn om-btn--primary"
                onClick={() =>
                  setGameState((prev) => (prev ? proceedToNextRound(prev) : prev))
                }
              >
                次へ進む
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 終局オーバーレイ */}
      {gameState.phase === 'match_result' && gameState.finalStandings && (
        <div className="om-modal-backdrop" role="dialog" aria-modal="true" aria-label="終局結果">
          <div className="om-modal-card om-result-modal">
            <p className="om-eyebrow">MATCH COMPLETE</p>
            <h2 className="om-modal-title">
              終局 — {gameState.mode === 'tonpuu' ? '東風戦' : '半荘戦'} 結果
            </h2>
            <p className="om-save-notice">
              対局結果を戦績台帳（RECORDS）へ保存し、中断セーブをクリアしました。
            </p>
            <div className="om-score-delta-list">
              {gameState.finalStandings.map((st) => (
                <div
                  key={st.seatIndex}
                  className={`om-score-delta-row ${st.isHuman ? 'is-human' : ''}`}
                >
                  <span>
                    <strong>{st.rank}位</strong> {st.name}（{st.styleLabel}）
                  </span>
                  <strong>{st.score.toLocaleString()} 点</strong>
                </div>
              ))}
            </div>
            <div className="om-modal-actions">
              <button
                type="button"
                className="om-btn om-btn--secondary"
                onClick={onBackHome}
              >
                エントランスへ戻る
              </button>
              <button
                type="button"
                className="om-btn om-btn--secondary"
                onClick={onOpenRecords}
              >
                戦績（RECORDS）を見る
              </button>
              <button
                type="button"
                className="om-btn om-btn--primary"
                onClick={async () => {
                  await onDiscardSavedSlot();
                  setGameState(null);
                }}
              >
                ロビーへ戻る
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
