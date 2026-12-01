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
}> = ({ type, combatRule, color, sizeClass = 'h-6 w-6' }) => {
  if (type === 'boss') {
    return (
      <svg viewBox="0 0 36 36" className={sizeClass} aria-hidden="true">
        <path
          d="M6 25 L8 12 L14 18 L18 8 L22 18 L28 12 L30 25 Z"
          fill={color}
          stroke="#140c06"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <rect x="7" y="25" width="22" height="5" rx="1" fill="#b84838" stroke="#140c06" strokeWidth="1.9" />
        <circle cx="18" cy="18" r="2.2" fill="#fff0c9" stroke="#140c06" strokeWidth="1.2" />
      </svg>
    );
  }

  if (type === 'elite') {
    return (
      <svg viewBox="0 0 32 32" className={sizeClass} aria-hidden="true">
        <path
          d="M7 10 C6 6, 9 4, 11 7 M25 10 C26 6, 23 4, 21 7"
          fill="none"
          stroke="#f3ca78"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M8 14 C8 8.5, 24 8.5, 24 14 C24 18, 21 20, 20 22 L20 26 L12 26 L12 22 C11 20, 8 18, 8 14 Z"
          fill={color}
          stroke="#140c06"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="13" cy="15" r="2" fill="#140c06" />
        <circle cx="19" cy="15" r="2" fill="#140c06" />
        <path d="M14 23 L14 26 M18 23 L18 26" stroke="#140c06" strokeWidth="1.6" />
      </svg>
    );
  }

  if (type === 'campfire') {
    return (
      <svg viewBox="0 0 32 32" className={sizeClass} aria-hidden="true">
        <path
          d="M16 5 C19 10, 23 13, 21 19 C19.5 22.5, 12.5 22.5, 11 19 C9.5 14, 13.5 10, 16 5 Z"
          fill={color}
          stroke="#140c06"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M16 12 C18 15, 18.5 18.5, 16 20 C13.5 18.5, 14 15, 16 12 Z" fill="#fff0c4" />
        <path d="M8 25 L24 22 M8 22 L24 25" stroke="#c48a4f" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M8 25 L24 22 M8 22 L24 25" stroke="#140c06" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }

  if (type === 'shop') {
    return (
      <svg viewBox="0 0 32 32" className={sizeClass} aria-hidden="true">
        <path d="M12 10 C12 7, 20 7, 20 10" fill="none" stroke="#f0c778" strokeWidth="2" />
        <path
          d="M9 11 L23 11 L25 25 C25 26.5, 7 26.5, 7 25 Z"
          fill={color}
          stroke="#140c06"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="16" cy="18.5" r="3.4" fill="#f6dca0" stroke="#140c06" strokeWidth="1.5" />
      </svg>
    );
  }

  if (type === 'event') {
    return (
      <svg viewBox="0 0 32 32" className={sizeClass} aria-hidden="true">
        <path
          d="M5 16 C9 9.5, 23 9.5, 27 16 C23 22.5, 9 22.5, 5 16 Z"
          fill="#2d1f42"
          stroke="#140c06"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="16" cy="16" r="4.8" fill={color} stroke="#140c06" strokeWidth="1.7" />
        <circle cx="16" cy="16" r="1.9" fill="#140c06" />
        <path d="M16 5 L16 8 M16 24 L16 27" stroke={color} strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    );
  }

  if (combatRule === 'tetris') {
    return (
      <svg viewBox="0 0 32 32" className={sizeClass} aria-hidden="true">
        <rect x="7" y="15" width="6" height="6" fill={color} stroke="#140c06" strokeWidth="1.8" />
        <rect x="13" y="15" width="6" height="6" fill={color} stroke="#140c06" strokeWidth="1.8" />
        <rect x="19" y="15" width="6" height="6" fill={color} stroke="#140c06" strokeWidth="1.8" />
        <rect x="13" y="9" width="6" height="6" fill="#efc373" stroke="#140c06" strokeWidth="1.8" />
      </svg>
    );
  }

  if (combatRule === 'siege') {
    return (
      <svg viewBox="0 0 32 32" className={sizeClass} aria-hidden="true">
        <rect x="7" y="7" width="18" height="7" fill={color} stroke="#140c06" strokeWidth="1.9" />
        <path
          d="M16 16 L16 24 M11 20 L16 25 L21 20"
          fill="none"
          stroke="#f3c674"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line x1="6" y1="27" x2="26" y2="27" stroke="#e0665e" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 32 32" className={sizeClass} aria-hidden="true">
      <path d="M8 24 L23 9 M19 8 L24 8 L24 13" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M24 24 L9 9 M13 8 L8 8 L8 13" fill="none" stroke="#f5eedc" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7 21 L11 25 M25 21 L21 25" stroke="#d8a24a" strokeWidth="2.2" strokeLinecap="round" />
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

            {/* Loose Brass Heart Pin & Coin Token resting below banner */}
            <div className="mt-3 flex items-center gap-4 px-2 tabular-nums">
              <div className="flex items-center gap-1.5 rounded-full border border-[#4a321d] bg-[#1a130e]/85 px-2.5 py-1 shadow-[2px_3px_0_rgba(4,4,6,0.85)]">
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

              <div className="flex items-center gap-1.5 rounded-full border border-[#5e401d] bg-[#1a130e]/85 px-2.5 py-1 shadow-[2px_3px_0_rgba(4,4,6,0.85)]">
                <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" aria-hidden="true">
                  <circle cx="10" cy="10" r="7.5" fill="#e5b357" stroke="#07080c" strokeWidth="1.6" />
                  <circle cx="10" cy="10" r="3.5" fill="none" stroke="#8f5b17" strokeWidth="1.3" />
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
          <div className="relative flex w-full max-w-[900px] flex-col items-center">
            {/* Top Carved Walnut & Brass Scroll Roller */}
            <div
              aria-hidden="true"
              className="relative z-20 flex w-[103%] items-center justify-between"
            >
              <span className="h-5 w-4 rounded-sm border-2 border-[#06070b] bg-gradient-to-b from-[#e4b35d] to-[#87581f] shadow-md" />
              <div className="h-3.5 flex-1 border-y-2 border-[#06070b] bg-gradient-to-b from-[#5d422c] via-[#3d291b] to-[#23170f] shadow-[0_6px_12px_rgba(0,0,0,0.8)]" />
              <span className="h-5 w-4 rounded-sm border-2 border-[#06070b] bg-gradient-to-b from-[#e4b35d] to-[#87581f] shadow-md" />
            </div>

            {/* Warm Luminous Aged-Parchment Body */}
            <div className="relative -my-0.5 w-full aspect-[800/580] max-h-[calc(100vh-84px)] overflow-hidden border-x-2 border-[#1f1208] bg-[#d6be93] shadow-[0_20px_42px_rgba(0,0,0,0.88)]">
              {!parchmentError ? (
                <img
                  src={mapParchmentWarm}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={() => setParchmentError(true)}
                  className="pointer-events-none absolute inset-0 h-full w-full scale-[1.03] object-cover"
                />
              ) : null}

              {/* Subtle Top/Bottom Roller Curl Shadow + Gentle Warm Edge Vignette (keeps center clean & bright) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(42,24,10,0.34) 0%, transparent 7%, transparent 93%, rgba(42,24,10,0.38) 100%), radial-gradient(ellipse at 52% 50%, transparent 56%, rgba(42, 24, 10, 0.28) 100%)',
                }}
              />

              {/* 4 Region Margin Calligraphy Stamps */}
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
                      className="absolute left-0 flex w-[23%] items-center pl-3 sm:pl-4"
                    >
                      <div
                        className="flex flex-col border-l-3 px-2.5 py-1 shadow-[2px_2px_0_rgba(32,16,6,0.28)]"
                        style={{
                          borderColor: ink.title,
                          backgroundColor: 'rgba(242, 224, 186, 0.88)',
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
                preserveAspectRatio="xMidYMid meet"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                {regionBands.map(({ region, dividerAfterY }) => {
                  if (dividerAfterY === null) return null;
                  const y = dividerAfterY;
                  const ink = REGION_INK_PALETTE[region.id]?.line ?? '#5e4328';
                  return (
                    <path
                      key={`div-${region.id}`}
                      d={`M 26 ${y} Q 220 ${y - 7} 430 ${y + 3} T 774 ${y - 2}`}
                      fill="none"
                      stroke={ink}
                      strokeWidth="1.4"
                      strokeDasharray="6 6"
                      opacity="0.46"
                    />
                  );
                })}

                {/* Sepia Ink Cartographer's Compass Rose */}
                <g transform="translate(740, 524)" opacity="0.42">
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
                                : '#573f28'
                          }
                          strokeWidth={isTraversed ? 3.2 : isActiveBranch ? 2.6 : 1.7}
                          strokeDasharray={isActiveBranch ? '7 5' : isTraversed ? undefined : '4 5'}
                          strokeLinecap="round"
                          opacity={isTraversed || isActiveBranch ? 0.96 : 0.62}
                        />
                      </g>
                    );
                  });
                })}
              </svg>

              {/* Hand-Inked Enamel & Wax Map Pin Medallions */}
              {expeditionMap.nodes.map((node) => {
                const pos = nodeCoords.get(node.id);
                if (!pos) return null;

                const meta = NODE_META[node.type];
                const isReachable = reachableIds.includes(node.id);
                const isCompleted = completedSet.has(node.id);
                const isSelected = previewNode?.id === node.id;
                const isBoss = node.type === 'boss';
                const shortLabel = getShortNodeTag(node);
                const sizePx = isBoss ? 'h-14 w-14 sm:h-16 sm:w-16' : 'h-10 w-10 sm:h-11 sm:w-11';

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
                      className={`relative flex ${sizePx} items-center justify-center rounded-full border-2 border-[#1c1008] transition-transform duration-150 ${
                        isSelected
                          ? 'scale-112'
                          : isReachable
                            ? 'group-hover:scale-110'
                            : isCompleted
                              ? 'opacity-72'
                              : 'opacity-82 group-hover:opacity-100 group-hover:scale-105'
                      }`}
                      style={{
                        backgroundColor: isCompleted ? '#4a3a2a' : meta.bg,
                        boxShadow: isSelected
                          ? `inset 0 0 0 2px #f7df9c, 0 0 0 3px #9c241b, 0 5px 10px rgba(32,16,6,0.45)`
                          : isReachable
                            ? `inset 0 0 0 2px ${meta.color}, 0 4px 8px rgba(32,16,6,0.4)`
                            : `inset 0 0 0 1.5px ${meta.rim}, 0 2px 5px rgba(32,16,6,0.32)`,
                      }}
                    >
                      {isReachable && (
                        <span
                          aria-hidden="true"
                          className="map-node-beacon pointer-events-none absolute -inset-1.5 rounded-full border-2 border-dashed"
                          style={{ borderColor: '#9c241b' }}
                        />
                      )}

                      {isSelected && (
                        <>
                          <span aria-hidden="true" className="pointer-events-none absolute -top-2 -left-2 h-2.5 w-2.5 border-t-2 border-l-2 border-[#7d1c14]" />
                          <span aria-hidden="true" className="pointer-events-none absolute -top-2 -right-2 h-2.5 w-2.5 border-t-2 border-r-2 border-[#7d1c14]" />
                          <span aria-hidden="true" className="pointer-events-none absolute -bottom-2 -left-2 h-2.5 w-2.5 border-b-2 border-l-2 border-[#7d1c14]" />
                          <span aria-hidden="true" className="pointer-events-none absolute -bottom-2 -right-2 h-2.5 w-2.5 border-b-2 border-r-2 border-[#7d1c14]" />
                        </>
                      )}

                      <HandInkedNodeGlyph
                        type={node.type}
                        combatRule={node.combatRule}
                        color={isCompleted ? '#b5a38c' : meta.color}
                        sizeClass={isBoss ? 'h-8 w-8 sm:h-9 sm:w-9' : 'h-5 w-5 sm:h-6 sm:w-6'}
                      />

                      {isCompleted && (
                        <span
                          aria-label="已完成"
                          className="absolute -top-1 -right-1 flex h-4.5 w-4.5 items-center justify-center rounded-full border border-[#1a0d06] bg-[#9c241b] text-[10px] font-bold text-[#faeee6]"
                        >
                          ✓
                        </span>
                      )}
                    </div>

                    {/* Cream Vellum Inked Tag beneath Node Pin */}
                    <span
                      className={`relative z-10 -mt-1.5 whitespace-nowrap px-1.5 py-[1px] text-[10px] font-bold tracking-wider shadow-[0_1px_2px_rgba(32,16,6,0.32)] ${
                        isSelected
                          ? 'bg-[#8f2119] text-[#fff3de] border border-[#241009]'
                          : isReachable || isBoss
                            ? 'bg-[#f4e6ca]/96 text-[#241409] border border-[#6e4b28]/80'
                            : 'bg-[#ecdab7]/88 text-[#47301b] border border-[#755331]/45 group-hover:bg-[#f4e6ca]'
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
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#1f1208]"
                    style={{
                      backgroundColor: NODE_META[previewNode.type].bg,
                      boxShadow: `inset 0 0 0 1.5px ${NODE_META[previewNode.type].color}, 2px 3px 0 rgba(32,16,6,0.45)`,
                    }}
                  >
                    <HandInkedNodeGlyph
                      type={previewNode.type}
                      combatRule={previewNode.combatRule}
                      color={NODE_META[previewNode.type].color}
                      sizeClass="h-6 w-6"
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
