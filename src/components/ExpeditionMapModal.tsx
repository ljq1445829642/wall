import React, { useEffect, useMemo, useState } from 'react';
import { ShieldAlert, Sparkles } from 'lucide-react';
import mapParchmentWarm from '../assets/images/map_parchment_warm_1796103838538.jpg';
import mapTableWood from '../assets/images/map_table_wood_1796103256974.jpg';
import { CURSE_MAP } from '../game/curses';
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
import {
  AugmentId,
  BattlefieldRule,
  ExpeditionMap,
  HudSnapshot,
  MapNode,
  MapNodeType,
} from '../game/types';
import { RelicInkIcon } from './RelicArtwork';

interface ExpeditionMapModalProps {
  hud: HudSnapshot;
  expeditionMap: ExpeditionMap;
  onSelectNode: (nodeId: string) => void;
  onOpenArmory: () => void;
  onQuitToTitle: () => void;
}

const NODE_META: Record<
  MapNodeType,
  { label: string; color: string; rim: string; bg: string; inkLabel: string; rewardHint: string }
> = {
  combat: {
    label: '战斗',
    color: '#6ca3d9',
    rim: '#274d75',
    bg: '#1c324a',
    inkLabel: '#1b3552',
    rewardHint: '战利：金币 · 秘术三选一',
  },
  elite: {
    label: '精英',
    color: '#ef766e',
    rim: '#8f2420',
    bg: '#4a181a',
    inkLabel: '#6b1a16',
    rewardHint: '战利：遗物 · 高阶秘术 · 星髓',
  },
  event: {
    label: '奇遇',
    color: '#c29ef0',
    rim: '#593b85',
    bg: '#2f2045',
    inkLabel: '#432869',
    rewardHint: '抉择：遗物 · 净化 · 祭坛契约',
  },
  campfire: {
    label: '营地',
    color: '#f2bd5c',
    rim: '#945b18',
    bg: '#4a2e11',
    inkLabel: '#6e3f0d',
    rewardHint: '休整：疗伤 · 淬锋 · 净化',
  },
  shop: {
    label: '黑市',
    color: '#76d1a4',
    rim: '#236b4b',
    bg: '#153b2c',
    inkLabel: '#164d36',
    rewardHint: '行商：金币购置遗物与补给',
  },
  boss: {
    label: '领主',
    color: '#f59562',
    rim: '#9c2d17',
    bg: '#4f1b12',
    inkLabel: '#781d0e',
    rewardHint: '终局守关领主：破阵即凯旋',
  },
};

const REGION_INK_PALETTE: Record<string, { title: string; sub: string; line: string }> = {
  ash_outskirts: { title: '#5c2818', sub: '#6b4c32', line: '#6e4e2e' },
  shadow_cloister: { title: '#24415c', sub: '#455c70', line: '#49637a' },
  molten_sanctum: { title: '#802318', sub: '#7a4533', line: '#7d3b27' },
  abyssal_throne: { title: '#4b2259', sub: '#5d4269', line: '#593769' },
};

function getShortNodeTag(node: MapNode): string {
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
          className="pointer-events-none fixed inset-0 bg-[#15100c]"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 48%, rgba(28, 19, 12, 0.08) 40%, rgba(5, 5, 8, 0.72) 100%)',
        }}
      />

      {/* Full-Viewport Tabletop Layout — Diegetic Desk Props flanking Luminous Parchment */}
      <div className="relative z-10 flex min-h-full w-full flex-col lg:h-full lg:flex-row lg:items-stretch justify-between gap-4 px-4 py-4 sm:px-6 sm:py-5">
        {/* LEFT DESK EDGE: Hanging Expedition Banner + Brass Pins + Leather Relic Satchel */}
        <div className="flex w-full shrink-0 flex-col justify-between gap-5 lg:w-[218px]">
          {/* Hanging Pinned Vellum Title Tag (zero boxy dark card) */}
          <div className="relative pt-1">
            <div
              className="relative border-2 border-[#1f130a] bg-gradient-to-b from-[#eedcb9] to-[#d9be8e] px-4 py-3 text-[#26160a] shadow-[4px_6px_0_rgba(5,4,4,0.88)]"
              style={{
                clipPath: 'polygon(0 0, 100% 0, 100% 90%, 92% 100%, 8% 100%, 0 90%)',
              }}
            >
              {/* Brass Corner Pins */}
              <span className="absolute top-1.5 left-1.5 h-2 w-2 rounded-full border border-[#24160b] bg-[#d69a3c]" />
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full border border-[#24160b] bg-[#d69a3c]" />

              <div className="flex items-center gap-2.5 pl-1">
                <svg viewBox="0 0 28 28" className="h-6 w-6 shrink-0" aria-hidden="true">
                  <circle cx="14" cy="14" r="11" fill="#3a2313" stroke="#996426" strokeWidth="1.6" />
                  <polygon points="14,4 16.5,11.5 24,14 16.5,16.5 14,24 11.5,16.5 4,14 11.5,11.5" fill="#f0c36a" stroke="#1a0f08" strokeWidth="1.2" />
                </svg>
                <div>
                  <h2 className="font-brush text-2xl leading-none tracking-wider text-[#231308]">
                    渊墟星图
                  </h2>
                  <div className="mt-1 text-[11px] font-bold tracking-wider text-[#6e4522] tabular-nums">
                    第 {currentStep} / {expeditionMap.rows} 阶
                  </div>
                </div>
              </div>
            </div>

            {/* Loose Brass Heart & Coin Ledger Tokens resting below banner (unboxed, zero round pills) */}
            <div className="mt-3 flex items-center gap-5 px-2 tabular-nums">
              <div className="flex items-center gap-1.5 border-b border-[#6e4e2e]/55 pb-1">
                <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" aria-hidden="true">
                  <path
                    d="M10 17.5 C10 17.5 2.5 12.2 2.5 7 C2.5 4.3 4.6 2.5 7 2.5 C8.5 2.5 9.5 3.3 10 4.3 C10.5 3.3 11.5 2.5 13 2.5 C15.4 2.5 17.5 4.3 17.5 7 C17.5 12.2 10 17.5 10 17.5 Z"
                    fill="#d44d48"
                    stroke="#07080c"
                    strokeWidth="1.6"
                  />
                </svg>
                <span className="text-xs font-bold text-[#f3ecdc]">
                  {hud.lives}/{hud.maxLives}
                </span>
              </div>

              <div className="flex items-center gap-1.5 border-b border-[#8f5b17]/55 pb-1">
                <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" aria-hidden="true">
                  <polygon points="10,2 17,6 17,14 10,18 3,14 3,6" fill="#e5b357" stroke="#07080c" strokeWidth="1.6" />
                  <polygon points="10,6 13.5,10 10,14 6.5,10" fill="#8f5b17" />
                </svg>
                <strong data-testid="map-gold" className="text-xs font-bold text-[#f0c46b]">
                  {hud.gold}
                </strong>
              </div>
            </div>
          </div>

          {/* Stitched Leather Relic Strap (compact, tactile, no bulky box) */}
          <div
            className="max-h-[340px] flex flex-col border-2 border-[#160f0a] bg-[#211610]/92 px-3.5 py-3 shadow-[4px_5px_0_rgba(4,4,6,0.88)]"
            style={{
              boxShadow: 'inset 0 0 0 1px rgba(178, 126, 72, 0.3), 4px 5px 0 rgba(4,4,6,0.88)',
            }}
          >
            <div className="flex items-center justify-between pb-1.5 border-b border-dashed border-[#a67c4e]/35">
              <span className="font-display text-xs font-bold tracking-[0.2em] text-[#e8d5b3]">
                行囊构筑
              </span>
              <span className="text-[11px] text-[#baa27c] tabular-nums">
                {hud.activeRelics.length + activeAugList.length} 项
              </span>
            </div>

            {hud.activeRelics.length === 0 &&
            activeAugList.length === 0 &&
            hud.activeCurses.length === 0 ? (
              <div className="mt-2.5 space-y-2">
                <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
                  {Array.from({ length: 4 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="flex aspect-square items-center justify-center border border-dashed border-[#8a6842]/40 bg-[#140e0a]/80"
                    >
                      <span className="h-1.5 w-1.5 rotate-45 bg-[#8a6842]/45" />
                    </div>
                  ))}
                </div>
                <p className="text-[11px] leading-snug text-[#a49279]">
                  随战局收入遗物与秘术
                </p>
              </div>
            ) : (
              <div className="mt-2.5 space-y-2.5 overflow-y-auto pr-1">
                {hud.activeRelics.length > 0 && (
                  <div className="grid grid-cols-4 gap-1.5">
                    {hud.activeRelics.map((relicId) => {
                      const r = RELIC_MAP[relicId];
                      if (!r) return null;
                      return (
                        <div
                          key={relicId}
                          title={`${r.name}：${r.summary}`}
                          className="flex aspect-square items-center justify-center border border-[#140c06] bg-[#16110e]"
                          style={{ boxShadow: `inset 0 0 0 1px ${r.accent}99` }}
                        >
                          <RelicInkIcon relicId={relicId} className="h-6 w-6" />
                        </div>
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
                      return (
                        <span
                          key={id}
                          title={`${aug.name}：${aug.summary}`}
                          style={{ color: rarity.color, borderColor: `${rarity.border}aa` }}
                          className="border bg-[#140f0c] px-2 py-0.5 text-[11px]"
                        >
                          {aug.name}
                          {count > 1 ? ` ×${count}` : ''}
                        </span>
                      );
                    })}
                  </div>
                )}

                {hud.activeCurses.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {hud.activeCurses.map((cid, idx) => {
                      const curse = CURSE_MAP[cid];
                      if (!curse) return null;
                      return (
                        <span
                          key={`${cid}-${idx}`}
                          title={`${curse.name}：${curse.summary}`}
                          className="flex items-center gap-1 border border-[#c9625d]/55 bg-[#261114] px-2 py-0.5 text-[11px] text-[#e67c76]"
                        >
                          <ShieldAlert className="h-3 w-3 shrink-0" />
                          <span>{curse.name}</span>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* CENTERPIECE: Luminous Hand-Inked Cartography Scroll with Walnut Rollers */}
        <div className="flex flex-1 items-center justify-center">
          <div className="relative flex w-full max-w-[920px] flex-col items-center">
            {/* Top Carved Walnut & Brass Scroll Roller */}
            <div
              aria-hidden="true"
              className="relative z-20 flex w-[103%] items-center justify-between"
            >
              <span className="h-5 w-4 rounded-sm border-2 border-[#06070b] bg-gradient-to-b from-[#e4b35d] to-[#87581f] shadow-md" />
              <div className="h-3.5 flex-1 border-y-2 border-[#06070b] bg-gradient-to-b from-[#5d422c] via-[#3d291b] to-[#23170f] shadow-[0_6px_12px_rgba(0,0,0,0.8)]" />
              <span className="h-5 w-4 rounded-sm border-2 border-[#06070b] bg-gradient-to-b from-[#e4b35d] to-[#87581f] shadow-md" />
            </div>

            {/* Warm Luminous Aged-Parchment Body (tall proportions prevent row crowding on both desktop & mobile) */}
            <div className="relative -my-0.5 w-full h-[680px] sm:h-[720px] lg:h-[min(calc(100vh-64px),780px)] lg:aspect-[920/760] overflow-hidden border-x-2 border-[#1f1208] bg-[#d6be93] shadow-[0_20px_42px_rgba(0,0,0,0.88)]">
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
                const shortLabel = getShortNodeTag(node);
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
                          aria-label="已完成"
                          className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center border border-[#1a0d06] bg-[#9c241b] text-[10px] font-bold text-[#faeee6]"
                        >
                          ✓
                        </span>
                      )}
                    </div>

                    {/* Clean Inked Caption tucked cleanly below silhouette (no overlap) */}
                    <span
                      className={`relative z-10 mt-0.5 whitespace-nowrap px-1.5 py-[1px] text-[10px] font-bold tracking-wider ${
                        isSelected
                          ? 'bg-[#8f2119] text-[#fff3de] border border-[#241009] shadow-[0_1px_2px_rgba(32,16,6,0.35)]'
                          : isReachable || isBoss
                            ? 'text-[#241409] bg-[#f4e6ca]/88 border border-[#6e4b28]/45'
                            : 'text-[#3e2917] bg-[#eddcc0]/75 group-hover:bg-[#f4e6ca]/95'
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
              className="relative z-20 flex w-[103%] items-center justify-between"
            >
              <span className="h-5 w-4 rounded-sm border-2 border-[#06070b] bg-gradient-to-b from-[#e4b35d] to-[#87581f] shadow-md" />
              <div className="h-3.5 flex-1 border-y-2 border-[#06070b] bg-gradient-to-b from-[#5d422c] via-[#3d291b] to-[#23170f] shadow-[0_8px_16px_rgba(0,0,0,0.85)]" />
              <span className="h-5 w-4 rounded-sm border-2 border-[#06070b] bg-gradient-to-b from-[#e4b35d] to-[#87581f] shadow-md" />
            </div>
          </div>
        </div>

        {/* RIGHT DESK EDGE: Brass Tabletop Tabs + Aged Paper Field Dispatch Slip */}
        <div className="flex w-full shrink-0 flex-col justify-between gap-4 lg:w-[240px]">
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onOpenArmory}
              className="flex items-center justify-between border-2 border-[#140d08] bg-gradient-to-r from-[#3a2818] to-[#261a10] px-3.5 py-2 text-xs font-bold tracking-wider text-[#f3e4c8] shadow-[3px_4px_0_rgba(4,4,6,0.9)] transition-transform hover:-translate-y-0.5 hover:border-[#cf9642]"
            >
              <span>锻造工坊</span>
              <span className="text-[#f0c46b] tabular-nums">{hud.totalShards} 星髓</span>
            </button>

            <button
              type="button"
              onClick={onQuitToTitle}
              className="border border-[#473321] bg-[#17110c]/88 px-3.5 py-1.5 text-left text-xs tracking-wider text-[#cfc0a8] shadow-[2px_3px_0_rgba(4,4,6,0.85)] transition-transform hover:-translate-y-0.5 hover:text-[#fff2db]"
            >
              ← 返回标题
            </button>
          </div>

          {/* Physical Vellum Dispatch Note + Crimson Wax Enter Button */}
          {previewNode && (
            <section
              className="relative flex flex-col justify-between border-2 border-[#29190c] bg-gradient-to-b from-[#efe0bf] to-[#dcc292] p-4 text-[#26160a] shadow-[5px_7px_0_rgba(4,4,6,0.92)]"
              style={{
                boxShadow: 'inset 0 0 0 1px rgba(122, 82, 42, 0.35), 5px 7px 0 rgba(4,4,6,0.92)',
              }}
            >
              {/* Top Brass Pin */}
              <span
                aria-hidden="true"
                className="absolute -top-2 left-1/2 -translate-x-1/2 h-3.5 w-3.5 rounded-full border-2 border-[#1c1008] bg-gradient-to-b from-[#f0c26b] to-[#9c631c] shadow-sm"
              />

              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] pt-1">
                  <span
                    className="font-bold tracking-wider"
                    style={{ color: NODE_META[previewNode.type].inkLabel }}
                  >
                    {previewNode.regionName} · 第 {previewNode.row + 1} 阶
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
                    <h3 className="font-display text-lg font-bold tracking-wide text-[#221208] truncate">
                      {previewNode.title}
                    </h3>
                    <p className="mt-0.5 text-xs leading-snug text-[#5c4028]">
                      {previewNode.subtitle}
                    </p>
                  </div>
                </div>

                <div className="mt-3.5 border-t border-dashed border-[#7a542f]/45 pt-2.5 flex items-start gap-1.5 text-xs leading-relaxed text-[#4f331c]">
                  <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9c241b]" />
                  <span>{NODE_META[previewNode.type].rewardHint}</span>
                </div>
              </div>

              <div className="mt-4">
                {isPreviewReachable ? (
                  <button
                    type="button"
                    data-enter-node={previewNode.id}
                    onClick={() => onSelectNode(previewNode.id)}
                    className="w-full border-2 border-[#260906] bg-gradient-to-b from-[#b53226] to-[#7d1912] px-5 py-2.5 font-brush text-lg tracking-[0.26em] text-[#fff3de] shadow-[0_3px_0_#260906] transition-transform hover:-translate-y-0.5 active:translate-y-0"
                  >
                    启程入阵
                  </button>
                ) : completedSet.has(previewNode.id) ? (
                  <div className="border border-[#755331]/45 bg-[#dfd0ad] py-2 text-center text-xs font-semibold text-[#5e442b]">
                    已勘破此境
                  </div>
                ) : (
                  <div className="border border-[#755331]/45 bg-[#dfd0ad] py-2 text-center text-xs font-semibold text-[#5e442b]">
                    先择可达路线
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
