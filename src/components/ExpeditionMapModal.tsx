import React, { useEffect, useMemo, useState } from 'react';
import {
  Compass,
  Flame,
  HelpCircle,
  Shield,
  ShoppingBag,
  Skull,
  Sparkles,
  Swords,
  Crown,
} from 'lucide-react';
import { CURSE_MAP } from '../game/curses';
import { getReachableNodeIds } from '../game/map';
import { RELIC_MAP } from '../game/relics';
import { AUGMENT_MAP } from '../game/roguelike';
import { AugmentId, ExpeditionMap, HudSnapshot, MapNode, MapNodeType } from '../game/types';

interface ExpeditionMapModalProps {
  hud: HudSnapshot;
  expeditionMap: ExpeditionMap;
  onSelectNode: (nodeId: string) => void;
  onOpenArmory: () => void;
  onQuitToTitle: () => void;
}

const NODE_STYLE: Record<
  MapNodeType,
  { label: string; color: string; border: string; bg: string }
> = {
  combat: {
    label: '破阵战斗',
    color: '#5b9bd5',
    border: 'border-sky-500/60',
    bg: 'bg-[#121a28]',
  },
  elite: {
    label: '精英守卫',
    color: '#d9534f',
    border: 'border-rose-500/70',
    bg: 'bg-[#221318]',
  },
  event: {
    label: '未知奇遇',
    color: '#9d6bc9',
    border: 'border-violet-400/65',
    bg: 'bg-[#1b1526]',
  },
  campfire: {
    label: '星火营地',
    color: '#e09f3e',
    border: 'border-amber-500/70',
    bg: 'bg-[#211a11]',
  },
  shop: {
    label: '秘宝黑市',
    color: '#4ea885',
    border: 'border-emerald-500/65',
    bg: 'bg-[#12211b]',
  },
  boss: {
    label: '终极领主',
    color: '#e66745',
    border: 'border-orange-500/80',
    bg: 'bg-[#261412]',
  },
};

function renderNodeIcon(type: MapNodeType, className = 'h-4 w-4') {
  switch (type) {
    case 'combat':
      return <Swords className={className} />;
    case 'elite':
      return <Skull className={className} />;
    case 'event':
      return <HelpCircle className={className} />;
    case 'campfire':
      return <Flame className={className} />;
    case 'shop':
      return <ShoppingBag className={className} />;
    case 'boss':
      return <Crown className={className} />;
  }
}

function getNodePercentPos(node: MapNode, rowCount: number, nodesInRow: number): { x: number; y: number } {
  const xSlots = nodesInRow === 1 ? [50] : nodesInRow === 2 ? [33, 67] : [20, 50, 80];
  const x = xSlots[node.col] ?? 50;
  // Bottom-to-top progression (row 0 at bottom 90%, row 7 at top 10%)
  const y = 90 - (node.row / Math.max(1, rowCount - 1)) * 80;
  return { x, y };
}

export const ExpeditionMapModal: React.FC<ExpeditionMapModalProps> = ({
  hud,
  expeditionMap,
  onSelectNode,
  onOpenArmory,
  onQuitToTitle,
}) => {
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

  const rowCounts = useMemo(() => {
    const map = new Map<number, number>();
    for (const n of expeditionMap.nodes) {
      map.set(n.row, (map.get(n.row) ?? 0) + 1);
    }
    return map;
  }, [expeditionMap.nodes]);

  const nodePositions = useMemo(() => {
    const pos = new Map<string, { x: number; y: number }>();
    for (const n of expeditionMap.nodes) {
      pos.set(n.id, getNodePercentPos(n, expeditionMap.rows, rowCounts.get(n.row) ?? 1));
    }
    return pos;
  }, [expeditionMap.nodes, expeditionMap.rows, rowCounts]);

  const previewNode =
    expeditionMap.nodes.find((n) => n.id === previewId) ??
    expeditionMap.nodes.find((n) => reachableIds.includes(n.id)) ??
    expeditionMap.nodes[0];

  const isPreviewReachable = Boolean(previewNode && reachableIds.includes(previewNode.id));
  const activeAugList = Object.entries(hud.activeAugments) as Array<[AugmentId, number]>;

  return (
    <div
      data-testid="expedition-map"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0d14]/92 p-3 sm:p-5 overflow-y-auto"
    >
      <div className="flex w-full max-w-5xl flex-col gap-3 rounded-lg border border-amber-500/30 bg-[#10141f] p-4 sm:p-5 shadow-2xl">
        {/* Top Run Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <Compass className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-wide text-slate-50">
                渊墟远征路线图
              </h2>
              <p className="text-xs text-slate-400">
                第 {Math.min(expeditionMap.rows, (expeditionMap.completedNodeIds.length || 0) + 1)} /{' '}
                {expeditionMap.rows} 步 · 选择前置节点制定破阵与补给策略
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 font-mono text-xs tabular-nums">
            <div>
              <span className="text-slate-400">生命 </span>
              <span className="font-bold text-rose-300">
                {hud.lives}/{hud.maxLives}
              </span>
            </div>
            <div>
              <span className="text-slate-400">金币 </span>
              <span data-testid="map-gold" className="font-bold text-amber-300">
                {hud.gold}
              </span>
            </div>
            <div>
              <span className="text-slate-400">得分 </span>
              <span className="font-bold text-slate-100">{hud.score.toLocaleString()}</span>
            </div>
            {hud.forgeBonusDamage > 0 && (
              <div>
                <span className="text-slate-400">锻造 </span>
                <span className="font-bold text-orange-300">+{hud.forgeBonusDamage} 伤</span>
              </div>
            )}
            <button
              type="button"
              onClick={onOpenArmory}
              className="rounded border border-amber-500/40 bg-[#171c2b] px-2.5 py-1 text-amber-200 transition-colors hover:border-amber-400"
            >
              工坊 ({hud.totalShards} 星髓)
            </button>
            <button
              type="button"
              onClick={onQuitToTitle}
              className="rounded border border-slate-700 bg-transparent px-2.5 py-1 text-slate-300 transition-colors hover:border-slate-500 hover:text-slate-100"
            >
              撤回营地
            </button>
          </div>
        </div>

        {/* Main 2-Column Map + Tactical Briefing */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: Interactive Branching Spire Graph */}
          <div className="lg:col-span-7 relative h-[430px] sm:h-[470px] rounded-md border border-slate-800/90 bg-[#0b0e17] overflow-hidden">
            {/* Subtle stone grid texture background */}
            <div
              className="pointer-events-none absolute inset-0 opacity-25"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 50% 15%, rgba(224,159,62,0.14) 0%, transparent 55%), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
                backgroundSize: '100% 100%, 100% 60px',
              }}
            />

            {/* Connecting Paths SVG */}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              {expeditionMap.nodes.map((node) => {
                const from = nodePositions.get(node.id);
                if (!from) return null;
                return node.nextIds.map((nextId) => {
                  const to = nodePositions.get(nextId);
                  if (!to) return null;
                  const isTraversed = completedSet.has(node.id) && (completedSet.has(nextId) || expeditionMap.currentNodeId === nextId);
                  const isActiveBranch =
                    (expeditionMap.currentNodeId === node.id || !expeditionMap.currentNodeId) &&
                    reachableIds.includes(nextId);
                  return (
                    <line
                      key={`${node.id}-${nextId}`}
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke={isTraversed ? '#e09f3e' : isActiveBranch ? '#8ab4e8' : '#2a3347'}
                      strokeWidth={isActiveBranch || isTraversed ? 0.85 : 0.45}
                      strokeDasharray={isActiveBranch ? '1.8 1.4' : undefined}
                      opacity={isTraversed || isActiveBranch ? 0.95 : 0.6}
                    />
                  );
                });
              })}
            </svg>

            {/* Row indicator labels along left edge */}
            <div className="pointer-events-none absolute left-2.5 inset-y-0 flex flex-col justify-between py-6 text-[10px] font-mono text-slate-500">
              <span>终幕领主</span>
              <span>战前整备</span>
              <span>深层险境</span>
              <span>中段分岔</span>
              <span>远征起点</span>
            </div>

            {/* Clickable Map Nodes */}
            {expeditionMap.nodes.map((node) => {
              const pos = nodePositions.get(node.id);
              if (!pos) return null;
              const style = NODE_STYLE[node.type];
              const isReachable = reachableIds.includes(node.id);
              const isCompleted = completedSet.has(node.id);
              const isSelected = previewNode?.id === node.id;

              return (
                <button
                  key={node.id}
                  type="button"
                  data-node-id={node.id}
                  data-node-type={node.type}
                  data-reachable={isReachable ? 'true' : 'false'}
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
                    left: `${pos.x}%`,
                    top: `${pos.y}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className={`absolute flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-left transition-all duration-150 ${
                    style.bg
                  } ${
                    isSelected
                      ? 'ring-2 ring-amber-400 border-amber-300 z-20 scale-105'
                      : isReachable
                        ? `${style.border} z-10 hover:scale-105 shadow-[0_0_16px_rgba(224,159,62,0.22)]`
                        : isCompleted
                          ? 'border-amber-500/40 opacity-65'
                          : 'border-slate-800 opacity-50 hover:opacity-80'
                  }`}
                >
                  <span style={{ color: style.color }}>{renderNodeIcon(node.type, 'h-3.5 w-3.5')}</span>
                  <span className="text-[11px] font-semibold whitespace-nowrap text-slate-100">
                    {node.type === 'boss' ? '渊墟巨像' : style.label}
                  </span>
                  {isCompleted && (
                    <span className="text-[10px] font-mono text-amber-400" aria-label="已完成">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right: Node Tactical Intel & Owned Relics */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-3">
            {previewNode && (
              <div className="rounded-md border border-slate-800 bg-[#0b0e17] p-4">
                <div className="flex items-center justify-between gap-2 text-xs font-mono">
                  <span
                    className="font-bold"
                    style={{ color: NODE_STYLE[previewNode.type].color }}
                  >
                    第 {previewNode.row + 1} 层 · {NODE_STYLE[previewNode.type].label}
                  </span>
                  <span className="text-slate-400">{previewNode.hazardTag}</span>
                </div>

                <h3 className="mt-2 font-display text-xl font-bold text-slate-50">
                  {previewNode.title}
                </h3>
                <p className="mt-1 text-xs text-slate-300">{previewNode.subtitle}</p>

                <div className="mt-4 rounded border border-amber-500/25 bg-[#141925] p-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                    <Shield className="h-3.5 w-3.5" />
                    <span>破阵情报与应对策略</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                    {previewNode.tacticalTip}
                  </p>
                </div>

                <div className="mt-4">
                  {isPreviewReachable ? (
                    <button
                      type="button"
                      data-enter-node={previewNode.id}
                      onClick={() => onSelectNode(previewNode.id)}
                      className="w-full rounded-md bg-amber-400 px-4 py-2.5 font-display text-sm font-bold tracking-wider text-slate-950 transition-colors hover:bg-amber-300"
                    >
                      进入节点：{previewNode.title} →
                    </button>
                  ) : completedSet.has(previewNode.id) ? (
                    <div className="rounded border border-slate-800 px-3 py-2 text-center text-xs text-slate-400">
                      该区域已征服完成
                    </div>
                  ) : (
                    <div className="rounded border border-slate-800 px-3 py-2 text-center text-xs text-slate-400">
                      未与当前位置相连 · 请点击高亮虚线可达节点
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Owned Relics, Modules & Curses Summary */}
            <div className="flex-1 rounded-md border border-slate-800 bg-[#0b0e17] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                <span>
                  遗物 ({hud.activeRelics.length}) · 秘术 ({activeAugList.length})
                  {hud.activeCurses.length > 0 ? ` · 诅咒 (${hud.activeCurses.length})` : ''}
                </span>
              </div>

              {hud.activeRelics.length === 0 && activeAugList.length === 0 && hud.activeCurses.length === 0 ? (
                <p className="mt-2 text-xs leading-relaxed text-slate-500">
                  尚未携带遗物。击败精英守卫、探索未知奇遇或在黑市购买遗物，可构筑盾反格挡、连击蓄势或吸血续航流派。
                </p>
              ) : (
                <div className="mt-2.5 space-y-2 max-h-[155px] overflow-y-auto pr-1">
                  {hud.activeCurses.map((cid, idx) => {
                    const curse = CURSE_MAP[cid];
                    if (!curse) return null;
                    return (
                      <div key={`${cid}-${idx}`} className="border-b border-rose-950/70 pb-1.5 text-xs">
                        <span className="font-semibold text-rose-400">【诅咒·{curse.name}】</span>
                        <span className="text-slate-300"> {curse.summary}</span>
                      </div>
                    );
                  })}
                  {hud.activeRelics.map((relicId) => {
                    const r = RELIC_MAP[relicId];
                    if (!r) return null;
                    return (
                      <div key={relicId} className="border-b border-slate-800/70 pb-1.5 text-xs">
                        <span className="font-semibold" style={{ color: r.accent }}>
                          【{r.name}】
                        </span>
                        <span className="text-slate-300"> {r.summary}</span>
                      </div>
                    );
                  })}
                  {activeAugList.map(([id, count]) => {
                    const aug = AUGMENT_MAP[id];
                    if (!aug) return null;
                    return (
                      <div key={id} className="text-xs text-slate-300">
                        <span className="font-semibold" style={{ color: aug.accent }}>
                          {aug.name}
                          {count > 1 ? ` ×${count}` : ''}
                        </span>
                        <span className="text-slate-400"> · {aug.summary}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
