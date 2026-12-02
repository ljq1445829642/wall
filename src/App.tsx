import { useCallback, useEffect, useRef, useState } from 'react';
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
import { RelicScrollBanner } from './components/RelicArtwork';
import { SettingsModal } from './components/SettingsModal';
import { TitleOverlay } from './components/TitleOverlay';
import { INITIAL_LIVES, MAX_LIVES } from './game/constants';
import { PrismBreakerEngine } from './game/engine';
import {
  getBestLeaderboardScore,
  loadLeaderboard,
  saveLeaderboardScore,
} from './game/leaderboard';
import { bankRunProgress, loadMetaState, purchaseMetaUpgrade } from './game/meta';
import { RELIC_MAP } from './game/relics';
import { GameSettings, loadSettings, resetSettings } from './game/settings';
import { STATUS_EFFECT_MAP } from './game/statusEffects';
import {
  AugmentId,
  GameMode,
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
  const [metaState, setMetaState] = useState<MetaState>(() => loadMetaState());
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [selectedHero, setSelectedHero] = useState<HeroId>('vanguard');
  const [showHeroSelect, setShowHeroSelect] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showArmory, setShowArmory] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [muted, setMuted] = useState(() => loadSettings().muted);
  const prevRelicsRef = useRef<RelicId[]>([]);
  const [relicScrollQueue, setRelicScrollQueue] = useState<RelicId[]>([]);
  const [activeScrollRelic, setActiveScrollRelic] = useState<RelicId | null>(null);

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

    if (params.get('autostart') === '1') {
      const stageParam = Number(params.get('stage') || '1');
      const startStage = Number.isFinite(stageParam) && stageParam >= 1 ? Math.floor(stageParam) : 1;
      engine.startNewGame(urlMode === 'expedition' ? startStage : 0, false, urlMode, urlHero);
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
      if (splatterParam === 'damage' || splatterParam === 'clear') {
        window.setTimeout(() => {
          engine.triggerInkSplatter(splatterParam, 0.9);
        }, 250);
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
    } else if (params.get('map') === '1') {
      engine.startNewGame(0, false, 'expedition', urlHero);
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

  const handleConfirmHeroStart = useCallback((heroId: HeroId) => {
    setSelectedHero(heroId);
    setShowHeroSelect(false);
    engineRef.current?.startNewGame(0, true, 'expedition', heroId);
  }, []);

  const handleRestartGame = useCallback(() => {
    setShowLeaderboard(false);
    setShowArmory(false);
    setShowSettings(false);
    setShowHeroSelect(false);
    const isUrlOverride =
      new URLSearchParams(window.location.search).get('mode') === 'siege' ||
      new URLSearchParams(window.location.search).get('mode') === 'tetris';
    engineRef.current?.startNewGame(0, true, isUrlOverride ? hud.gameMode : 'expedition', selectedHero);
  }, [hud.gameMode, selectedHero]);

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

  // Bind Enter / Space on Title screen to open Hero Select (unless a specific menu item is focused)
  useEffect(() => {
    if (hud.phase !== 'title' || showLeaderboard || showArmory || showHeroSelect || showSettings) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        const activeEl = document.activeElement as HTMLElement | null;
        if (activeEl?.dataset?.titleMenuItem === 'true') {
          return;
        }
        e.preventDefault();
        handleOpenHeroSelect();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.phase, showLeaderboard, showArmory, showHeroSelect, showSettings, handleOpenHeroSelect]);

  const showCombatHud = hud.phase === 'playing' || hud.phase === 'paused';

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
    if (!activeScrollRelic) return;
    const timer = window.setTimeout(() => {
      setActiveScrollRelic(null);
    }, 3550);
    return () => window.clearTimeout(timer);
  }, [activeScrollRelic]);

  const scrollRelicDef = activeScrollRelic ? RELIC_MAP[activeScrollRelic] : null;

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#0b0d14]">
      {/* Isolated Three.js WebGL Mount — never unmounts on HUD updates */}
      <div ref={mountRef} className="absolute inset-0 cursor-crosshair" />

      {hud.phase === 'title' && (
        <TitleOverlay
          muted={muted}
          hasModalOpen={showLeaderboard || showArmory || showHeroSelect || showSettings}
          onStart={handleOpenHeroSelect}
          onStartTutorial={handleStartTutorial}
          onOpenSettings={() => setShowSettings(true)}
          onOpenArmory={() => setShowArmory(true)}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
          onToggleMute={handleToggleMute}
        />
      )}

      {showHeroSelect && hud.phase === 'title' && (
        <HeroSelectModal
          selectedHero={selectedHero}
          onSelectHero={(heroId) => {
            setSelectedHero(heroId);
            engineRef.current?.setSelectedHero(heroId);
          }}
          onConfirm={handleConfirmHeroStart}
          onClose={() => setShowHeroSelect(false)}
        />
      )}

      {showCombatHud && (
        <HudOverlay
          hud={hud}
          muted={muted}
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
          onAction={handleCampfireAction}
          onLeave={handleLeaveCampfire}
        />
      )}

      {showLeaderboard && hud.phase === 'title' && (
        <LeaderboardModal
          entries={leaderboard}
          onClose={() => setShowLeaderboard(false)}
        />
      )}

      {showArmory && (
        <ArmoryModal
          meta={metaState}
          onUpgrade={handlePurchaseUpgrade}
          onClose={() => setShowArmory(false)}
        />
      )}

      {hud.phase === 'draft' && (
        <AugmentDraftModal
          stage={hud.stage}
          choices={hud.draftChoices}
          activeAugments={hud.activeAugments}
          onSelect={handleSelectAugment}
        />
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          hud={hud}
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
          onClose={() => setShowSettings(false)}
        />
      )}
      {scrollRelicDef && hud.phase !== 'title' && !showCombatHud && (
        <RelicScrollBanner key={scrollRelicDef.id} relic={scrollRelicDef} />
      )}
    </main>
  );
}
