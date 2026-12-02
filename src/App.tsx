import { useCallback, useEffect, useRef, useState } from 'react';
import { TRANSLATIONS } from './data/i18n';
import { getBackgroundSkin, getBoardSkin, getStrikerSkin } from './data/skins';
import {
  loadLeaderboardEntries,
  saveLeaderboardEntries,
  upsertPlayerInLeaderboard,
} from './game/leaderboard';
import { claimMissionReward, recordMatchIntoMissions } from './game/missions';
import { createInitialPieces } from './game/physics';
import { multiplayerClient, type MultiplayerEvent } from './services/multiplayerClient';
import { CarromScene } from './three/CarromScene';
import type {
  DailyMissionId,
  ExpiredSkinNotice,
  LeaderboardEntry,
  MatchConfig,
  MatchFormat,
  MatchLength,
  MatchResultSummary,
  MultiplayerRoomState,
  PlayerProfileState,
  ScreenId,
  SeatIndex,
  SkinCategory,
} from './types/carrom';
import { soundEngine } from './utils/audio';
import {
  activateTemporarySkinUnlock,
  dismissExpiredSkinNotice,
  equipSkinInProfile,
  loadProfile,
  pruneExpiredTemporarySkins,
  saveProfile,
  switchOrCreateLocalProfile,
  unlockSkinInProfile,
} from './utils/storage';
import { AdModal, type AdCompletionOutcome } from './components/AdModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { FriendLobbyScreen } from './components/FriendLobbyScreen';
import { GameScreen } from './components/GameScreen';
import { HomeScreen } from './components/HomeScreen';
import { InventoryScreen } from './components/InventoryScreen';
import { LeaderboardScreen } from './components/LeaderboardScreen';
import { MissionsScreen } from './components/MissionsScreen';
import { ModeSelectScreen } from './components/ModeSelectScreen';
import { ResultsScreen } from './components/ResultsScreen';
import { RoomScreen } from './components/RoomScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { ShopScreen } from './components/ShopScreen';
import { TutorialScreen } from './components/TutorialScreen';

function getSkinDisplayName(category: SkinCategory, skinId: string): string {
  if (category === 'board') return getBoardSkin(skinId).name;
  if (category === 'striker') return getStrikerSkin(skinId).name;
  return getBackgroundSkin(skinId).name;
}

export default function App() {
  const [profile, setProfile] = useState<PlayerProfileState>(() => loadProfile());
  const [leaderboardEntries, setLeaderboardEntries] = useState<LeaderboardEntry[]>(() =>
    loadLeaderboardEntries(),
  );
  const [screen, setScreen] = useState<ScreenId>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'game';
      if (params.get('room')) return 'lobby';
    }
    return 'home';
  });

  const [initialInviteCode] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('room')?.toUpperCase() ?? '';
    }
    return '';
  });

  const [matchConfig, setMatchConfig] = useState<MatchConfig>({
    mode: 'ai',
    format: '1v1',
    difficulty: 'medium',
    matchLength: '1-board',
  });
  const [matchResult, setMatchResult] = useState<MatchResultSummary | null>(null);

  // Live 3D skin preview state (defaults to equipped skins)
  const [previewSkins, setPreviewSkins] = useState({
    boardId: profile.equippedBoard,
    strikerId: profile.equippedStriker,
    backgroundId: profile.equippedBackground,
  });

  // 24-hour expired skin prompt & re-watch ad state
  const [rewatchNotice, setRewatchNotice] = useState<ExpiredSkinNotice | null>(null);
  const [rewatchAdOpen, setRewatchAdOpen] = useState(false);

  // Online multiplayer state
  const [roomState, setRoomState] = useState<MultiplayerRoomState | null>(null);
  const [lobbyLoading, setLobbyLoading] = useState(false);
  const [lobbyError, setLobbyError] = useState<string | null>(null);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<CarromScene | null>(null);

  const t = TRANSLATIONS[profile.settings.language] ?? TRANSLATIONS.en;

  // Persist profile reliably and keep local leaderboard synchronized
  useEffect(() => {
    saveProfile(profile);
    soundEngine.configure({
      sfxVolume: profile.settings.sfxVolume,
      musicVolume: profile.settings.musicVolume,
      hapticsEnabled: profile.settings.hapticsEnabled,
    });
    setLeaderboardEntries((prev) => {
      const next = upsertPlayerInLeaderboard(prev, {
        playerName: profile.playerName,
        wins: profile.matchesWon,
        matchesPlayed: profile.matchesPlayed,
        totalEarnings: profile.totalEarnings,
        queensCovered: profile.queensCovered,
      });
      saveLeaderboardEntries(next);
      return next;
    });
  }, [profile]);

  // Periodically check for expired 24-hour temporary skin unlocks
  useEffect(() => {
    const checkExpiry = () => {
      setProfile((prev) => {
        const { nextProfile, newlyExpired } = pruneExpiredTemporarySkins(prev, Date.now());
        if (newlyExpired.length > 0) {
          return nextProfile;
        }
        return prev;
      });
    };
    const intervalId = window.setInterval(checkExpiry, 30000);
    return () => window.clearInterval(intervalId);
  }, []);

  // Show re-watch prompt when returning to Home/Shop/Inventory if a 24h skin expired
  useEffect(() => {
    if (
      (screen === 'home' || screen === 'shop' || screen === 'inventory') &&
      profile.expiredSkinNotices.length > 0 &&
      !rewatchNotice &&
      !rewatchAdOpen
    ) {
      setRewatchNotice(profile.expiredSkinNotices[0]);
    }
  }, [profile.expiredSkinNotices, rewatchAdOpen, rewatchNotice, screen]);

  // Mount Three.js 3D scene once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const scene = new CarromScene(
      mount,
      getBoardSkin(profile.equippedBoard),
      getStrikerSkin(profile.equippedStriker),
      getBackgroundSkin(profile.equippedBackground),
      { showcase: screen === 'home', quality: profile.settings.graphicsQuality },
    );
    scene.syncPieces(createInitialPieces());
    sceneRef.current = scene;

    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
    // Intentionally mounted once for WebGL lifecycle stability
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync skins, showcase mode, and graphics quality to live 3D scene
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    const usePreview = screen === 'shop' || screen === 'inventory';
    const boardId = usePreview ? previewSkins.boardId : profile.equippedBoard;
    const strikerId = usePreview ? previewSkins.strikerId : profile.equippedStriker;
    const bgId = usePreview ? previewSkins.backgroundId : profile.equippedBackground;

    scene.updateSkins(getBoardSkin(boardId), getStrikerSkin(strikerId), getBackgroundSkin(bgId));
    scene.setGraphicsQuality(profile.settings.graphicsQuality);
    scene.setAimGuideEnabled(profile.settings.aimGuideEnabled);
    scene.setShowcaseMode(screen === 'home' || screen === 'shop' || screen === 'inventory');

    if (screen !== 'game') {
      scene.syncPieces(createInitialPieces());
    }
  }, [
    profile.equippedBackground,
    profile.equippedBoard,
    profile.equippedStriker,
    profile.settings.aimGuideEnabled,
    profile.settings.graphicsQuality,
    previewSkins,
    screen,
  ]);

  // Update body state attribute & RTL direction
  useEffect(() => {
    document.documentElement.dir = profile.settings.language === 'ar' ? 'rtl' : 'ltr';
    if (screen !== 'game') {
      document.body.dataset.state = screen === 'results' ? 'gameover' : 'title';
    }
  }, [profile.settings.language, screen]);

  // Keyboard Enter/Space start on Home screen
  useEffect(() => {
    if (screen !== 'home' || rewatchNotice || rewatchAdOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        if (document.activeElement?.tagName === 'BUTTON') return;
        e.preventDefault();
        soundEngine.unlock();
        soundEngine.playClick();
        soundEngine.startMusic();
        setMatchConfig({ mode: 'ai', format: '1v1', difficulty: 'medium', matchLength: '1-board' });
        setScreen('game');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [rewatchAdOpen, rewatchNotice, screen]);

  // Subscribe to multiplayer events
  useEffect(() => {
    const unsub = multiplayerClient.subscribe((ev: MultiplayerEvent) => {
      if (ev.type === 'room:state') {
        setLobbyLoading(false);
        setLobbyError(null);
        setRoomState(ev.room);
        setScreen('room');
      } else if (ev.type === 'room:started') {
        setRoomState(ev.room);
        const mySeat = ev.room.seats.find((s) => s.clientId === multiplayerClient.clientId)?.seat ?? 0;
        setMatchConfig({
          mode: 'online',
          format: ev.room.format,
          difficulty: 'medium',
          matchLength: ev.room.matchLength,
          roomCode: ev.room.code,
          localSeat: mySeat,
          seats: ev.room.seats.map((s) => ({
            seat: s.seat,
            team: s.team,
            name: s.name,
            isAI: s.isAI,
            strikerSkinId: s.strikerSkinId,
            ready: s.ready,
          })),
        });
        setScreen('game');
      } else if (ev.type === 'error') {
        setLobbyLoading(false);
        setLobbyError(ev.message);
      }
    });
    return unsub;
  }, []);

  const startLocalMatch = useCallback((cfg: MatchConfig) => {
    soundEngine.unlock();
    soundEngine.playClick();
    soundEngine.startMusic();
    setMatchConfig(cfg);
    setScreen('game');
  }, []);

  const handleMatchFinish = useCallback((summary: MatchResultSummary) => {
    setMatchResult(summary);
    setProfile((prev) => ({
      ...prev,
      coins: prev.coins + summary.baseCoinsEarned,
      totalEarnings: prev.totalEarnings + summary.baseCoinsEarned,
      matchesPlayed: prev.matchesPlayed + 1,
      matchesWon: prev.matchesWon + (summary.playerWon ? 1 : 0),
      queensCovered: prev.queensCovered + (summary.queenCapturedByPlayer ? 1 : 0),
      tutorialCompleted: prev.tutorialCompleted || summary.mode === 'tutorial',
      dailyMissions: recordMatchIntoMissions(prev.dailyMissions, {
        won: summary.playerWon,
        coinsPocketed: summary.playerCoinsPocketed,
        queenCovered: summary.queenCapturedByPlayer,
      }),
    }));
    setScreen('results');
  }, []);

  const handleDoubleCoinsConfirmed = useCallback((bonusCoins: number, statusMessage: string) => {
    setMatchResult((prev) =>
      prev
        ? {
            ...prev,
            adDoubled: true,
            adAttempted: true,
            bonusCoinsEarned: bonusCoins,
            totalCoinsAwarded: prev.baseCoinsEarned + bonusCoins,
            adStatusMessage: statusMessage,
          }
        : prev,
    );
    setProfile((prev) => ({
      ...prev,
      coins: prev.coins + bonusCoins,
      totalEarnings: prev.totalEarnings + bonusCoins,
    }));
  }, []);

  const handleAdSkippedOrUnavailable = useCallback((statusMessage: string) => {
    setMatchResult((prev) =>
      prev
        ? {
            ...prev,
            adAttempted: true,
            adDoubled: false,
            adStatusMessage: statusMessage,
          }
        : prev,
    );
  }, []);

  const handleClaimMission = useCallback((missionId: DailyMissionId) => {
    soundEngine.playClick();
    setProfile((prev) => {
      const { nextState, rewardCoins } = claimMissionReward(prev.dailyMissions, missionId);
      if (rewardCoins <= 0) return prev;
      return {
        ...prev,
        coins: prev.coins + rewardCoins,
        totalEarnings: prev.totalEarnings + rewardCoins,
        dailyMissions: nextState,
      };
    });
  }, []);

  const handleSwitchOrAddProfile = useCallback((playerName: string) => {
    soundEngine.playClick();
    setProfile((prev) => {
      const next = switchOrCreateLocalProfile(playerName, prev.settings);
      setPreviewSkins({
        boardId: next.equippedBoard,
        strikerId: next.equippedStriker,
        backgroundId: next.equippedBackground,
      });
      return next;
    });
  }, []);

  const handleCreateOnlineRoom = async (format: MatchFormat, matchLength: MatchLength) => {
    setLobbyLoading(true);
    setLobbyError(null);
    try {
      await multiplayerClient.createRoom({
        name: profile.playerName,
        strikerSkinId: profile.equippedStriker,
        boardSkinId: profile.equippedBoard,
        format,
        matchLength,
      });
    } catch (err) {
      setLobbyLoading(false);
      setLobbyError(err instanceof Error ? err.message : 'Unable to create online room.');
    }
  };

  const handleJoinOnlineRoom = async (code: string) => {
    setLobbyLoading(true);
    setLobbyError(null);
    try {
      const checkRes = await fetch(`/api/rooms/${encodeURIComponent(code)}`);
      if (!checkRes.ok) {
        const errData = (await checkRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Room not found.');
      }
      await multiplayerClient.joinRoom({
        code,
        name: profile.playerName,
        strikerSkinId: profile.equippedStriker,
      });
    } catch (err) {
      setLobbyLoading(false);
      setLobbyError(err instanceof Error ? err.message : 'Unable to join room.');
    }
  };

  const handlePreviewSkin = (cat: SkinCategory, id: string) => {
    soundEngine.playClick();
    setPreviewSkins((prev) => ({
      ...prev,
      boardId: cat === 'board' ? id : prev.boardId,
      strikerId: cat === 'striker' ? id : prev.strikerId,
      backgroundId: cat === 'background' ? id : prev.backgroundId,
    }));
  };

  const handleUnlockOrEquipSkin = (cat: SkinCategory, id: string, price: number) => {
    soundEngine.playClick();
    setProfile((prev) => {
      const isTempActive = prev.temporaryUnlocks.some(
        (u) => u.category === cat && u.skinId === id && u.expiresAt > Date.now(),
      );
      if (isTempActive) {
        return equipSkinInProfile(prev, cat, id);
      }
      const res = unlockSkinInProfile(prev, cat, id, price);
      return res.nextProfile;
    });
    handlePreviewSkin(cat, id);
  };

  const handleUnlockSkin24h = (cat: SkinCategory, id: string) => {
    soundEngine.playClick();
    setProfile((prev) => activateTemporarySkinUnlock(prev, cat, id, Date.now()));
    handlePreviewSkin(cat, id);
  };

  const handleEquipSkin = (cat: SkinCategory, id: string) => {
    soundEngine.playClick();
    setProfile((prev) => equipSkinInProfile(prev, cat, id));
    handlePreviewSkin(cat, id);
  };

  const handleRewatchAdFinish = (outcome: AdCompletionOutcome) => {
    const notice = rewatchNotice;
    setRewatchAdOpen(false);
    setRewatchNotice(null);
    if (!notice) return;
    if (outcome.confirmedByProvider) {
      handleUnlockSkin24h(notice.category, notice.skinId);
    } else {
      setProfile((prev) => dismissExpiredSkinNotice(prev, notice.category, notice.skinId));
    }
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#131110] select-none">
      {/* Persistent 3D WebGL Canvas Mount */}
      <div ref={canvasMountRef} data-testid="carrom-3d-canvas" className="absolute inset-0 h-full w-full" />

      {screen === 'home' && (
        <HomeScreen
          profile={profile}
          t={t}
          onQuickPlayAI={() =>
            startLocalMatch({
              mode: 'ai',
              format: '1v1',
              difficulty: 'medium',
              matchLength: '1-board',
            })
          }
          onNavigate={(next) => {
            soundEngine.unlock();
            soundEngine.playClick();
            if (next === 'shop' || next === 'inventory') {
              setPreviewSkins({
                boardId: profile.equippedBoard,
                strikerId: profile.equippedStriker,
                backgroundId: profile.equippedBackground,
              });
            }
            setScreen(next);
          }}
        />
      )}

      {screen === 'modes' && (
        <ModeSelectScreen
          t={t}
          onBack={() => setScreen('home')}
          onStartMatch={startLocalMatch}
          onOpenOnlineLobby={() => setScreen('lobby')}
          onOpenTutorial={() => setScreen('tutorial')}
        />
      )}

      {screen === 'lobby' && (
        <FriendLobbyScreen
          t={t}
          initialRoomCode={initialInviteCode}
          loading={lobbyLoading}
          error={lobbyError}
          onBack={() => {
            setLobbyError(null);
            setScreen('home');
          }}
          onCreateRoom={handleCreateOnlineRoom}
          onJoinRoom={handleJoinOnlineRoom}
        />
      )}

      {screen === 'room' && roomState && (
        <RoomScreen
          t={t}
          room={roomState}
          clientId={multiplayerClient.clientId}
          connectionError={lobbyError}
          onToggleReady={(r) => multiplayerClient.setReady(r)}
          onSwitchSeat={(seat: SeatIndex) => multiplayerClient.switchSeat(seat)}
          onStartMatch={(fillAI) => multiplayerClient.startMatch(fillAI)}
          onLeave={() => {
            multiplayerClient.leaveRoom();
            setRoomState(null);
            setScreen('lobby');
          }}
        />
      )}

      {screen === 'game' && (
        <GameScreen
          t={t}
          profile={profile}
          matchConfig={matchConfig}
          sceneRef={sceneRef}
          onToggleCameraPreset={() =>
            setProfile((prev) => ({
              ...prev,
              settings: {
                ...prev.settings,
                cameraPreset: prev.settings.cameraPreset === 'angled' ? 'topdown' : 'angled',
              },
            }))
          }
          onMatchFinish={handleMatchFinish}
          onQuitToMenu={() => setScreen('home')}
        />
      )}

      {screen === 'results' && matchResult && (
        <ResultsScreen
          t={t}
          result={matchResult}
          onDoubleCoinsConfirmed={handleDoubleCoinsConfirmed}
          onAdSkippedOrUnavailable={handleAdSkippedOrUnavailable}
          onPlayAgain={() => startLocalMatch(matchResult.matchConfig)}
          onReturnHome={() => setScreen('home')}
        />
      )}

      {screen === 'shop' && (
        <ShopScreen
          t={t}
          profile={profile}
          previewSelection={previewSkins}
          onPreviewSkin={handlePreviewSkin}
          onUnlockOrEquip={handleUnlockOrEquipSkin}
          onUnlockSkin24h={handleUnlockSkin24h}
          onBack={() => setScreen('home')}
        />
      )}

      {screen === 'inventory' && (
        <InventoryScreen
          t={t}
          profile={profile}
          previewSelection={previewSkins}
          onPreviewSkin={handlePreviewSkin}
          onEquipSkin={handleEquipSkin}
          onOpenShop={() => setScreen('shop')}
          onBack={() => setScreen('home')}
        />
      )}

      {screen === 'leaderboard' && (
        <LeaderboardScreen
          t={t}
          profile={profile}
          entries={leaderboardEntries}
          onSwitchOrAddProfile={handleSwitchOrAddProfile}
          onBack={() => setScreen('home')}
        />
      )}

      {screen === 'missions' && (
        <MissionsScreen
          t={t}
          profile={profile}
          onClaimMission={handleClaimMission}
          onPlayNow={() =>
            startLocalMatch({
              mode: 'ai',
              format: '1v1',
              difficulty: 'medium',
              matchLength: '1-board',
            })
          }
          onBack={() => setScreen('home')}
        />
      )}

      {screen === 'settings' && (
        <SettingsScreen
          t={t}
          profile={profile}
          onUpdatePlayerName={(name) =>
            setProfile((prev) => ({ ...prev, playerName: name.slice(0, 20) || 'Player 1' }))
          }
          onUpdateSettings={(patch) =>
            setProfile((prev) => ({
              ...prev,
              settings: { ...prev.settings, ...patch },
            }))
          }
          onBack={() => setScreen('home')}
        />
      )}

      {screen === 'tutorial' && (
        <TutorialScreen
          t={t}
          onBack={() => setScreen('home')}
          onStartGuidedTutorial={() =>
            startLocalMatch({
              mode: 'tutorial',
              format: '1v1',
              difficulty: 'easy',
              matchLength: '1-board',
            })
          }
          onStartPractice={() =>
            startLocalMatch({
              mode: 'practice',
              format: '1v1',
              difficulty: 'easy',
              matchLength: '1-board',
            })
          }
        />
      )}

      {/* 24-Hour Temporary Skin Expiration Prompt (prompts user to watch ad again) */}
      <ConfirmDialog
        open={rewatchNotice !== null && !rewatchAdOpen}
        title="24-Hour Skin Unlock Expired"
        message={
          rewatchNotice
            ? `Your 24-hour ad unlock for "${getSkinDisplayName(rewatchNotice.category, rewatchNotice.skinId)}" has ended. Watch an ad again to re-equip it for another 24 hours, or unlock it permanently with coins in the Shop.`
            : ''
        }
        confirmLabel="Watch Ad Again (24h)"
        cancelLabel="Dismiss"
        onConfirm={() => setRewatchAdOpen(true)}
        onCancel={() => {
          const current = rewatchNotice;
          setRewatchNotice(null);
          if (current) {
            setProfile((prev) => dismissExpiredSkinNotice(prev, current.category, current.skinId));
          }
        }}
      />

      <AdModal
        open={rewatchAdOpen}
        purpose="unlock_skin_24h"
        skinName={
          rewatchNotice ? getSkinDisplayName(rewatchNotice.category, rewatchNotice.skinId) : undefined
        }
        isRewatch
        onFinish={handleRewatchAdFinish}
        onCancel={() => {
          const current = rewatchNotice;
          setRewatchAdOpen(false);
          setRewatchNotice(null);
          if (current) {
            setProfile((prev) => dismissExpiredSkinNotice(prev, current.category, current.skinId));
          }
        }}
      />
    </div>
  );
}
