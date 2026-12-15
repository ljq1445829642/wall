import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import mapParchmentWarm from '../assets/images/map_parchment_warm_1796103838538.jpg';
import mapTableWood from '../assets/images/map_table_wood_1796103256974.jpg';
import { CURSE_MAP } from '../game/curses';
import { formatFloorLabel, t } from '../game/i18n';
import { getReachableNodeIds } from '../game/map';
import {
  computeExpeditionNodeCoords,
  computeRouteCurvePath,
  getRegionBandLayouts,
  MAP_VIEW_HEIGHT,
  MAP_VIEW_WIDTH,
} from '../game/mapLayout';
import { RELIC_MAP } from '../game/relics';
import { AUGMENT_MAP, RARITY_META } from '../game/roguelike';
import { AppLanguage } from '../game/settings';
import {
  AugmentId,
  BattlefieldRule,
  CurseId,
  ExpeditionMap,
  HudSnapshot,
  MapNode,
  MapNodeType,
  RelicId,
} from '../game/types';
import {
  AugmentParchmentTooltip,
  AugmentRuneBadgeIcon,
  CurseParchmentTooltip,
  CurseSigilIcon,
  RelicInkIcon,
  RelicParchmentTooltip,
} from './RelicArtwork';

interface ExpeditionMapModalProps {
  hud: HudSnapshot;
  expeditionMap: ExpeditionMap;
  language?: AppLanguage;
  onSelectNode: (nodeId: string) => void;
  onOpenArmory: () => void;
  onQuitToTitle: () => void;
}

const NODE_META: Record<
  MapNodeType,
  {
    label: string;
    labelEn: string;
    color: string;
    rim: string;
    bg: string;
    inkLabel: string;
    rewardHint: string;
    rewardHintEn: string;
  }
> = {
  combat: {
    label: '战斗',
    labelEn: 'Battle',
    color: '#6ca3d9',
    rim: '#274d75',
    bg: '#1c324a',
    inkLabel: '#1b3552',
    rewardHint: '战利：金币 · 秘术三选一',
    rewardHintEn: 'Spoils: Gold · 1 of 3 Arcana',
  },
  elite: {
    label: '精英',
    labelEn: 'Elite',
    color: '#ef766e',
    rim: '#8f2420',
    bg: '#4a181a',
    inkLabel: '#6b1a16',
    rewardHint: '战利：遗物 · 高阶秘术 · 星髓',
    rewardHintEn: 'Spoils: Relic · High Arcana · Shards',
  },
  event: {
    label: '奇遇',
    labelEn: 'Event',
    color: '#c29ef0',
    rim: '#593b85',
    bg: '#2f2045',
    inkLabel: '#432869',
    rewardHint: '抉择：遗物 · 净化 · 祭坛契约',
    rewardHintEn: 'Choices: Relics · Cleanse · Pacts',
  },
  campfire: {
    label: '营地',
    labelEn: 'Hearth',
    color: '#f2bd5c',
    rim: '#945b18',
    bg: '#4a2e11',
    inkLabel: '#6e3f0d',
    rewardHint: '休整：疗伤 · 淬锋 · 净化',
    rewardHintEn: 'Rest: Heal · Temper · Purge',
  },
  shop: {
    label: '黑市',
    labelEn: 'Bazaar',
    color: '#76d1a4',
    rim: '#236b4b',
    bg: '#153b2c',
    inkLabel: '#164d36',
    rewardHint: '行商：金币购置遗物与补给',
    rewardHintEn: 'Merchant: Relics & Provisions',
  },
  boss: {
    label: '领主',
    labelEn: 'Citadel Boss',
    color: '#f59562',
    rim: '#9c2d17',
    bg: '#4f1b12',
    inkLabel: '#781d0e',
    rewardHint: '终局守关领主：破阵即凯旋',
    rewardHintEn: 'Final Warden: Break to Triumph',
  },
};

const REGION_INK_PALETTE: Record<string, { title: string; sub: string; line: string }> = {
  ash_outskirts: { title: '#5c2818', sub: '#6b4c32', line: '#6e4e2e' },
  shadow_cloister: { title: '#24415c', sub: '#455c70', line: '#49637a' },
  molten_sanctum: { title: '#802318', sub: '#7a4533', line: '#7d3b27' },
  abyssal_throne: { title: '#4b2259', sub: '#5d4269', line: '#593769' },
};

function getShortNodeTag(node: MapNode, language: AppLanguage): string {
  if (language === 'en') {
    if (node.type === 'boss') return 'Warden';
    if (node.type === 'elite') {
      if (node.combatRule === 'siege') return 'Elite Siege';
      if (node.combatRule === 'tetris') return 'Elite Blocks';
      return 'Elite';
    }
    if (node.combatRule === 'siege') return 'Siege';
    if (node.combatRule === 'tetris') return 'Blocks';
    return NODE_META[node.type].labelEn;
  }
  if (node.type === 'boss') return '渊墟巨像';
  if (node.type === 'elite') {
    if (node.combatRule === 'siege') return '精英压境';
    if (node.combatRule === 'tetris') return '精英方块';
    return '精英';
  }
  if (node.combatRule === 'siege') return '压境';
  if (node.combatRule === 'tetris') return '方块';
  return NODE_META[node.type].label;
}

const HandInkedNodeGlyph: React.FC<{
  type: MapNodeType;
  combatRule?: BattlefieldRule;
  color: string;
  sizeClass?: string;
}> = ({ type, combatRule, color, sizeClass = 'h-10 w-10' }) => {
  if (type === 'boss') {
    return (
      <svg viewBox="0 0 56 56" className={sizeClass} aria-hidden="true">
        {/* Horned Abyssal Crown & Throne Gate Silhouette */}
        <path
          d="M11 22 C7 14, 10 7, 16 11 C15 16, 17 19, 20 20 L24 9 L28 17 L32 9 L36 20 C39 19, 41 16, 40 11 C46 7, 49 14, 45 22 L43 38 L37 44 L19 44 L13 38 Z"
          fill="#2d1411"
          stroke="#120804"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M17 24 L21 16 L28 22 L35 16 L39 24 L37 36 L19 36 Z"
          fill={color}
          stroke="#120804"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Glowing Molten Core & Crown Jewel */}
        <polygon points="28,23 32,29 28,35 24,29" fill="#fff0b8" stroke="#120804" strokeWidth="1.4" />
        <path d="M16 41 L40 41 L37 47 L19 47 Z" fill="#b84838" stroke="#120804" strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="28" cy="14" r="2.2" fill="#f7d688" stroke="#120804" strokeWidth="1.1" />
      </svg>
    );
  }

  if (type === 'elite') {
    return (
      <svg viewBox="0 0 44 44" className={sizeClass} aria-hidden="true">
        {/* Curved Obsidian Horns + War Helm Crest */}
        <path
          d="M12 16 C6 10, 7 3, 14 6 C12 10, 14 13, 16 15 M32 16 C38 10, 37 3, 30 6 C32 10, 30 13, 28 15"
          fill="#e2af54"
          stroke="#140c06"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M12 17 L22 9 L32 17 L30 29 L25 36 L19 36 L14 29 Z"
          fill="#3d1414"
          stroke="#140c06"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M15 19 L22 13 L29 19 L27 28 L22 33 L17 28 Z"
          fill={color}
          stroke="#140c06"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <polygon points="18,22 21,24 18,25" fill="#140c06" />
        <polygon points="26,22 23,24 26,25" fill="#140c06" />
        <line x1="22" y1="27" x2="22" y2="33" stroke="#140c06" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  if (type === 'campfire') {
    return (
      <svg viewBox="0 0 44 44" className={sizeClass} aria-hidden="true">
        {/* Crossed Timber Logs + Layered Flickering Bonfire (no circle!) */}
        <path d="M9 35 L35 29" stroke="#6e411d" strokeWidth="5" strokeLinecap="round" />
        <path d="M9 29 L35 35" stroke="#573114" strokeWidth="5" strokeLinecap="round" />
        <path d="M9 35 L35 29 M9 29 L35 35" stroke="#140c06" strokeWidth="1.8" strokeLinecap="round" />
        <path
          d="M22 6 C26 13, 33 17, 30 26 C28.5 30, 15.5 30, 14 26 C11 18, 17 13, 22 6 Z"
          fill={color}
          stroke="#140c06"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <path
          d="M22 14 C24.5 18.5, 26.5 22.5, 24.5 26.5 C23 28.5, 20.5 28.5, 19.5 26.5 C18 23, 19.5 18.5, 22 14 Z"
          fill="#fff0ba"
          stroke="#b85a1c"
          strokeWidth="1.1"
        />
        <circle cx="15" cy="11" r="1.6" fill="#f7c86a" />
        <circle cx="29" cy="10" r="1.4" fill="#f7c86a" />
      </svg>
    );
  }

  if (type === 'shop') {
    return (
      <svg viewBox="0 0 44 44" className={sizeClass} aria-hidden="true">
        {/* Iron-Bound Merchant Chest Silhouette */}
        <path
          d="M9 17 L13 11 L31 11 L35 17 L35 33 L9 33 Z"
          fill="#1f4734"
          stroke="#140c06"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M9 17 L35 17 L35 21 L9 21 Z" fill={color} stroke="#140c06" strokeWidth="1.7" />
        <line x1="15" y1="11" x2="15" y2="33" stroke="#d49e45" strokeWidth="2.4" />
        <line x1="29" y1="11" x2="29" y2="33" stroke="#d49e45" strokeWidth="2.4" />
        <rect x="19" y="18" width="6" height="7" rx="1" fill="#f5cf73" stroke="#140c06" strokeWidth="1.6" />
        <circle cx="22" cy="21.5" r="1.2" fill="#140c06" />
      </svg>
    );
  }

  if (type === 'event') {
    return (
      <svg viewBox="0 0 44 44" className={sizeClass} aria-hidden="true">
        {/* Four-Pointed Arcane Diamond Star & Mystic Eye */}
        <polygon
          points="22,4 27,17 40,22 27,27 22,40 17,27 4,22 17,17"
          fill="#352254"
          stroke="#140c06"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <path
          d="M11 22 C15 15.5, 29 15.5, 33 22 C29 28.5, 15 28.5, 11 22 Z"
          fill="#efe1c2"
          stroke="#140c06"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <circle cx="22" cy="22" r="4.3" fill={color} stroke="#140c06" strokeWidth="1.5" />
        <circle cx="22" cy="22" r="1.7" fill="#140c06" />
      </svg>
    );
  }

  if (combatRule === 'tetris') {
    return (
      <svg viewBox="0 0 44 44" className={sizeClass} aria-hidden="true">
        {/* Stepped Runic Monolith Blocks */}
        <rect x="8" y="22" width="9" height="9" fill={color} stroke="#140c06" strokeWidth="2" />
        <rect x="17" y="22" width="9" height="9" fill="#355e87" stroke="#140c06" strokeWidth="2" />
        <rect x="26" y="22" width="9" height="9" fill={color} stroke="#140c06" strokeWidth="2" />
        <rect x="17" y="13" width="9" height="9" fill="#efc373" stroke="#140c06" strokeWidth="2" />
        <rect x="26" y="13" width="9" height="9" fill="#4f82b5" stroke="#140c06" strokeWidth="2" />
      </svg>
    );
  }

  if (combatRule === 'siege') {
    return (
      <svg viewBox="0 0 44 44" className={sizeClass} aria-hidden="true">
        {/* Battlement Fortress Gate & Falling Crushing Stone */}
        <path
          d="M9 10 L14 10 L14 14 L19 14 L19 10 L25 10 L25 14 L30 14 L30 10 L35 10 L35 23 L9 23 Z"
          fill={color}
          stroke="#140c06"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <path
          d="M22 24 L22 34 M16 29 L22 35 L28 29"
          fill="none"
          stroke="#8c231a"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line x1="8" y1="38" x2="36" y2="38" stroke="#9c241b" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 44 44" className={sizeClass} aria-hidden="true">
      {/* Crossed Broadswords & Kite Shield Crest */}
      <path d="M9 34 L33 10" stroke="#e8e2d2" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M35 34 L11 10" stroke="#e8e2d2" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M9 34 L33 10 M35 34 L11 10" stroke="#140c06" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M8 29 L14 35 M36 29 L30 35" stroke="#c9933b" strokeWidth="2.8" strokeLinecap="round" />
      <path
        d="M15 15 L22 12 L29 15 L28 25 C27 29.5, 22 32.5, 22 32.5 C22 32.5, 17 29.5, 16 25 Z"
        fill={color}
        stroke="#140c06"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path d="M22 15 L22 29" stroke="#f0d79e" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
};

export const ExpeditionMapModal: React.FC<ExpeditionMapModalProps> = ({
  hud,
  expeditionMap,
  language = 'zh',
  onSelectNode,
  onOpenArmory,
  onQuitToTitle,
}) => {
  const [parchmentError, setParchmentError] = useState(false);
  const [tableError, setTableError] = useState(false);

  const reachableIds = useMemo(() => getReachableNodeIds(expeditionMap), [expeditionMap]);
  const completedSet = useMemo(
    () => new Set(expeditionMap.completedNodeIds),
    [expeditionMap.completedNodeIds]
  );

  const [previewId, setPreviewId] = useState<string>(
    () => reachableIds[0] ?? expeditionMap.nodes[0]?.id ?? ''
  );

  useEffect(() => {
    if (reachableIds.length > 0 && !reachableIds.includes(previewId)) {
      setPreviewId(reachableIds[0]);
    }
  }, [reachableIds, previewId]);

  const nodeCoords = useMemo(
    () => computeExpeditionNodeCoords(expeditionMap.nodes, expeditionMap.rows),
    [expeditionMap.nodes, expeditionMap.rows]
  );

  const regionBands = useMemo(() => getRegionBandLayouts(), []);

  const previewNode =
    expeditionMap.nodes.find((n) => n.id === previewId) ??
    expeditionMap.nodes.find((n) => reachableIds.includes(n.id)) ??
    expeditionMap.nodes[0];

  const isPreviewReachable = Boolean(previewNode && reachableIds.includes(previewNode.id));
  const activeAugList = Object.entries(hud.activeAugments) as Array<[AugmentId, number]>;
  const currentStep = Math.min(
    expeditionMap.rows,
    (expeditionMap.completedNodeIds.length || 0) + 1
  );

  // Keyboard route navigation across reachable nodes + Enter to embark
  useEffect(() => {
    if (reachableIds.length === 0) return;
    const sortedReachable = [...reachableIds].sort((a, b) => {
      const xa = nodeCoords.get(a)?.x ?? 0;
      const xb = nodeCoords.get(b)?.x ?? 0;
      return xa - xb;
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') {
        e.preventDefault();
        const idx = sortedReachable.indexOf(previewId);
        const nextIdx = idx <= 0 ? sortedReachable.length - 1 : idx - 1;
        setPreviewId(sortedReachable[nextIdx]);
      } else if (e.code === 'ArrowRight' || e.code === 'ArrowDown') {
        e.preventDefault();
        const idx = sortedReachable.indexOf(previewId);
        const nextIdx = idx < 0 || idx >= sortedReachable.length - 1 ? 0 : idx + 1;
        setPreviewId(sortedReachable[nextIdx]);
      } else if (e.code === 'Enter') {
        const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
        if (activeTag === 'BUTTON' && (document.activeElement as HTMLElement | null)?.dataset.enterNode === undefined) {
          return;
        }
        if (isPreviewReachable && previewNode) {
          e.preventDefault();
          onSelectNode(previewNode.id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reachableIds, nodeCoords, previewId, isPreviewReachable, previewNode, onSelectNode]);

  return (
    <div
      data-testid="expedition-map"
      className="fixed inset-0 z-30 overflow-y-auto lg:overflow-hidden select-none"
    >
      {/* Full-Viewport Cartographer's Walnut War Table */}
      {!tableError ? (
        <img
          src={mapTableWood}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setTableError(true)}
          className="pointer-events-none fixed inset-0 h-full w-full object-cover"
        />
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 bg-[#231911]"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 48%, rgba(34, 23, 14, 0.08) 44%, rgba(12, 9, 7, 0.58) 100%)',
        }}
      />

      {/* Full-Viewport Tabletop Layout — Diegetic Desk Props flanking Luminous Parchment */}
      <div className="relative z-10 flex min-h-full w-full flex-col lg:h-full lg:flex-row lg:items-stretch justify-between gap-4 2xl:gap-8 px-4 py-4 sm:px-6 sm:py-5 2xl:px-10 2xl:py-7">
        {/* LEFT DESK EDGE: Hanging Expedition Banner + Brass Pins + Leather Relic Satchel */}
        <div className="flex w-full shrink-0 flex-col justify-between gap-4 lg:w-[214px] xl:w-[236px] 2xl:w-[280px]">
          {/* Hanging Pinned Vellum Title Tag */}
          <div className="relative pt-1">
            <div
              className="relative rounded-2xl border-2 border-[#5a3b1f] bg-gradient-to-b from-[#f2e2c1] to-[#dcc08e] px-4 py-3 2xl:px-5 2xl:py-4 text-[#26160a]"
              style={{
                boxShadow: 'inset 0 0 0 1px rgba(124, 82, 42, 0.34), 0 10px 22px rgba(12, 8, 5, 0.58)',
              }}
            >
              {/* Brass Corner Pins */}
              <span className="absolute top-2 left-2 h-2 w-2 rounded-full border border-[#422a13] bg-[#d69a3c]" />
              <span className="absolute top-2 right-2 h-2 w-2 rounded-full border border-[#422a13] bg-[#d69a3c]" />

              <div className="flex items-center gap-2.5 pl-1">
                <svg viewBox="0 0 28 28" className="h-6 w-6 2xl:h-7 2xl:w-7 shrink-0" aria-hidden="true">
                  <circle cx="14" cy="14" r="11" fill="#3a2313" stroke="#996426" strokeWidth="1.6" />
                  <polygon points="14,4 16.5,11.5 24,14 16.5,16.5 14,24 11.5,16.5 4,14 11.5,11.5" fill="#f0c36a" stroke="#1a0f08" strokeWidth="1.2" />
                </svg>
                <div>
                  <h2 className="font-brush text-2xl 2xl:text-[28px] leading-none tracking-wider text-[#231308]">
                    {t(language, 'mapTitle')}
                  </h2>
                  <div className="mt-1 text-[11px] 2xl:text-xs font-bold tracking-wider text-[#6e4522] tabular-nums">
                    {currentStep} / {expeditionMap.rows}
                  </div>
                </div>
              </div>
            </div>

            {/* Loose Brass Heart & Coin Ledger Tokens resting below banner */}
            <div className="mt-3 flex items-center gap-5 px-2 tabular-nums">
              <div className="flex items-center gap-1.5 border-b border-[#8a653c]/55 pb-1">
                <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" aria-hidden="true">
                  <path
                    d="M10 17.5 C10 17.5 2.5 12.2 2.5 7 C2.5 4.3 4.6 2.5 7 2.5 C8.5 2.5 9.5 3.3 10 4.3 C10.5 3.3 11.5 2.5 13 2.5 C15.4 2.5 17.5 4.3 17.5 7 C17.5 12.2 10 17.5 10 17.5 Z"
                    fill="#d44d48"
                    stroke="#28140d"
                    strokeWidth="1.6"
                  />
                </svg>
                <span className="text-xs 2xl:text-sm font-bold text-[#f3ecdc]">
                  {hud.lives}/{hud.maxLives}
                </span>
              </div>

              <div className="flex items-center gap-1.5 border-b border-[#8f5b17]/55 pb-1">
                <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" aria-hidden="true">
                  <polygon points="10,2 17,6 17,14 10,18 3,14 3,6" fill="#e5b357" stroke="#28140d" strokeWidth="1.6" />
                  <polygon points="10,6 13.5,10 10,14 6.5,10" fill="#8f5b17" />
                </svg>
                <strong data-testid="map-gold" className="text-xs 2xl:text-sm font-bold text-[#f0c46b]">
                  {hud.gold}
                </strong>
              </div>
            </div>
          </div>

          {/* Stitched Leather Relic Strap */}
          <SatchelPanel
            hud={hud}
            language={language}
            activeAugList={activeAugList}
          />
        </div>

        {/* CENTERPIECE: Luminous Hand-Inked Cartography Scroll with Walnut Rollers */}
        <div className="flex min-w-0 flex-1 items-center justify-center">
          <div className="relative flex w-full max-w-[min(920px,calc((100vh-64px)*920/760))] 2xl:max-w-[min(1100px,calc((100vh-84px)*920/760))] flex-col items-center">
            {/* Top Carved Walnut & Brass Scroll Roller */}
            <div
              aria-hidden="true"
              className="relative z-20 flex w-[102%] items-center justify-between"
            >
              <span className="h-5 w-4 rounded-full border border-[#3a2410] bg-gradient-to-b from-[#e4b35d] to-[#87581f] shadow-md" />
              <div className="h-3.5 flex-1 rounded-full border-y border-[#3a2410] bg-gradient-to-b from-[#6b4c32] via-[#4a321f] to-[#2e1e12] shadow-[0_6px_14px_rgba(12,8,5,0.68)]" />
              <span className="h-5 w-4 rounded-full border border-[#3a2410] bg-gradient-to-b from-[#e4b35d] to-[#87581f] shadow-md" />
            </div>

            {/* Warm Luminous Aged-Parchment Body */}
            <div className="relative -my-0.5 w-full h-[660px] sm:h-[700px] lg:h-auto lg:aspect-[920/760] overflow-hidden rounded-sm border-x-2 border-[#4d3017] bg-[#d6be93] shadow-[0_20px_42px_rgba(10,7,5,0.74)]">
              {!parchmentError ? (
                <img
                  src={mapParchmentWarm}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={() => setParchmentError(true)}
                  className="pointer-events-none absolute inset-0 h-full w-full scale-[1.03] object-cover"
                />
              ) : null}

              {/* Subtle Top/Bottom Roller Curl Shadow + Gentle Warm Edge Vignette */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(42,24,10,0.34) 0%, transparent 7%, transparent 93%, rgba(42,24,10,0.38) 100%), radial-gradient(ellipse at 52% 50%, transparent 56%, rgba(42, 24, 10, 0.28) 100%)',
                }}
              />

              {/* 4 Region Margin Calligraphy Stamps (clean unboxed brush ink, zero thick left bar) */}
              <div className="pointer-events-none absolute inset-0">
                {regionBands.map(({ region, topPct, heightPct }) => {
                  const ink = REGION_INK_PALETTE[region.id] ?? {
                    title: '#4a2514',
                    sub: '#664a30',
                    line: '#5e4328',
                  };
                  return (
                    <div
                      key={region.id}
                      style={{ top: `${topPct}%`, height: `${heightPct}%` }}
                      className="absolute left-0 flex w-[20%] items-center pl-2.5 sm:pl-4"
                    >
                      <div
                        className="flex flex-col px-2 py-1"
                        style={{
                          backgroundColor: 'rgba(242, 224, 186, 0.78)',
                          borderBottom: `1.5px solid ${ink.line}66`,
                        }}
                      >
                        <span
                          className="font-brush text-sm sm:text-base leading-tight tracking-[0.16em]"
                          style={{ color: ink.title }}
                        >
                          {region.name}
                        </span>
                        <span
                          className="mt-0.5 text-[10px] font-semibold tracking-wider hidden sm:inline"
                          style={{ color: ink.sub }}
                        >
                          {region.subtitle}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Hand-Inked Region Dividers, Compass Rose & Quill Route Paths */}
              <svg
                viewBox={`0 0 ${MAP_VIEW_WIDTH} ${MAP_VIEW_HEIGHT}`}
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                {regionBands.map(({ region, dividerAfterY }) => {
                  if (dividerAfterY === null) return null;
                  const y = dividerAfterY;
                  const ink = REGION_INK_PALETTE[region.id]?.line ?? '#5e4328';
                  return (
                    <path
                      key={`div-${region.id}`}
                      d={`M 26 ${y} Q 240 ${y - 7} 480 ${y + 3} T 894 ${y - 2}`}
                      fill="none"
                      stroke={ink}
                      strokeWidth="1.4"
                      strokeDasharray="6 6"
                      opacity="0.4"
                    />
                  );
                })}

                {/* Sepia Ink Cartographer's Compass Rose */}
                <g transform="translate(856, 702)" opacity="0.4">
                  <circle cx="0" cy="0" r="24" fill="none" stroke="#54381f" strokeWidth="1.3" strokeDasharray="3 3" />
                  <polygon
                    points="0,-22 3.5,-3.5 22,0 3.5,3.5 0,22 -3.5,3.5 -22,0 -3.5,-3.5"
                    fill="#8c5d2f"
                    fillOpacity="0.22"
                    stroke="#3b2513"
                    strokeWidth="1.2"
                  />
                  <circle cx="0" cy="0" r="3" fill="#8f291e" />
                </g>

                {expeditionMap.nodes.map((node) => {
                  const from = nodeCoords.get(node.id);
                  if (!from) return null;
                  return node.nextIds.map((nextId) => {
                    const to = nodeCoords.get(nextId);
                    if (!to) return null;

                    const isTraversed =
                      completedSet.has(node.id) &&
                      (completedSet.has(nextId) || expeditionMap.currentNodeId === nextId);
                    const isActiveBranch =
                      (expeditionMap.currentNodeId === node.id ||
                        (!expeditionMap.currentNodeId && node.row === 0)) &&
                      reachableIds.includes(nextId);

                    const d = computeRouteCurvePath(from, to, node.encounterSeed + nextId.length * 13);

                    return (
                      <g key={`${node.id}-${nextId}`}>
                        {(isTraversed || isActiveBranch) && (
                          <path
                            d={d}
                            fill="none"
                            stroke={isTraversed ? 'rgba(255, 240, 200, 0.55)' : 'rgba(244, 198, 92, 0.52)'}
                            strokeWidth={isTraversed ? 6 : 5.5}
                            strokeLinecap="round"
                          />
                        )}
                        <path
                          d={d}
                          fill="none"
                          stroke={
                            isTraversed
                              ? '#9c241b'
                              : isActiveBranch
                                ? '#a8281c'
                                : '#63492e'
                          }
                          strokeWidth={isTraversed ? 3.4 : isActiveBranch ? 2.7 : 1.35}
                          strokeDasharray={isActiveBranch ? '7 5' : isTraversed ? undefined : '4 6'}
                          strokeLinecap="round"
                          opacity={isTraversed || isActiveBranch ? 0.96 : 0.42}
                          className={isActiveBranch ? 'map-route-active' : undefined}
                        />
                      </g>
                    );
                  });
                })}
              </svg>

              {/* Hand-Inked Architectural & Emblem Landmark Nodes (no round pie wrappers) */}
              {expeditionMap.nodes.map((node) => {
                const pos = nodeCoords.get(node.id);
                if (!pos) return null;

                const meta = NODE_META[node.type];
                const isReachable = reachableIds.includes(node.id);
                const isCompleted = completedSet.has(node.id);
                const isSelected = previewNode?.id === node.id;
                const isBoss = node.type === 'boss';
                const shortLabel = getShortNodeTag(node, language);
                const iconBoxClass = isBoss ? 'h-14 w-14 sm:h-16 sm:w-16' : 'h-10 w-10 sm:h-11 sm:w-11';

                return (
                  <button
                    key={node.id}
                    type="button"
                    data-node-id={node.id}
                    data-node-type={node.type}
                    data-reachable={isReachable ? 'true' : 'false'}
                    aria-label={shortLabel}
                    onClick={() => {
                      if (isSelected && isReachable) {
                        onSelectNode(node.id);
                      } else {
                        setPreviewId(node.id);
                      }
                    }}
                    onDoubleClick={() => {
                      if (isReachable) onSelectNode(node.id);
                    }}
                    style={{
                      left: `${pos.xPct}%`,
                      top: `${pos.yPct}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`group absolute flex flex-col items-center focus:outline-none ${
                      isSelected ? 'z-30' : isReachable ? 'z-20' : 'z-10'
                    }`}
                  >
                    <div
                      className={`relative flex ${iconBoxClass} items-center justify-center transition-transform duration-150 ${
                        isSelected
                          ? 'scale-115'
                          : isReachable
                            ? 'group-hover:scale-112'
                            : isCompleted
                              ? 'opacity-60 saturate-50'
                              : 'opacity-88 group-hover:opacity-100 group-hover:scale-108'
                      }`}
                      style={{
                        filter: isSelected
                          ? 'drop-shadow(0 0 6px rgba(168, 40, 28, 0.55)) drop-shadow(0 3px 4px rgba(24, 12, 4, 0.5))'
                          : 'drop-shadow(0 2px 3px rgba(24, 12, 4, 0.44))',
                      }}
                    >
                      {/* Sovereign Double-Ring Aura around Boss Citadel Gate */}
                      {isBoss && (
                        <svg
                          viewBox="0 0 68 68"
                          aria-hidden="true"
                          className="pointer-events-none absolute -inset-2.5 h-[calc(100%+20px)] w-[calc(100%+20px)]"
                        >
                          <circle
                            cx="34"
                            cy="34"
                            r="31"
                            fill="none"
                            stroke="#8f2119"
                            strokeWidth="1.4"
                            strokeDasharray="4 4"
                            opacity="0.72"
                          />
                        </svg>
                      )}

                      {/* Hand-brushed vermilion ink ring on reachable landmarks */}
                      {isReachable && (
                        <svg
                          viewBox="0 0 56 56"
                          aria-hidden="true"
                          className="map-node-beacon pointer-events-none absolute -inset-2 h-[calc(100%+16px)] w-[calc(100%+16px)]"
                        >
                          <path
                            d="M28,4 C42,3 53,13 52,28 C51,43 40,52 27,52 C13,51 4,41 5,27 C6,14 15,5 28,4"
                            fill="none"
                            stroke="#9c241b"
                            strokeWidth="2.4"
                            strokeDasharray="9 5"
                            strokeLinecap="round"
                          />
                        </svg>
                      )}

                      {isSelected && (
                        <>
                          <span aria-hidden="true" className="pointer-events-none absolute -top-1.5 -left-1.5 h-2.5 w-2.5 border-t-2 border-l-2 border-[#8f2119]" />
                          <span aria-hidden="true" className="pointer-events-none absolute -top-1.5 -right-1.5 h-2.5 w-2.5 border-t-2 border-r-2 border-[#8f2119]" />
                          <span aria-hidden="true" className="pointer-events-none absolute -bottom-1.5 -left-1.5 h-2.5 w-2.5 border-b-2 border-l-2 border-[#8f2119]" />
                          <span aria-hidden="true" className="pointer-events-none absolute -bottom-1.5 -right-1.5 h-2.5 w-2.5 border-b-2 border-r-2 border-[#8f2119]" />
                        </>
                      )}

                      <HandInkedNodeGlyph
                        type={node.type}
                        combatRule={node.combatRule}
                        color={isCompleted ? '#9c8b73' : meta.color}
                        sizeClass={isBoss ? 'h-14 w-14 sm:h-16 sm:w-16' : 'h-10 w-10 sm:h-11 sm:w-11'}
                      />

                      {isCompleted && (
                        <span
                          aria-label={language === 'en' ? 'Cleared' : '已完成'}
                          className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border border-[#3d170f] bg-[#9c241b] text-[10px] font-bold text-[#faeee6]"
                        >
                          ✓
                        </span>
                      )}
                    </div>

                    {/* Clean Inked Caption tucked cleanly below silhouette */}
                    <span
                      className={`relative z-10 mt-0.5 whitespace-nowrap rounded-md px-1.5 py-[1px] text-[10px] font-bold tracking-wider ${
                        isSelected
                          ? 'bg-[#8f2119] text-[#fff3de] border border-[#3d150c] shadow-[0_2px_4px_rgba(32,16,6,0.35)]'
                          : isReachable || isBoss
                            ? 'text-[#241409] bg-[#f4e6ca]/90 border border-[#6e4b28]/45'
                            : 'text-[#3e2917] bg-[#eddcc0]/80 group-hover:bg-[#f4e6ca]/95'
                      }`}
                    >
                      {shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Bottom Carved Walnut & Brass Scroll Roller */}
            <div
              aria-hidden="true"
              className="relative z-20 flex w-[102%] items-center justify-between"
            >
              <span className="h-5 w-4 rounded-full border border-[#3a2410] bg-gradient-to-b from-[#e4b35d] to-[#87581f] shadow-md" />
              <div className="h-3.5 flex-1 rounded-full border-y border-[#3a2410] bg-gradient-to-b from-[#6b4c32] via-[#4a321f] to-[#2e1e12] shadow-[0_8px_16px_rgba(12,8,5,0.72)]" />
              <span className="h-5 w-4 rounded-full border border-[#3a2410] bg-gradient-to-b from-[#e4b35d] to-[#87581f] shadow-md" />
            </div>
          </div>
        </div>

        {/* RIGHT DESK EDGE: Brass Tabletop Tabs + Aged Paper Field Dispatch Slip */}
        <div className="flex w-full shrink-0 flex-col justify-between gap-4 lg:w-[230px] xl:w-[250px] 2xl:w-[296px]">
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onOpenArmory}
              className="flex items-center justify-between rounded-xl border border-[#8f6632] bg-gradient-to-r from-[#4b331e] to-[#322114] px-4 py-2.5 text-xs 2xl:text-sm font-bold tracking-wider text-[#f3e4c8] shadow-[0_6px_16px_rgba(10,7,5,0.6)] transition-transform hover:-translate-y-0.5 hover:border-[#cf9642]"
            >
              <span>{t(language, 'armoryTitle')}</span>
              <span className="text-[#f0c46b] tabular-nums">{hud.totalShards} {t(language, 'historyShards')}</span>
            </button>

            <button
              type="button"
              onClick={onQuitToTitle}
              className="rounded-xl border border-[#6a4c2e] bg-[#2a1e14]/92 px-4 py-2 text-left text-xs 2xl:text-sm tracking-wider text-[#dccbb2] shadow-[0_4px_12px_rgba(10,7,5,0.55)] transition-transform hover:-translate-y-0.5 hover:border-[#b98744] hover:text-[#fff2db]"
            >
              {t(language, 'backToTitle')}
            </button>
          </div>

          {/* Physical Vellum Dispatch Note + Crimson Wax Enter Button */}
          {previewNode && (
            <section
              className="relative flex flex-col justify-between rounded-2xl border-2 border-[#5e3d1e] bg-gradient-to-b from-[#f2e4c4] to-[#dec392] p-4 2xl:p-5 text-[#26160a]"
              style={{
                boxShadow: 'inset 0 0 0 1px rgba(122, 82, 42, 0.35), 0 12px 28px rgba(10, 7, 5, 0.65)',
              }}
            >
              {/* Top Brass Pin */}
              <span
                aria-hidden="true"
                className="absolute -top-2 left-1/2 -translate-x-1/2 h-3.5 w-3.5 rounded-full border-2 border-[#3b2310] bg-gradient-to-b from-[#f0c26b] to-[#9c631c] shadow-sm"
              />

              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] 2xl:text-xs pt-1">
                  <span
                    className="font-bold tracking-wider"
                    style={{ color: NODE_META[previewNode.type].inkLabel }}
                  >
                    {previewNode.regionName} · {formatFloorLabel(language, previewNode.row + 1)}
                  </span>
                  <span className="font-semibold text-[#6b4d2e]">{previewNode.hazardTag}</span>
                </div>

                <div className="mt-3 flex items-center gap-3">
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center"
                    style={{
                      filter: 'drop-shadow(0 2px 3px rgba(32, 16, 6, 0.38))',
                    }}
                  >
                    <HandInkedNodeGlyph
                      type={previewNode.type}
                      combatRule={previewNode.combatRule}
                      color={NODE_META[previewNode.type].color}
                      sizeClass="h-11 w-11"
                    />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-lg 2xl:text-xl font-bold tracking-wide text-[#221208] truncate">
                      {previewNode.title}
                    </h3>
                    <p className="mt-0.5 text-xs leading-snug text-[#5c4028]">
                      {previewNode.subtitle}
                    </p>
                  </div>
                </div>

                <div className="mt-3.5 border-t border-dashed border-[#7a542f]/45 pt-2.5 flex items-start gap-1.5 text-xs leading-relaxed text-[#4f331c]">
                  <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9c241b]" />
                  <span>
                    {language === 'en'
                      ? NODE_META[previewNode.type].rewardHintEn
                      : NODE_META[previewNode.type].rewardHint}
                  </span>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                {isPreviewReachable ? (
                  <button
                    type="button"
                    data-enter-node={previewNode.id}
                    onClick={() => onSelectNode(previewNode.id)}
                    className="w-full rounded-xl border-2 border-[#42130c] bg-gradient-to-b from-[#b83528] to-[#821b13] px-5 py-2.5 font-brush text-lg 2xl:text-xl tracking-[0.26em] text-[#fff3de] shadow-[0_4px_0_#3b120b] transition-transform hover:-translate-y-0.5 active:translate-y-0"
                  >
                    {t(language, 'mapEnterNode')}
                  </button>
                ) : completedSet.has(previewNode.id) ? (
                  <div className="rounded-xl border border-[#755331]/45 bg-[#dfd0ad] py-2 text-center text-xs font-semibold text-[#5e442b]">
                    {t(language, 'mapClearedNode')}
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#755331]/45 bg-[#dfd0ad] py-2 text-center text-xs font-semibold text-[#5e442b]">
                    {t(language, 'mapNeedReachable')}
                  </div>
                )}
                <p className="text-center text-[10px] tracking-wide text-[#6e5134]">
                  {t(language, 'mapLegendHint')}
                </p>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

type SatchelHoverItem =
  | { kind: 'relic'; relicId: RelicId }
  | { kind: 'augment'; augmentId: AugmentId; count: number }
  | { kind: 'curse'; curseId: CurseId; key: string };

const SatchelPanel: React.FC<{
  hud: HudSnapshot;
  language: AppLanguage;
  activeAugList: Array<[AugmentId, number]>;
}> = ({ hud, language, activeAugList }) => {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState<SatchelHoverItem | null>(null);
  const [offset, setOffset] = useState<{ topPx: number; caretTopPx: number }>({
    topPx: 12,
    caretTopPx: 18,
  });
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const updateOffset = (el: HTMLElement) => {
    const outerRect = outerRef.current?.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    if (!outerRect) return;
    const relTop = elRect.top - outerRect.top;
    const estimatedTooltipH = 148;
    const maxViewportTopPx =
      typeof window !== 'undefined'
        ? Math.max(-outerRect.top + 12, window.innerHeight - outerRect.top - estimatedTooltipH - 14)
        : 200;
    const desiredTopPx = Math.max(-40, Math.min(200, relTop - 16));
    const topPx = Math.min(desiredTopPx, maxViewportTopPx);
    const caretTopPx = Math.max(14, Math.min(116, relTop - topPx + elRect.height / 2 - 6));
    setOffset({ topPx, caretTopPx });
  };

  return (
    <div
      ref={outerRef}
      data-testid="map-satchel"
      className="relative max-h-[360px] 2xl:max-h-[460px] flex flex-col rounded-2xl border border-[#7c562c] px-4 py-3.5"
      style={{
        background: 'linear-gradient(160deg, rgba(58, 40, 26, 0.94) 0%, rgba(39, 27, 18, 0.96) 100%)',
        boxShadow: 'inset 0 0 0 1px rgba(214, 166, 98, 0.28), 0 10px 24px rgba(10, 7, 5, 0.65)',
      }}
    >
      <div className="flex items-center justify-between pb-1.5 border-b border-dashed border-[#a67c4e]/40">
        <span className="font-display text-xs 2xl:text-sm font-bold tracking-[0.2em] text-[#f0dec0]">
          {t(language, 'mapSatchelTitle')}
        </span>
        <span className="text-[11px] text-[#c7ae87] tabular-nums">
          {hud.activeRelics.length + activeAugList.length}
        </span>
      </div>

      {hud.activeRelics.length === 0 &&
      activeAugList.length === 0 &&
      hud.activeCurses.length === 0 ? (
        <div className="mt-2.5 flex items-center gap-2.5 rounded-xl border border-dashed border-[#967048]/45 bg-[#2a1d13]/72 px-3 py-2.5">
          <span
            aria-hidden="true"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#9b7447]/45 bg-[#22170f]"
          >
            <span className="h-2 w-2 rotate-45 rounded-[1px] bg-[#cfa05b]/75" />
          </span>
          <p className="text-[11px] leading-snug text-[#ccb697]">
            {t(language, 'mapSatchelEmpty')}
          </p>
        </div>
      ) : (
        <div className="mt-2.5 space-y-2.5 overflow-y-auto pr-1">
          {hud.activeRelics.length > 0 && (
            <div className="grid grid-cols-4 gap-1.5">
              {hud.activeRelics.map((relicId) => {
                const r = RELIC_MAP[relicId];
                if (!r) return null;
                const isActive = hovered?.kind === 'relic' && hovered.relicId === relicId;
                return (
                  <button
                    key={relicId}
                    type="button"
                    data-satchel-relic={relicId}
                    aria-label={`${r.name}：${r.summary}`}
                    onMouseEnter={(e) => {
                      updateOffset(e.currentTarget);
                      setHovered({ kind: 'relic', relicId });
                    }}
                    onMouseLeave={() => {
                      setHovered((prev) =>
                        prev?.kind === 'relic' && prev.relicId === relicId ? null : prev
                      );
                    }}
                    onFocus={(e) => {
                      updateOffset(e.currentTarget);
                      setHovered({ kind: 'relic', relicId });
                    }}
                    onBlur={() => {
                      setHovered((prev) =>
                        prev?.kind === 'relic' && prev.relicId === relicId ? null : prev
                      );
                    }}
                    className="flex aspect-square cursor-help items-center justify-center rounded-xl border border-[#5e4124] bg-[#2c1f14] transition-transform hover:-translate-y-0.5"
                    style={{
                      boxShadow: isActive
                        ? `inset 0 0 0 1px #f7de7e, 0 0 0 1px ${r.accent}`
                        : `inset 0 0 0 1px ${r.accent}99`,
                    }}
                  >
                    <RelicInkIcon relicId={relicId} className="h-6 w-6" />
                  </button>
                );
              })}
            </div>
          )}

          {activeAugList.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {activeAugList.map(([id, count]) => {
                const aug = AUGMENT_MAP[id];
                if (!aug) return null;
                const rarity = RARITY_META[aug.rarity];
                const isActive = hovered?.kind === 'augment' && hovered.augmentId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-satchel-augment={id}
                    aria-label={`${aug.name}：${aug.summary}`}
                    onMouseEnter={(e) => {
                      updateOffset(e.currentTarget);
                      setHovered({ kind: 'augment', augmentId: id, count });
                    }}
                    onMouseLeave={() => {
                      setHovered((prev) =>
                        prev?.kind === 'augment' && prev.augmentId === id ? null : prev
                      );
                    }}
                    onFocus={(e) => {
                      updateOffset(e.currentTarget);
                      setHovered({ kind: 'augment', augmentId: id, count });
                    }}
                    onBlur={() => {
                      setHovered((prev) =>
                        prev?.kind === 'augment' && prev.augmentId === id ? null : prev
                      );
                    }}
                    style={{
                      color: rarity.color,
                      backgroundColor: rarity.bg,
                      borderColor: isActive ? '#f7de7e' : `${rarity.border}bb`,
                    }}
                    className="flex cursor-help items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold transition-transform hover:-translate-y-0.5"
                  >
                    <AugmentRuneBadgeIcon augmentId={id} rarity={aug.rarity} className="h-3.5 w-3.5 shrink-0" />
                    <span>{aug.name}</span>
                    {count > 1 && (
                      <span className="ml-0.5 flex items-center gap-0.5" aria-hidden="true">
                        {Array.from({ length: count }).map((_, pipIdx) => (
                          <span
                            key={pipIdx}
                            className="inline-block h-1.5 w-1.5 rotate-45 rounded-[1px] border border-[#2a1d10]"
                            style={{ backgroundColor: rarity.color }}
                          />
                        ))}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {hud.activeCurses.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {hud.activeCurses.map((cid, idx) => {
                const curse = CURSE_MAP[cid];
                if (!curse) return null;
                const key = `${cid}-${idx}`;
                const isActive = hovered?.kind === 'curse' && hovered.key === key;
                return (
                  <button
                    key={key}
                    type="button"
                    data-satchel-curse={cid}
                    aria-label={`${curse.name}：${curse.summary}`}
                    onMouseEnter={(e) => {
                      updateOffset(e.currentTarget);
                      setHovered({ kind: 'curse', curseId: cid, key });
                    }}
                    onMouseLeave={() => {
                      setHovered((prev) =>
                        prev?.kind === 'curse' && prev.key === key ? null : prev
                      );
                    }}
                    onFocus={(e) => {
                      updateOffset(e.currentTarget);
                      setHovered({ kind: 'curse', curseId: cid, key });
                    }}
                    onBlur={() => {
                      setHovered((prev) =>
                        prev?.kind === 'curse' && prev.key === key ? null : prev
                      );
                    }}
                    className="flex cursor-help items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold transition-transform hover:-translate-y-0.5"
                    style={{
                      backgroundColor: curse.bgTint,
                      color: curse.accent,
                      borderColor: isActive ? '#f7de7e' : curse.sealColor,
                    }}
                  >
                    <CurseSigilIcon curseId={cid} className="h-3.5 w-3.5 shrink-0" />
                    <span>{curse.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Floating Hand-Inked Parchment Tooltip anchored outside overflow-y-auto scroll container */}
      {hovered && (
        <div
          className={
            isDesktop
              ? 'pointer-events-none absolute left-[calc(100%+12px)] z-50'
              : 'pointer-events-none absolute left-2 top-[calc(100%+10px)] z-50'
          }
          style={isDesktop ? { top: `${offset.topPx}px` } : undefined}
        >
          {hovered.kind === 'relic' && RELIC_MAP[hovered.relicId] && (
            <RelicParchmentTooltip
              testId="satchel-tooltip"
              relic={RELIC_MAP[hovered.relicId]}
              pointerSide={isDesktop ? 'left' : 'top'}
              pointerOffsetPx={isDesktop ? offset.caretTopPx : 24}
            />
          )}
          {hovered.kind === 'augment' && AUGMENT_MAP[hovered.augmentId] && (
            <AugmentParchmentTooltip
              testId="satchel-tooltip"
              augment={AUGMENT_MAP[hovered.augmentId]}
              count={hovered.count}
              pointerSide={isDesktop ? 'left' : 'top'}
              pointerOffsetPx={isDesktop ? offset.caretTopPx : 24}
            />
          )}
          {hovered.kind === 'curse' && CURSE_MAP[hovered.curseId] && (
            <CurseParchmentTooltip
              testId="satchel-tooltip"
              curse={CURSE_MAP[hovered.curseId]}
              pointerSide={isDesktop ? 'left' : 'top'}
              pointerOffsetPx={isDesktop ? offset.caretTopPx : 24}
            />
          )}
        </div>
      )}
    </div>
  );
};
