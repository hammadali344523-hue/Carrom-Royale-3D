import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Crown,
  Pause,
  Play,
  RotateCcw,
  Target,
} from 'lucide-react';
import { getDefaultAimAngle } from '../game/constants';
import { computeAIShot } from '../game/ai';
import {
  findNearestValidStrikerOffset,
  isStrikerPositionValid,
  stepPhysics,
} from '../game/physics';
import {
  calculateMatchRewards,
  countRemainingCoins,
  createInitialBoardRules,
  executeShot,
  getTeamForSeat,
  positionStriker,
  resolveTurnAfterStop,
} from '../game/rules';
import { getBaselinePose } from '../game/constants';
import type { TranslationStrings } from '../data/i18n';
import { multiplayerClient, type MultiplayerEvent } from '../services/multiplayerClient';
import type { CarromScene } from '../three/CarromScene';
import type {
  BoardRulesState,
  MatchConfig,
  MatchResultSummary,
  PieceState,
  PlayerProfileState,
  PocketEvent,
  SeatIndex,
} from '../types/carrom';
import { soundEngine } from '../utils/audio';
import { AdModal, type AdCompletionOutcome } from './AdModal';
import { ConfirmDialog } from './ConfirmDialog';

interface GameScreenProps {
  t: TranslationStrings;
  profile: PlayerProfileState;
  matchConfig: MatchConfig;
  sceneRef: React.MutableRefObject<CarromScene | null>;
  onToggleCameraPreset: () => void;
  onMatchFinish: (summary: MatchResultSummary) => void;
  onQuitToMenu: () => void;
}

export const GameScreen: React.FC<GameScreenProps> = ({
  t,
  profile,
  matchConfig,
  sceneRef,
  onToggleCameraPreset,
  onMatchFinish,
  onQuitToMenu,
}) => {
  const initialRef = useRef<{ rules: BoardRulesState; pieces: PieceState[] } | null>(null);
  if (!initialRef.current) {
    initialRef.current = createInitialBoardRules(matchConfig, 1);
  }

  const rulesRef = useRef<BoardRulesState>(initialRef.current.rules);
  const piecesRef = useRef<PieceState[]>(initialRef.current.pieces);
  const pocketedThisTurnRef = useRef<PocketEvent[]>([]);
  const pausedRef = useRef(false);
  const aiTimerRef = useRef<number | null>(null);

  const [hudState, setHudState] = useState<{
    rules: BoardRulesState;
    whiteLeft: number;
    blackLeft: number;
    queenOnBoard: boolean;
    strikerValid: boolean;
  }>(() => {
    const counts = countRemainingCoins(piecesRef.current);
    const pose = getBaselinePose(rulesRef.current.activeSeat, rulesRef.current.strikerOffset);
    return {
      rules: structuredClone(rulesRef.current),
      whiteLeft: counts.white,
      blackLeft: counts.black,
      queenOnBoard: counts.queenOnBoard,
      strikerValid: isStrikerPositionValid(piecesRef.current, pose.x, pose.z),
    };
  });

  const [strikerOffset, setStrikerOffset] = useState(0);
  const [aimAngle, setAimAngle] = useState(() => getDefaultAimAngle(0));
  const [shotPower, setShotPower] = useState(0.62);
  const [isPaused, setIsPaused] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'restart' | 'quit' | null>(null);
  const [pendingPostAdAction, setPendingPostAdAction] = useState<'restart' | 'quit' | null>(null);
  const [netError, setNetError] = useState<string | null>(null);

  const aimRef = useRef({ offset: 0, angle: getDefaultAimAngle(0), power: 0.62 });

  const isLocalTurn = useCallback(
    (rules: BoardRulesState): boolean => {
      if (rules.turnPhase !== 'placing' && rules.turnPhase !== 'aiming') return false;
      if (matchConfig.mode === 'local' || matchConfig.mode === 'practice' || matchConfig.mode === 'tutorial') {
        return true;
      }
      if (matchConfig.mode === 'ai') {
        return rules.activeSeat === 0;
      }
      if (matchConfig.mode === 'online') {
        const seatInfo = matchConfig.seats?.find((s) => s.seat === rules.activeSeat);
        if (!seatInfo) return false;
        if (seatInfo.isAI) {
          return matchConfig.localSeat === 0; // host executes AI turn
        }
        return rules.activeSeat === matchConfig.localSeat;
      }
      return false;
    },
    [matchConfig],
  );

  const syncHudFromRefs = useCallback(() => {
    const rules = rulesRef.current;
    const pieces = piecesRef.current;
    const counts = countRemainingCoins(pieces);
    const pose = getBaselinePose(rules.activeSeat, aimRef.current.offset);
    const valid = isStrikerPositionValid(pieces, pose.x, pose.z);

    setHudState({
      rules: structuredClone(rules),
      whiteLeft: counts.white,
      blackLeft: counts.black,
      queenOnBoard: counts.queenOnBoard,
      strikerValid: valid,
    });

    const scene = sceneRef.current;
    if (scene) {
      scene.syncPieces(pieces);
      const camSeat: SeatIndex =
        matchConfig.mode === 'local'
          ? rules.activeSeat
          : matchConfig.mode === 'online'
            ? (matchConfig.localSeat ?? 0)
            : 0;
      scene.setCameraPreset(profile.settings.cameraPreset, camSeat);
      const canAim = isLocalTurn(rules) && !pausedRef.current;
      scene.setInteractive(canAim);
      scene.setAimVisual({
        visible: rules.turnPhase === 'placing' || rules.turnPhase === 'aiming',
        strikerOffset: aimRef.current.offset,
        angle: aimRef.current.angle,
        power: aimRef.current.power,
        pieces,
      });
    }
  }, [isLocalTurn, matchConfig, profile.settings.cameraPreset, sceneRef]);

  const playerPocketedTotalRef = useRef(0);

  const finishMatch = useCallback(
    (rules: BoardRulesState) => {
      document.body.dataset.state = 'gameover';
      const playerTeam = matchConfig.mode === 'online' ? getTeamForSeat(matchConfig.localSeat ?? 0) : 0;
      const playerWon = rules.winnerTeam === playerTeam;
      const queenCapturedByPlayer =
        (playerTeam === 0 && rules.queenState === 'covered_team_0') ||
        (playerTeam === 1 && rules.queenState === 'covered_team_1');

      if (playerWon) {
        soundEngine.playVictory();
      }

      const rewards = calculateMatchRewards({
        mode: matchConfig.mode,
        difficulty: matchConfig.difficulty,
        playerWon,
        playerScore: rules.scores[playerTeam],
        queenCapturedByPlayer,
      });

      const finalCoinsPocketed =
        playerPocketedTotalRef.current + rules.pocketedCounts[playerTeam];

      onMatchFinish({
        mode: matchConfig.mode,
        format: matchConfig.format,
        difficulty: matchConfig.difficulty,
        winnerTeam: rules.winnerTeam,
        playerWon,
        scores: [...rules.scores] as [number, number],
        boardsWon: [...rules.boardsWon] as [number, number],
        queenCapturedByPlayer,
        playerCoinsPocketed: finalCoinsPocketed,
        baseCoinsEarned: rewards.totalBaseCoins,
        bonusCoinsEarned: 0,
        totalCoinsAwarded: rewards.totalBaseCoins,
        adDoubled: false,
        adAttempted: false,
        adStatusMessage: null,
        matchConfig,
      });
    },
    [matchConfig, onMatchFinish],
  );

  const fireShot = useCallback(
    (offset: number, angle: number, power: number, fromRemote = false) => {
      const rules = rulesRef.current;
      const pieces = piecesRef.current;
      if (rules.turnPhase !== 'placing' && rules.turnPhase !== 'aiming') return;

      const pose = getBaselinePose(rules.activeSeat, offset);
      if (!isStrikerPositionValid(pieces, pose.x, pose.z)) {
        const fixed = findNearestValidStrikerOffset(pieces, rules.activeSeat, offset);
        offset = fixed.offset;
      }

      if (matchConfig.mode === 'online' && !fromRemote) {
        multiplayerClient.shoot(offset, angle, power);
        return; // Wait for authoritative server broadcast so both clients fire identically
      }

      pocketedThisTurnRef.current = [];
      executeShot(rules, pieces, offset, angle, power);
      soundEngine.unlock();
      soundEngine.playStrike(power);
      sceneRef.current?.setInteractive(false);
      sceneRef.current?.setAimVisual({
        visible: false,
        strikerOffset: offset,
        angle,
        power,
        pieces,
      });
      syncHudFromRefs();
    },
    [matchConfig.mode, sceneRef, syncHudFromRefs],
  );

  const scheduleAITurnIfNeeded = useCallback(() => {
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }

    const rules = rulesRef.current;
    if (rules.turnPhase !== 'placing' && rules.turnPhase !== 'aiming') return;

    const isAI =
      (matchConfig.mode === 'ai' && rules.activeSeat !== 0) ||
      (matchConfig.mode === 'online' &&
        matchConfig.localSeat === 0 &&
        Boolean(matchConfig.seats?.find((s) => s.seat === rules.activeSeat)?.isAI));

    if (!isAI) return;

    rules.turnPhase = 'ai_thinking';
    syncHudFromRefs();

    aiTimerRef.current = window.setTimeout(() => {
      aiTimerRef.current = null;
      if (pausedRef.current) return;
      const decision = computeAIShot(rulesRef.current, piecesRef.current, matchConfig.difficulty);
      aimRef.current = {
        offset: decision.strikerOffset,
        angle: decision.angle,
        power: decision.power,
      };
      positionStriker(rulesRef.current, piecesRef.current, decision.strikerOffset);
      rulesRef.current.turnPhase = 'aiming';
      fireShot(decision.strikerOffset, decision.angle, decision.power, false);
    }, 950);
  }, [fireShot, matchConfig, syncHudFromRefs]);

  const restartMatchNow = useCallback(() => {
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
    const fresh = createInitialBoardRules(matchConfig, 1);
    rulesRef.current = fresh.rules;
    piecesRef.current = fresh.pieces;
    pocketedThisTurnRef.current = [];
    playerPocketedTotalRef.current = 0;
    const defaultAngle = getDefaultAimAngle(fresh.rules.activeSeat);
    aimRef.current = { offset: fresh.rules.strikerOffset, angle: defaultAngle, power: 0.62 };
    setStrikerOffset(fresh.rules.strikerOffset);
    setAimAngle(defaultAngle);
    setShotPower(0.62);
    pausedRef.current = false;
    setIsPaused(false);
    document.body.dataset.state = 'playing';
    syncHudFromRefs();
    scheduleAITurnIfNeeded();
  }, [matchConfig, scheduleAITurnIfNeeded, syncHudFromRefs]);

  // Physics loop wired into CarromScene
  useEffect(() => {
    document.body.dataset.state = 'playing';
    const scene = sceneRef.current;
    if (!scene) return;

    scene.setShowcaseMode(false);
    scene.setAimGuideEnabled(profile.settings.aimGuideEnabled);
    scene.setInteractive(true, {
      onStrikerDrag: (offset) => {
        const rules = rulesRef.current;
        if (!isLocalTurn(rules)) return;
        aimRef.current.offset = offset;
        setStrikerOffset(offset);
        positionStriker(rules, piecesRef.current, offset);
        if (matchConfig.mode === 'online') {
          multiplayerClient.placeStriker(offset);
        }
        syncHudFromRefs();
      },
      onAimChange: ({ offset, angle, power }) => {
        const rules = rulesRef.current;
        if (!isLocalTurn(rules)) return;
        aimRef.current = { offset, angle, power };
        setStrikerOffset(offset);
        setAimAngle(angle);
        setShotPower(power);
        scene.setAimVisual({
          visible: true,
          strikerOffset: offset,
          angle,
          power,
          pieces: piecesRef.current,
          showPowerRing: true,
        });
      },
      onStrikePullRelease: (offset, angle, power) => {
        fireShot(offset, angle, power, false);
      },
    });

    scene.setOnFrameHook((dt) => {
      if (pausedRef.current) return;
      const rules = rulesRef.current;
      const pieces = piecesRef.current;

      if (rules.turnPhase === 'shooting') {
        const res = stepPhysics(pieces, dt);
        scene.syncPieces(pieces);

        for (const col of res.collisionEvents) {
          if (col.bId === 'cushion') {
            soundEngine.playCushionHit(col.speed);
          } else {
            soundEngine.playCoinHit(col.speed);
            if (col.speed > 2.4) {
              scene.addTrauma(0.28);
              scene.spawnBurst(col.x, col.z, 0xfef3c7, 8);
            }
          }
        }

        for (const pkt of res.pocketedEvents) {
          pocketedThisTurnRef.current.push(pkt);
          soundEngine.playPocketDrop(pkt.type === 'queen');
          const pColor = pkt.type === 'queen' ? 0xd63a49 : pkt.type === 'white' ? 0xfef3c7 : 0x94a3b8;
          const pDef = pieces.find((x) => x.id === pkt.pieceId);
          if (pDef) scene.spawnBurst(pDef.x, pDef.z, pColor, 14);
        }

        if (res.allStopped) {
          const outcome = resolveTurnAfterStop(rules, pieces, pocketedThisTurnRef.current);
          if (outcome.foul) {
            soundEngine.playFoul();
          }

          if (outcome.matchEnded) {
            syncHudFromRefs();
            window.setTimeout(() => finishMatch(rules), 650);
            return;
          }

          if (outcome.boardEnded) {
            const pTeam = matchConfig.mode === 'online' ? getTeamForSeat(matchConfig.localSeat ?? 0) : 0;
            playerPocketedTotalRef.current += rules.pocketedCounts[pTeam];
            syncHudFromRefs();
            window.setTimeout(() => {
              const nextBoard = createInitialBoardRules(
                matchConfig,
                rules.boardNumber + 1,
                rules.scores,
                rules.boardsWon,
              );
              rulesRef.current = nextBoard.rules;
              piecesRef.current = nextBoard.pieces;
              const defAngle = getDefaultAimAngle(nextBoard.rules.activeSeat);
              aimRef.current = { offset: nextBoard.rules.strikerOffset, angle: defAngle, power: 0.62 };
              setStrikerOffset(nextBoard.rules.strikerOffset);
              setAimAngle(defAngle);
              syncHudFromRefs();
              scheduleAITurnIfNeeded();
            }, 1400);
            return;
          }

          // Next turn
          const nextDefaultAngle = getDefaultAimAngle(rules.activeSeat);
          aimRef.current = {
            offset: rules.strikerOffset,
            angle: nextDefaultAngle,
            power: 0.62,
          };
          setStrikerOffset(rules.strikerOffset);
          setAimAngle(nextDefaultAngle);
          setShotPower(0.62);
          syncHudFromRefs();

          if (matchConfig.mode === 'online' && matchConfig.localSeat === 0) {
            multiplayerClient.syncSnapshot({ rules, pieces });
          }

          scheduleAITurnIfNeeded();
        }
      }
    });

    syncHudFromRefs();
    scheduleAITurnIfNeeded();

    return () => {
      scene.setOnFrameHook(null);
      scene.setInteractive(false);
      scene.setAimVisual({
        visible: false,
        strikerOffset: 0,
        angle: -Math.PI / 2,
        power: 0.5,
        pieces: [],
      });
      if (aiTimerRef.current !== null) {
        window.clearTimeout(aiTimerRef.current);
      }
    };
  }, [
    finishMatch,
    fireShot,
    isLocalTurn,
    matchConfig,
    profile.settings.aimGuideEnabled,
    sceneRef,
    scheduleAITurnIfNeeded,
    syncHudFromRefs,
  ]);

  // Online multiplayer listener
  useEffect(() => {
    if (matchConfig.mode !== 'online') return;
    const unsub = multiplayerClient.subscribe((ev: MultiplayerEvent) => {
      if (ev.type === 'game:place_striker') {
        positionStriker(rulesRef.current, piecesRef.current, ev.offset);
        aimRef.current.offset = ev.offset;
        setStrikerOffset(ev.offset);
        syncHudFromRefs();
      } else if (ev.type === 'game:shoot') {
        fireShot(ev.offset, ev.angle, ev.power, true);
      } else if (ev.type === 'game:sync' && ev.snapshot) {
        const snap = ev.snapshot as { rules?: BoardRulesState; pieces?: PieceState[] };
        if (snap.rules && snap.pieces) {
          rulesRef.current = snap.rules;
          piecesRef.current = snap.pieces;
          syncHudFromRefs();
        }
      } else if (ev.type === 'disconnected') {
        setNetError(ev.reason);
      } else if (ev.type === 'connected') {
        setNetError(null);
      } else if (ev.type === 'room:peer_disconnected') {
        setNetError('A player disconnected — waiting for reconnect...');
      }
    });
    return unsub;
  }, [fireShot, matchConfig.mode, syncHudFromRefs]);

  // Keyboard controls (accessibility + desktop verification)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        setIsPaused((prev) => {
          const next = !prev;
          pausedRef.current = next;
          document.body.dataset.state = next ? 'paused' : 'playing';
          return next;
        });
        return;
      }

      if (pausedRef.current || confirmAction) return;
      const rules = rulesRef.current;
      if (!isLocalTurn(rules)) return;

      if (e.key === 'ArrowLeft') {
        const nextOff = Math.max(-1, aimRef.current.offset - 0.08);
        aimRef.current.offset = nextOff;
        setStrikerOffset(nextOff);
        positionStriker(rules, piecesRef.current, nextOff);
        syncHudFromRefs();
      } else if (e.key === 'ArrowRight') {
        const nextOff = Math.min(1, aimRef.current.offset + 0.08);
        aimRef.current.offset = nextOff;
        setStrikerOffset(nextOff);
        positionStriker(rules, piecesRef.current, nextOff);
        syncHudFromRefs();
      } else if (e.key.toLowerCase() === 'a') {
        const nextA = aimRef.current.angle - 0.07;
        aimRef.current.angle = nextA;
        setAimAngle(nextA);
        syncHudFromRefs();
      } else if (e.key.toLowerCase() === 'd') {
        const nextA = aimRef.current.angle + 0.07;
        aimRef.current.angle = nextA;
        setAimAngle(nextA);
        syncHudFromRefs();
      } else if (e.key.toLowerCase() === 'w') {
        const nextP = Math.min(1, aimRef.current.power + 0.08);
        aimRef.current.power = nextP;
        setShotPower(nextP);
        syncHudFromRefs();
      } else if (e.key.toLowerCase() === 's') {
        const nextP = Math.max(0.15, aimRef.current.power - 0.08);
        aimRef.current.power = nextP;
        setShotPower(nextP);
        syncHudFromRefs();
      } else if (e.key === ' ' || e.key === 'Enter') {
        if (document.activeElement?.tagName === 'BUTTON') return;
        e.preventDefault();
        fireShot(aimRef.current.offset, aimRef.current.angle, aimRef.current.power, false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmAction, fireShot, isLocalTurn, syncHudFromRefs]);

  const handlePauseToggle = () => {
    const next = !isPaused;
    pausedRef.current = next;
    setIsPaused(next);
    document.body.dataset.state = next ? 'paused' : 'playing';
  };

  const handleConfirmAction = () => {
    const action = confirmAction;
    setConfirmAction(null);
    if (!action) return;

    if (profile.settings.confirmExitAdEnabled) {
      setPendingPostAdAction(action);
      return;
    }

    if (action === 'restart') {
      restartMatchNow();
    } else {
      if (matchConfig.mode === 'online') multiplayerClient.leaveRoom();
      onQuitToMenu();
    }
  };

  const handlePostConfirmAdFinish = (_outcome: AdCompletionOutcome) => {
    const action = pendingPostAdAction;
    setPendingPostAdAction(null);
    if (action === 'restart') {
      restartMatchNow();
    } else if (action === 'quit') {
      if (matchConfig.mode === 'online') multiplayerClient.leaveRoom();
      onQuitToMenu();
    }
  };

  const { rules, whiteLeft, blackLeft, queenOnBoard, strikerValid } = hudState;
  const activeTeam = getTeamForSeat(rules.activeSeat);
  const canControl = isLocalTurn(rules) && !isPaused;

  const queenLabel =
    rules.queenState === 'pending_cover'
      ? 'Cover Queen!'
      : rules.queenState === 'covered_team_0'
        ? 'White Queen'
        : rules.queenState === 'covered_team_1'
          ? 'Black Queen'
          : queenOnBoard
            ? 'Queen Live'
            : 'Queen';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-4">
      {/* Top Score & Utility Strip */}
      <div className="mx-auto w-full max-w-4xl space-y-2">
        <div className="pointer-events-auto flex items-center justify-between gap-2 rounded-2xl bg-[#1B1613]/92 border border-[#F7F1E5]/15 px-3 py-2 shadow-xl">
          {/* White Team */}
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`h-3.5 w-3.5 shrink-0 rounded-full border ${
                activeTeam === 0 ? 'bg-[#F4EFE4] border-[#E5A93B] ring-2 ring-[#E5A93B]/40' : 'bg-[#F4EFE4]/70 border-white/20'
              }`}
            />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#F7F1E5]/70 truncate">{t.whiteTeam}</p>
              <p className="font-mono text-sm font-bold tabular-nums text-[#F7F1E5]">
                {rules.scores[0]} pts · {9 - whiteLeft}/9
              </p>
            </div>
          </div>

          {/* Center Queen & Board Indicator */}
          <div className="text-center px-2">
            <div className="inline-flex items-center gap-1 text-xs font-bold text-[#E5A93B]">
              <Crown className="h-3.5 w-3.5 text-[#D63A49]" />
              <span>{queenLabel}</span>
            </div>
            <p className="text-[11px] text-[#F7F1E5]/65 truncate max-w-[160px] sm:max-w-[260px]">
              {rules.lastEventMessage}
            </p>
          </div>

          {/* Black Team + Controls */}
          <div className="flex items-center gap-2">
            <div className="text-right hidden sm:block">
              <p className="text-[11px] font-semibold text-[#F7F1E5]/70">{t.blackTeam}</p>
              <p className="font-mono text-sm font-bold tabular-nums text-[#F7F1E5]">
                {rules.scores[1]} pts · {9 - blackLeft}/9
              </p>
            </div>
            <span
              className={`h-3.5 w-3.5 shrink-0 rounded-full border ${
                activeTeam === 1 ? 'bg-[#201D1C] border-[#E5A93B] ring-2 ring-[#E5A93B]/40' : 'bg-[#201D1C] border-white/30'
              }`}
            />
            <button
              type="button"
              onClick={onToggleCameraPreset}
              aria-label={t.cameraView}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-[#2A221D] text-[#F7F1E5] hover:bg-[#362C26] cursor-pointer"
            >
              <Camera className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handlePauseToggle}
              aria-label={t.pause}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-[#2A221D] text-[#F7F1E5] hover:bg-[#362C26] cursor-pointer"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </div>

        {netError && (
          <div
            role="status"
            className="pointer-events-auto rounded-xl bg-[#2B1B1D] border border-[#D63A49]/40 px-3 py-2 text-xs text-[#FDE8E8]"
          >
            {netError}
          </div>
        )}
      </div>

      {/* Bottom Ergonomic Thumb Control Dock */}
      <div className="mx-auto w-full max-w-xl">
        {canControl ? (
          <div className="pointer-events-auto rounded-3xl bg-[#1B1613]/92 border border-[#F7F1E5]/15 px-4 py-3 shadow-2xl space-y-2.5">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-[#E5A93B]">
                {matchConfig.mode === 'local'
                  ? `Player ${rules.activeSeat + 1} (${activeTeam === 0 ? 'White' : 'Black'})`
                  : t.yourTurn}
              </span>
              <span className={strikerValid ? 'text-emerald-400' : 'text-[#D63A49] font-semibold'}>
                {strikerValid ? 'Drag board or use sliders to shoot' : 'Striker blocked — slide to clear coin'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
              <div>
                <div className="flex justify-between text-[11px] text-[#F7F1E5]/70 mb-1">
                  <label htmlFor="striker-slide">{t.positionStriker}</label>
                  <span className="font-mono tabular-nums">{Math.round(strikerOffset * 100)}</span>
                </div>
                <input
                  id="striker-slide"
                  type="range"
                  min={-1}
                  max={1}
                  step={0.02}
                  value={strikerOffset}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    aimRef.current.offset = val;
                    setStrikerOffset(val);
                    positionStriker(rulesRef.current, piecesRef.current, val);
                    if (matchConfig.mode === 'online') {
                      multiplayerClient.placeStriker(val);
                    }
                    syncHudFromRefs();
                  }}
                  className="w-full accent-[#E5A93B]"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-[#F7F1E5]/70 mb-1">
                  <label htmlFor="aim-angle">Aim Angle</label>
                  <span className="font-mono tabular-nums">
                    {Math.round(((aimAngle - getDefaultAimAngle(rules.activeSeat)) * 180) / Math.PI)}°
                  </span>
                </div>
                <input
                  id="aim-angle"
                  type="range"
                  min={-1.35}
                  max={1.35}
                  step={0.02}
                  value={Math.max(-1.35, Math.min(1.35, aimAngle - getDefaultAimAngle(rules.activeSeat)))}
                  onChange={(e) => {
                    const delta = Number(e.target.value);
                    const nextAngle = getDefaultAimAngle(rules.activeSeat) + delta;
                    aimRef.current.angle = nextAngle;
                    setAimAngle(nextAngle);
                    syncHudFromRefs();
                  }}
                  className="w-full accent-[#E5A93B]"
                />
              </div>

              <div className="flex items-center gap-2.5">
                <div className="flex-1">
                  <div className="flex justify-between text-[11px] text-[#F7F1E5]/70 mb-1">
                    <label htmlFor="shot-power">{t.power}</label>
                    <span className="font-mono tabular-nums">{Math.round(shotPower * 100)}%</span>
                  </div>
                  <input
                    id="shot-power"
                    type="range"
                    min={0.15}
                    max={1}
                    step={0.02}
                    value={shotPower}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      aimRef.current.power = val;
                      setShotPower(val);
                      syncHudFromRefs();
                    }}
                    className="w-full accent-[#D63A49]"
                  />
                </div>

                <button
                  type="button"
                  disabled={!strikerValid}
                  onClick={() => fireShot(strikerOffset, aimAngle, shotPower, false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E5A93B] text-sm font-bold text-[#181411] hover:bg-[#F0B74A] disabled:opacity-40 cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Target className="h-4 w-4" />
                  <span>{t.shoot}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="pointer-events-auto mx-auto w-fit rounded-2xl bg-[#1B1613]/90 border border-[#F7F1E5]/12 px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#F7F1E5]/85">
            {rules.turnPhase === 'ai_thinking'
              ? t.aiThinking
              : rules.turnPhase === 'shooting'
                ? 'Shot in motion...'
                : t.opponentTurn}
          </div>
        )}
      </div>

      {/* Pause Modal */}
      {isPaused && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-modal-title"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#201B18] border border-[#F7F1E5]/15 p-6 shadow-2xl space-y-4">
            <h2 id="pause-modal-title" className="font-display text-2xl font-bold text-center text-[#F7F1E5]">
              Game Paused
            </h2>
            <p className="text-center text-xs text-[#F7F1E5]/65">
              Board {rules.boardNumber} · {t.whiteTeam} {rules.scores[0]} — {rules.scores[1]} {t.blackTeam}
            </p>
            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={handlePauseToggle}
                className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5A93B] text-sm font-bold text-[#181411] hover:bg-[#F0B74A] cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>{t.resume}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction('restart')}
                className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2B241F] text-sm font-semibold text-[#F7F1E5] hover:bg-[#362D27] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{t.restart}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction('quit')}
                className="min-h-[48px] w-full rounded-xl bg-[#2B1B1D] border border-[#D63A49]/40 text-sm font-semibold text-[#FDE8E8] hover:bg-[#3A2225] cursor-pointer"
              >
                {t.quit}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Restart / Quit Confirmation Dialog */}
      <ConfirmDialog
        open={confirmAction !== null}
        title={confirmAction === 'restart' ? 'Restart Match?' : 'Quit Match?'}
        message={
          confirmAction === 'restart'
            ? 'Restarting will reset the current board and match scores. Select Cancel to keep playing.'
            : 'Quitting will end your current match and return to the menu. Select Cancel to preserve match progress.'
        }
        adNote={
          profile.settings.confirmExitAdEnabled
            ? 'Note: After confirming, a sponsored ad link may open before continuing. If unavailable, you can proceed immediately.'
            : null
        }
        confirmLabel={confirmAction === 'restart' ? t.restart : t.quit}
        cancelLabel={t.cancel}
        destructive={confirmAction === 'quit'}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmAction(null)}
      />

      {/* Optional Post-Confirm Ad Modal (never interrupts gameplay unexpectedly) */}
      <AdModal
        open={pendingPostAdAction !== null}
        purpose="post_confirm"
        onFinish={handlePostConfirmAdFinish}
        onCancel={() => handlePostConfirmAdFinish({ confirmedByProvider: false, statusMessage: 'Skipped' })}
      />
    </div>
  );
};
