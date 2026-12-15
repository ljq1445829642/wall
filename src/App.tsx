import { useCallback, useEffect, useRef, useState } from 'react';
import { AchievementToast, CodexModal } from './components/CodexModal';
import { CampfireModal, EventModal, ShopModal } from './components/AdventureModals';
import { ExpeditionMapModal } from './components/ExpeditionMapModal';
import {
  ArmoryModal,
  AugmentDraftModal,
  GameOverModal,
  HeroSelectModal,
  LeaderboardModal,
  PauseModal,
} from './components/GameModals';
import { HudOverlay } from './components/HudOverlay';
import { InkTransitionCurtain } from './components/InkTransitionCurtain';
import { RelicScrollBanner } from './components/RelicArtwork';
import { SettingsModal } from './components/SettingsModal';
import { StoryChronicleModal } from './components/StoryChronicleModal';
import { TitleOverlay } from './components/TitleOverlay';
import {
  AchievementDef,
  AchievementState,
  evaluateAchievements,
  loadAchievements,
} from './game/achievements';
import { shouldTriggerInkTransition } from './game/combatFeel';
import { INITIAL_LIVES, MAX_LIVES } from './game/constants';
import { CURSE_MAP } from './game/curses';
import { PrismBreakerEngine } from './game/engine';
import { loadRunHistory, recordRunHistory, RunHistoryEntry } from './game/history';
import {
  getBestLeaderboardScore,
  loadLeaderboard,
  saveLeaderboardScore,
} from './game/leaderboard';
import { bankRunProgress, loadMetaState, purchaseMetaUpgrade } from './game/meta';
import { RELIC_MAP } from './game/relics';
import { AUGMENT_MAP } from './game/roguelike';
import { GameSettings, loadSettings, resetSettings } from './game/settings';
import { ActiveRunSave, loadActiveRun } from './game/runSave';
import { STATUS_EFFECT_MAP } from './game/statusEffects';
import {
  loadStoryProgress,
  recordStoryMilestone,
  StoryProgressState,
} from './game/story';
import {
  AugmentId,
  CurseId,
  GameMode,
  GamePhase,
  HeroId,
  HudSnapshot,
  LeaderboardEntry,
  MetaState,
  MetaUpgradeId,
  RelicId,
  StatusEffectId,
} from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PrismBreakerEngine | null>(null);

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() => loadLeaderboard());
  const [runHistory, setRunHistory] = useState<RunHistoryEntry[]>(() => loadRunHistory());
  const [metaState, setMetaState] = useState<MetaState>(() => loadMetaState());
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [selectedHero, setSelectedHero] = useState<HeroId>('vanguard');
  const [selectedMode, setSelectedMode] = useState<GameMode>('expedition');
  const [selectedCalamity, setSelectedCalamity] = useState<number>(0);
  const [showHeroSelect, setShowHeroSelect] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showArmory, setShowArmory] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showCodex, setShowCodex] = useState(false);
  const [achievements, setAchievements] = useState<AchievementState>(() => loadAchievements());
  const [storyProgress, setStoryProgress] = useState<StoryProgressState>(() => loadStoryProgress());
  const [pendingPrologueStart, setPendingPrologueStart] = useState<{
    heroId: HeroId;
    mode: GameMode;
    calamityLevel: number;
  } | null>(null);
  const [achievementQueue, setAchievementQueue] = useState<AchievementDef[]>([]);
  const [activeAchievementToast, setActiveAchievementToast] = useState<AchievementDef | null>(null);
  const [savedRun, setSavedRun] = useState<ActiveRunSave | null>(() => loadActiveRun());
  const [muted, setMuted] = useState(() => loadSettings().muted);
  const prevRelicsRef = useRef<RelicId[]>([]);
  const prevPhaseRef = useRef<GamePhase | null>(null);
  const prevBossCountRef = useRef(0);
  const recordedRunRef = useRef(false);
  const [inkTransitionSeq, setInkTransitionSeq] = useState(0);
  const [relicScrollQueue, setRelicScrollQueue] = useState<RelicId[]>([]);
  const [activeScrollRelic, setActiveScrollRelic] = useState<RelicId | null>(null);
  const [scrollBannerTooltipHovered, setScrollBannerTooltipHovered] = useState(false);

  const initialBest = getBestLeaderboardScore(leaderboard);
  const [hud, setHud] = useState<HudSnapshot>({
    phase: 'title',
    score: 0,
    bestScore: initialBest,
    stage: 1,
    nodeTitle: '远征前线',
    nodeHazard: '',
    lives: INITIAL_LIVES,
    maxLives: MAX_LIVES,
    gold: 60,
    combo: 0,
    maxCombo: 0,
    maxBallRally: 0,
    parriesCount: 0,
    shardsEarned: 0,
    totalShards: metaState.shards,
    isBossStage: false,
    bossName: '',
    bossHp: 0,
    bossMaxHp: 0,
    laserTime: 0,
    laserCooldown: 0,
    laserCooldownMax: 0.95,
    wideTime: 0,
    shieldTime: 0,
    parryCooldown: 0,
    parryActive: false,
    blockActive: false,
    dashCooldown: 0,
    dashActive: false,
    ballStuck: true,
    stageBannerText: '',
    stageBannerTimer: 0,
    actionCalloutText: '',
    actionCalloutTimer: 0,
    outcome: 'none',
    bricksCleared: 0,
    enemiesDefeated: 0,
    bossesDefeated: 0,
    activeAugments: {},
    activeRelics: [],
    activeCurses: [],
    draftChoices: [],
    expeditionMap: null,
    activeEvent: null,
    shopItems: [],
    campfireDone: false,
    forgeBonusDamage: 0,
    gameMode: 'expedition',
    deathLineActive: false,
    lineMarginPx: -1,
    siegeWave: 1,
    tetrisClearedCount: 0,
    encounterGoalCurrent: 0,
    encounterGoalTarget: 0,
    heroId: 'vanguard',
    chargeRatio: 0,
    isCharging: false,
    isEliteEncounter: false,
    eliteLabel: '',
    eliteHp: 0,
    eliteMaxHp: 0,
    biomeIndex: 0,
    regionName: '灰烬外城',
    scoreBonusShards: 0,
    runRank: 'C',
    isTutorial: false,
    tutorialStep: 0,
    tutorialLabel: '',
    momentum: 0,
    momentumTier: 0,
    momentumLabel: '蓄势',
    feedbackFlashSeq: 0,
    comboMeterFill: 0,
    comboMeterTier: 0,
    comboMeterLabel: '蓄势',
    comboBurstSeq: 0,
    inkSplatterSeq: 0,
    inkSplatterKind: 'damage',
    inkSplatterIntensity: 0,
    statusEffects: [],
    popups: [],
    clearConditionText: '',
    clearConditionDetail: '',
    remainingBricks: 0,
    remainingEnemies: 0,
    calamityLevel: 0,
    gamepadConnected: false,
  });

  useEffect(() => {
    const mountEl = mountRef.current;
    if (!mountEl) return;

    const entries = loadLeaderboard();
    const initialMeta = loadMetaState();
    const best = getBestLeaderboardScore(entries);

    const engine = new PrismBreakerEngine(
      mountEl,
      best,
      initialMeta,
      (snapshot) => setHud(snapshot),
      (isMuted) => {
        setMuted(isMuted);
        setSettings((prev) => (prev.muted === isMuted ? prev : { ...prev, muted: isMuted }));
      },
      (runResult) => {
        setMetaState((prev) => {
          const updated = bankRunProgress(prev, {
            shardsEarned: runResult.shardsEarned,
            stageReached: runResult.stage,
            bossesDefeated: runResult.bossesDefeated,
          });
          engine.updateMetaState(updated);
          return updated;
        });
      }
    );

    engineRef.current = engine;
    engine.mount();
    setSettings(engine.getSettings());

    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get('mode');
    const heroParam = params.get('hero');
    const urlHero: HeroId =
      heroParam === 'duelist' || heroParam === 'arcanist' ? heroParam : 'vanguard';
    const urlMode: GameMode =
      modeParam === 'siege' || modeParam === 'tetris' ? modeParam : 'expedition';
    if (heroParam) {
      setSelectedHero(urlHero);
    }

    const calParam = Number(params.get('calamity') || '0');
    const urlCalamity =
      Number.isFinite(calParam) && calParam >= 0 && calParam <= 5 ? Math.floor(calParam) : 0;
    if (calParam > 0) {
      setSelectedCalamity(urlCalamity);
    }

    const seedRaw = params.get('seed');
    const urlSeed =
      seedRaw !== null && Number.isFinite(Number(seedRaw)) && Number(seedRaw) > 0
        ? Math.floor(Number(seedRaw)) >>> 0
        : undefined;

    if (params.get('autostart') === '1') {
      const stageParam = Number(params.get('stage') || '1');
      const startStage = Number.isFinite(stageParam) && stageParam >= 1 ? Math.floor(stageParam) : 1;
      engine.startNewGame(urlMode === 'expedition' ? startStage : 0, false, urlMode, urlHero, urlCalamity, urlSeed);
      const relicParam = params.get('relic');
      if (relicParam) {
        const ids = relicParam
          .split(',')
          .map((s) => s.trim())
          .filter((s): s is RelicId => s in RELIC_MAP);
        if (ids.length > 0) {
          window.setTimeout(() => {
            ids.forEach((id) => engine.grantRelic(id));
          }, 450);
        }
      }
      const statusParam = params.get('status');
      if (statusParam) {
        const statusIds = statusParam
          .split(',')
          .map((s) => s.trim())
          .filter((s): s is StatusEffectId => s in STATUS_EFFECT_MAP);
        if (statusIds.length > 0) {
          window.setTimeout(() => {
            statusIds.forEach((id) => engine.applyStatusDebuff(id));
          }, 300);
        }
      }
      const splatterParam = params.get('splatter');
      if (splatterParam === 'damage' || splatterParam === 'clear' || splatterParam === 'parry') {
        window.setTimeout(() => {
          engine.triggerInkSplatter(splatterParam, 0.9);
        }, 250);
      }
      const augmentParam = params.get('augment');
      if (augmentParam) {
        const augIds = augmentParam
          .split(',')
          .map((s) => s.trim())
          .filter((s): s is AugmentId => s in AUGMENT_MAP);
        if (augIds.length > 0) {
          window.setTimeout(() => {
            augIds.forEach((id) => engine.grantAugment(id));
          }, 150);
        }
      }
      const curseParam = params.get('curse');
      if (curseParam) {
        const curseIds = curseParam
          .split(',')
          .map((s) => s.trim())
          .filter((s): s is CurseId => s in CURSE_MAP);
        if (curseIds.length > 0) {
          window.setTimeout(() => {
            curseIds.forEach((id) => engine.applyCurse(id));
          }, 150);
        }
      }
      const powerupParam = params.get('powerup');
      if (powerupParam) {
        const kinds = powerupParam
          .split(',')
          .map((s) => s.trim())
          .filter(
            (s): s is 'multiball' | 'laser' | 'wide' | 'shield' | 'life' =>
              s === 'multiball' || s === 'laser' || s === 'wide' || s === 'shield' || s === 'life'
          );
        if (kinds.length > 0) {
          window.setTimeout(() => {
            kinds.forEach((k) => engine.grantPowerUp(k));
          }, 180);
        }
      }
      const rallyParam = params.get('rally');
      if (rallyParam) {
        const steps = rallyParam
          .split(',')
          .map((s) => Number(s.trim()))
          .filter((n) => Number.isFinite(n) && n >= 0);
        steps.forEach((n, idx) => {
          window.setTimeout(() => {
            engine.setTestRally(n, n * 2);
          }, 300 + idx * 750);
        });
      }
    } else if (params.get('draft') === '1') {
      engine.startNewGame(1, false, 'expedition', urlHero);
      window.setTimeout(() => {
        const augParam = params.get('augment');
        const preferredIds = augParam
          ? augParam
              .split(',')
              .map((s) => s.trim())
              .filter((s): s is AugmentId => s in AUGMENT_MAP)
          : undefined;
        engine.openDraftForPreview(preferredIds);
      }, 150);
    } else if (params.get('map') === '1') {
      engine.startNewGame(0, false, 'expedition', urlHero);
      const relicParam = params.get('relic');
      if (relicParam) {
        const ids = relicParam
          .split(',')
          .map((s) => s.trim())
          .filter((s): s is RelicId => s in RELIC_MAP);
        if (ids.length > 0) {
          window.setTimeout(() => {
            ids.forEach((id) => engine.grantRelic(id));
          }, 250);
        }
      }
      const augmentParam = params.get('augment');
      if (augmentParam) {
        const augIds = augmentParam
          .split(',')
          .map((s) => s.trim())
          .filter((s): s is AugmentId => s in AUGMENT_MAP);
        if (augIds.length > 0) {
          window.setTimeout(() => {
            augIds.forEach((id) => engine.grantAugment(id));
          }, 250);
        }
      }
      const curseParam = params.get('curse');
      if (curseParam) {
        const curseIds = curseParam
          .split(',')
          .map((s) => s.trim())
          .filter((s): s is CurseId => s in CURSE_MAP);
        if (curseIds.length > 0) {
          window.setTimeout(() => {
            curseIds.forEach((id) => engine.applyCurse(id));
          }, 250);
        }
      }
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleOpenHeroSelect = useCallback(() => {
    setShowLeaderboard(false);
    setShowArmory(false);
    setShowSettings(false);
    setShowHeroSelect(true);
  }, []);

  const handleConfirmHeroStart = useCallback(
    (heroId: HeroId, mode: GameMode, calamityLevel: number) => {
      setSelectedHero(heroId);
      setSelectedMode(mode);
      setSelectedCalamity(calamityLevel);
      setShowHeroSelect(false);
      if (mode === 'expedition' && !storyProgress.seenPrologue) {
        setPendingPrologueStart({ heroId, mode, calamityLevel });
        return;
      }
      engineRef.current?.startNewGame(0, true, mode, heroId, calamityLevel);
    },
    [storyProgress.seenPrologue]
  );

  const handleProceedFromPrologue = useCallback(() => {
    const target = pendingPrologueStart;
    setPendingPrologueStart(null);
    setStoryProgress((prev) => recordStoryMilestone(prev, { seenPrologue: true }));
    if (target) {
      engineRef.current?.startNewGame(0, true, target.mode, target.heroId, target.calamityLevel);
    }
  }, [pendingPrologueStart]);

  const handleContinueRun = useCallback(() => {
    const latest = loadActiveRun();
    if (!latest) return;
    setSavedRun(latest);
    setSelectedHero(latest.heroId);
    setSelectedMode(latest.gameMode);
    setSelectedCalamity(latest.calamityLevel ?? 0);
    setShowHeroSelect(false);
    setShowLeaderboard(false);
    setShowArmory(false);
    setShowSettings(false);
    engineRef.current?.restoreSavedRun(latest);
  }, []);

  const handleRestartGame = useCallback(() => {
    setShowLeaderboard(false);
    setShowArmory(false);
    setShowSettings(false);
    setShowHeroSelect(false);
    const isUrlOverride =
      new URLSearchParams(window.location.search).get('mode') === 'siege' ||
      new URLSearchParams(window.location.search).get('mode') === 'tetris';
    engineRef.current?.startNewGame(
      0,
      true,
      isUrlOverride ? hud.gameMode : selectedMode,
      selectedHero,
      selectedCalamity
    );
  }, [hud.gameMode, selectedMode, selectedHero, selectedCalamity]);

  const handleSelectMapNode = useCallback((nodeId: string) => {
    engineRef.current?.selectMapNode(nodeId);
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.pauseGame();
  }, []);

  const handleResume = useCallback(() => {
    setShowSettings(false);
    engineRef.current?.resumeGame();
    engineRef.current?.getCanvas().focus();
  }, []);

  const handleQuitToTitle = useCallback(() => {
    setShowArmory(false);
    setShowSettings(false);
    engineRef.current?.returnToTitle();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    const saved = engineRef.current ? engineRef.current.updateSettings(next) : next;
    setSettings(saved);
    setMuted(saved.muted);
  }, []);

  const handleResetSettings = useCallback(() => {
    const defaults = resetSettings();
    handleUpdateSettings(defaults);
  }, [handleUpdateSettings]);

  const handleReloadSaveBackup = useCallback(() => {
    const nextMeta = loadMetaState();
    const nextSettings = loadSettings();
    const nextLeaderboard = loadLeaderboard();
    setMetaState(nextMeta);
    setAchievements(loadAchievements());
    setStoryProgress(loadStoryProgress());
    setRunHistory(loadRunHistory());
    setLeaderboard(nextLeaderboard);
    handleUpdateSettings(nextSettings);
    engineRef.current?.updateMetaState(nextMeta);
    engineRef.current?.setBestScore(getBestLeaderboardScore(nextLeaderboard));
  }, [handleUpdateSettings]);

  const handleParry = useCallback(() => {
    engineRef.current?.triggerParry();
    engineRef.current?.getCanvas().focus();
  }, []);

  const handleDash = useCallback(() => {
    engineRef.current?.triggerDash();
    engineRef.current?.getCanvas().focus();
  }, []);

  const handleStartTutorial = useCallback(() => {
    setShowLeaderboard(false);
    setShowArmory(false);
    setShowSettings(false);
    setShowHeroSelect(false);
    engineRef.current?.startTutorial(true);
  }, []);

  const handleSkipTutorial = useCallback(() => {
    engineRef.current?.skipTutorial();
  }, []);

  const handleSelectAugment = useCallback((augmentId: AugmentId) => {
    engineRef.current?.selectAugment(augmentId);
  }, []);

  const handleChooseEventOption = useCallback((choiceId: string) => {
    engineRef.current?.chooseEventOption(choiceId);
  }, []);

  const handleFinishEvent = useCallback(() => {
    engineRef.current?.finishEvent();
  }, []);

  const handleBuyShopItem = useCallback((itemId: string) => {
    engineRef.current?.buyShopItem(itemId);
  }, []);

  const handleLeaveShop = useCallback(() => {
    engineRef.current?.leaveShop();
  }, []);

  const handleCampfireAction = useCallback((action: 'rest' | 'forge' | 'meditate' | 'cleanse') => {
    engineRef.current?.chooseCampfireAction(action);
  }, []);

  const handleLeaveCampfire = useCallback(() => {
    engineRef.current?.leaveCampfire();
  }, []);

  const handlePurchaseUpgrade = useCallback((upgradeId: MetaUpgradeId) => {
    setMetaState((prev) => {
      const { nextState, purchased } = purchaseMetaUpgrade(prev, upgradeId);
      if (purchased) {
        engineRef.current?.updateMetaState(nextState);
      }
      return nextState;
    });
  }, []);

  const handleSaveScore = useCallback(
    (name: string): LeaderboardEntry | null => {
      const { entries, savedEntry } = saveLeaderboardScore({
        name,
        score: hud.score,
        stage: hud.stage,
      });
      setLeaderboard(entries);
      engineRef.current?.setBestScore(getBestLeaderboardScore(entries));
      return savedEntry;
    },
    [hud.score, hud.stage]
  );

  // Bind Enter / Space on Title screen to activate primary action (Continue if savedRun exists, else Hero Select)
  useEffect(() => {
    if (
      hud.phase !== 'title' ||
      showLeaderboard ||
      showArmory ||
      showHeroSelect ||
      showSettings ||
      showCodex ||
      pendingPrologueStart
    ) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        const activeEl = document.activeElement as HTMLElement | null;
        if (activeEl?.dataset?.titleMenuItem === 'true') {
          return;
        }
        e.preventDefault();
        if (savedRun) {
          handleContinueRun();
        } else {
          handleOpenHeroSelect();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    hud.phase,
    savedRun,
    showLeaderboard,
    showArmory,
    showHeroSelect,
    showSettings,
    showCodex,
    pendingPrologueStart,
    handleContinueRun,
    handleOpenHeroSelect,
  ]);

  // Global Escape handler to close stacked sub-modals cleanly (SettingsModal manages its own capture Esc)
  useEffect(() => {
    if (showSettings) return;
    if (!showCodex && !showArmory && !showHeroSelect && !showLeaderboard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Escape') return;
      e.preventDefault();
      if (showCodex) {
        setShowCodex(false);
      } else if (showArmory) {
        setShowArmory(false);
      } else if (showLeaderboard) {
        setShowLeaderboard(false);
      } else if (showHeroSelect) {
        setShowHeroSelect(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showSettings, showCodex, showArmory, showHeroSelect, showLeaderboard]);

  const showCombatHud = hud.phase === 'playing' || hud.phase === 'paused';

  useEffect(() => {
    if (shouldTriggerInkTransition(prevPhaseRef.current, hud.phase)) {
      setInkTransitionSeq((s) => s + 1);
    }
    prevPhaseRef.current = hud.phase;
    if (hud.phase === 'title' || hud.phase === 'playing' || hud.phase === 'map') {
      recordedRunRef.current = false;
    }
    if ((hud.phase === 'gameover' || hud.phase === 'victory') && !hud.isTutorial && !recordedRunRef.current) {
      recordedRunRef.current = true;
      setRunHistory(
        recordRunHistory({
          heroId: hud.heroId,
          mode: hud.gameMode,
          calamityLevel: hud.calamityLevel ?? 0,
          outcome: hud.phase === 'victory' ? 'victory' : 'defeat',
          stage: hud.stage,
          score: hud.score,
          maxCombo: hud.maxCombo,
          parriesCount: hud.parriesCount,
          shardsEarned: hud.shardsEarned,
          relicCount: hud.activeRelics.length,
        })
      );
    }
    if (hud.phase === 'title' || hud.phase === 'gameover' || hud.phase === 'victory') {
      setSavedRun(loadActiveRun());
    }
  }, [
    hud.phase,
    hud.isTutorial,
    hud.heroId,
    hud.gameMode,
    hud.calamityLevel,
    hud.stage,
    hud.score,
    hud.maxCombo,
    hud.parriesCount,
    hud.shardsEarned,
    hud.activeRelics.length,
  ]);

  // Evaluate Steam-style achievements on key gameplay milestones
  useEffect(() => {
    const res = evaluateAchievements(achievements, hud);
    if (res.changed) {
      setAchievements(res.nextState);
    }
    if (res.newlyUnlocked.length > 0) {
      setAchievementQueue((prev) => [...prev, ...res.newlyUnlocked]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    hud.phase,
    hud.heroId,
    hud.parriesCount,
    hud.combo,
    hud.maxCombo,
    hud.bossesDefeated,
    hud.outcome,
    hud.activeRelics.length,
    hud.bricksCleared,
    hud.siegeWave,
    hud.tetrisClearedCount,
    hud.activeCurses.length,
    hud.calamityLevel,
  ]);

  // Persist chronicle region unlocks & boss defeats as the player progresses
  useEffect(() => {
    if (hud.isTutorial || hud.phase === 'title') {
      prevBossCountRef.current = 0;
      return;
    }
    const bossJustDefeated = hud.bossesDefeated > prevBossCountRef.current;
    prevBossCountRef.current = hud.bossesDefeated;
    const runOutcome =
      hud.phase === 'victory' ? 'victory' : hud.phase === 'gameover' ? 'defeat' : null;
    if (hud.stage > 1 || bossJustDefeated || runOutcome !== null) {
      setStoryProgress((prev) =>
        recordStoryMilestone(prev, {
          stageReached: hud.stage,
          bossDefeated: bossJustDefeated,
          outcome: runOutcome,
        })
      );
    }
  }, [hud.phase, hud.stage, hud.bossesDefeated, hud.isTutorial]);

  useEffect(() => {
    if (activeAchievementToast || achievementQueue.length === 0) return;
    const [next, ...rest] = achievementQueue;
    setActiveAchievementToast(next);
    setAchievementQueue(rest);
  }, [activeAchievementToast, achievementQueue]);

  useEffect(() => {
    if (!activeAchievementToast) return;
    const timer = window.setTimeout(() => setActiveAchievementToast(null), 3800);
    return () => window.clearTimeout(timer);
  }, [activeAchievementToast]);

  // Detect newly gained relics outside combat HUD (event/shop/map) and queue unrolling scroll banner;
  // when HudOverlay is mounted (playing/paused), HudOverlay owns the center scroll -> corner flight animation.
  useEffect(() => {
    if (hud.phase === 'title') {
      prevRelicsRef.current = [];
      setRelicScrollQueue([]);
      setActiveScrollRelic(null);
      return;
    }

    const prevSet = new Set(prevRelicsRef.current);
    const newlyGained = hud.activeRelics.filter((id) => !prevSet.has(id));
    if (newlyGained.length > 0 && !showCombatHud) {
      setRelicScrollQueue((q) => [...q, ...newlyGained]);
    }
    prevRelicsRef.current = hud.activeRelics;
  }, [hud.phase, hud.activeRelics, showCombatHud]);

  useEffect(() => {
    if (activeScrollRelic || relicScrollQueue.length === 0) return;
    const [nextId, ...rest] = relicScrollQueue;
    setActiveScrollRelic(nextId);
    setRelicScrollQueue(rest);
  }, [activeScrollRelic, relicScrollQueue]);

  useEffect(() => {
    if (!activeScrollRelic || scrollBannerTooltipHovered) return;
    const timer = window.setTimeout(() => {
      setActiveScrollRelic(null);
    }, 4850);
    return () => window.clearTimeout(timer);
  }, [activeScrollRelic, scrollBannerTooltipHovered]);

  const scrollRelicDef = activeScrollRelic ? RELIC_MAP[activeScrollRelic] : null;

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#141926]">
      {/* Isolated Three.js WebGL Mount — never unmounts on HUD updates */}
      <div ref={mountRef} className="absolute inset-0 cursor-crosshair" />

      {hud.phase === 'title' && (
        <TitleOverlay
          muted={muted}
          language={settings.language}
          hasModalOpen={
            showLeaderboard ||
            showArmory ||
            showHeroSelect ||
            showSettings ||
            showCodex ||
            Boolean(pendingPrologueStart)
          }
          savedRun={savedRun}
          onContinueRun={handleContinueRun}
          onStart={handleOpenHeroSelect}
          onStartTutorial={handleStartTutorial}
          onOpenCodex={() => setShowCodex(true)}
          onOpenSettings={() => setShowSettings(true)}
          onOpenArmory={() => setShowArmory(true)}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
          onToggleMute={handleToggleMute}
        />
      )}

      {showHeroSelect && hud.phase === 'title' && !pendingPrologueStart && (
        <HeroSelectModal
          selectedHero={selectedHero}
          selectedMode={selectedMode}
          selectedCalamity={selectedCalamity}
          language={settings.language}
          onSelectHero={(heroId) => {
            setSelectedHero(heroId);
            engineRef.current?.setSelectedHero(heroId);
          }}
          onSelectMode={setSelectedMode}
          onSelectCalamity={setSelectedCalamity}
          onConfirm={handleConfirmHeroStart}
          onClose={() => setShowHeroSelect(false)}
        />
      )}

      {pendingPrologueStart && hud.phase === 'title' && (
        <StoryChronicleModal
          heroId={pendingPrologueStart.heroId}
          language={settings.language}
          onProceed={handleProceedFromPrologue}
        />
      )}

      {showCombatHud && (
        <HudOverlay
          hud={hud}
          muted={muted}
          settings={settings}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onParry={handleParry}
          onDash={handleDash}
          onSkipTutorial={handleSkipTutorial}
        />
      )}

      {hud.phase === 'map' && hud.expeditionMap && (
        <ExpeditionMapModal
          hud={hud}
          expeditionMap={hud.expeditionMap}
          language={settings.language}
          onSelectNode={handleSelectMapNode}
          onOpenArmory={() => setShowArmory(true)}
          onQuitToTitle={handleQuitToTitle}
        />
      )}

      {hud.phase === 'event' && hud.activeEvent && (
        <EventModal
          event={hud.activeEvent}
          lives={hud.lives}
          gold={hud.gold}
          language={settings.language}
          onChoose={handleChooseEventOption}
          onContinue={handleFinishEvent}
        />
      )}

      {hud.phase === 'shop' && (
        <ShopModal
          items={hud.shopItems}
          gold={hud.gold}
          lives={hud.lives}
          maxLives={hud.maxLives}
          activeCursesCount={hud.activeCurses.length}
          language={settings.language}
          onBuy={handleBuyShopItem}
          onLeave={handleLeaveShop}
        />
      )}

      {hud.phase === 'campfire' && (
        <CampfireModal
          lives={hud.lives}
          maxLives={hud.maxLives}
          forgeBonusDamage={hud.forgeBonusDamage}
          activeCursesCount={hud.activeCurses.length}
          campfireDone={hud.campfireDone}
          language={settings.language}
          onAction={handleCampfireAction}
          onLeave={handleLeaveCampfire}
        />
      )}

      {showLeaderboard && hud.phase === 'title' && (
        <LeaderboardModal
          entries={leaderboard}
          history={runHistory}
          language={settings.language}
          onClose={() => setShowLeaderboard(false)}
        />
      )}

      {showArmory && (
        <ArmoryModal
          meta={metaState}
          language={settings.language}
          onUpgrade={handlePurchaseUpgrade}
          onClose={() => setShowArmory(false)}
        />
      )}

      {hud.phase === 'draft' && (
        <AugmentDraftModal
          stage={hud.stage}
          choices={hud.draftChoices}
          activeAugments={hud.activeAugments}
          language={settings.language}
          onSelect={handleSelectAugment}
        />
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          hud={hud}
          language={settings.language}
          keyBindings={settings.keyBindings}
          gamepadConnected={hud.gamepadConnected}
          onResume={handleResume}
          onOpenSettings={() => setShowSettings(true)}
          onRestart={handleRestartGame}
          onQuitToTitle={handleQuitToTitle}
        />
      )}

      {(hud.phase === 'gameover' || hud.phase === 'victory') && (
        <GameOverModal
          hud={hud}
          leaderboard={leaderboard}
          language={settings.language}
          onSaveScore={handleSaveScore}
          onOpenArmory={() => setShowArmory(true)}
          onPlayAgain={handleRestartGame}
          onQuitToTitle={handleQuitToTitle}
        />
      )}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={handleUpdateSettings}
          onReset={handleResetSettings}
          onReloadSave={handleReloadSaveBackup}
          onClose={() => setShowSettings(false)}
        />
      )}
      {showCodex && (
        <CodexModal
          achievements={achievements}
          storyProgress={storyProgress}
          leaderboard={leaderboard}
          runHistory={runHistory}
          language={settings.language}
          onClose={() => setShowCodex(false)}
        />
      )}
      {activeAchievementToast && (
        <AchievementToast achievement={activeAchievementToast} language={settings.language} />
      )}
      {scrollRelicDef && hud.phase !== 'title' && !showCombatHud && (
        <RelicScrollBanner
          key={scrollRelicDef.id}
          relic={scrollRelicDef}
          onTooltipHoverChange={setScrollBannerTooltipHovered}
        />
      )}
      <InkTransitionCurtain transitionSeq={inkTransitionSeq} />
    </main>
  );
}
