import React, { useEffect, useMemo, useState } from 'react';
import {
  Compass,
  Flame,
  HelpCircle,
  ShoppingBag,
  Skull,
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

const NODE_STYLE: Record<MapNodeType, { label: string; color: string }> = {
  combat: { label: '战斗', color: '#719ac7' },
  elite: { label: '精英', color: '#c9625d' },
  event: { label: '奇遇', color: '#987eb8' },
  campfire: { label: '营地', color: '#d19a47' },
  shop: { label: '黑市', color: '#63a384' },
  boss: { label: '领主', color: '#d97757' },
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
  const currentStep = Math.min(expeditionMap.rows, (expeditionMap.completedNodeIds.length || 0) + 1);

  return (
    <div
      data-testid="expedition-map"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0d12]/90 p-3 sm:p-5 overflow-y-auto"
    >
      <div className="flex w-full max-w-4xl flex-col gap-3 rounded border border-white/10 bg-[#13161f] p-4 sm:p-5 shadow-2xl">
        {/* Clean compact top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <Compass className="h-4 w-4 text-[#c99345]" />
            <h2 className="font-display text-lg font-bold tracking-wider text-[#e5e0d5]">
              渊墟星图
            </h2>
            <span className="text-xs text-[#8c919e] tabular-nums">
              {currentStep} / {expeditionMap.rows} 阶
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums text-[#a4a8b3]">
            <span>
              生命 <strong className="text-[#e5e0d5] font-semibold">{hud.lives}/{hud.maxLives}</strong>
            </span>
            <span>
              金币 <strong data-testid="map-gold" className="text-[#d19a47] font-semibold">{hud.gold}</strong>
            </span>
            <span>
              得分 <strong className="text-[#e5e0d5] font-semibold">{hud.score.toLocaleString()}</strong>
            </span>
            <button
              type="button"
              onClick={onOpenArmory}
              className="rounded border border-white/15 bg-[#191d28] px-2.5 py-1 text-[#d8d2c5] transition-colors hover:border-[#c99345]/60"
            >
              工坊 · {hud.totalShards}
            </button>
            <button
              type="button"
              onClick={onQuitToTitle}
              className="rounded border border-white/10 px-2.5 py-1 text-[#8c919e] transition-colors hover:text-[#e5e0d5]"
            >
              撤回
            </button>
          </div>
        </div>

        {/* Spire Graph + Minimal Node Card */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8 relative h-[410px] sm:h-[440px] rounded border border-white/10 bg-[#0d1017] overflow-hidden">
            <div
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 50% 15%, rgba(201,147,69,0.14) 0%, transparent 55%)',
              }}
            />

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
                  const isTraversed =
                    completedSet.has(node.id) &&
                    (completedSet.has(nextId) || expeditionMap.currentNodeId === nextId);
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
                      stroke={isTraversed ? '#c99345' : isActiveBranch ? '#8c919e' : '#252a36'}
                      strokeWidth={isActiveBranch || isTraversed ? 0.75 : 0.45}
                      strokeDasharray={isActiveBranch ? '1.6 1.4' : undefined}
                      opacity={isTraversed || isActiveBranch ? 0.9 : 0.55}
                    />
                  );
                });
              })}
            </svg>

            {expeditionMap.nodes.map((node) => {
              const pos = nodePositions.get(node.id);
              if (!pos) return null;
              const style = NODE_STYLE[node.type];
              const isReachable = reachableIds.includes(node.id);
              const isCompleted = completedSet.has(node.id);
              const isSelected = previewNode?.id === node.id;
              const shortLabel =
                node.combatRule === 'siege'
                  ? '压境'
                  : node.combatRule === 'tetris'
                    ? '方块'
                    : node.type === 'boss'
                      ? '渊墟巨像'
                      : style.label;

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
                  className={`absolute flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-left transition-all duration-150 bg-[#151822] ${
                    isSelected
                      ? 'ring-1 ring-[#d19a47] border-[#d19a47] z-20 scale-105'
                      : isReachable
                        ? 'border-white/25 z-10 hover:border-[#d19a47]/80 hover:scale-105'
                        : isCompleted
                          ? 'border-[#c99345]/35 opacity-55'
                          : 'border-white/5 opacity-40 hover:opacity-75'
                  }`}
                >
                  <span style={{ color: style.color }}>{renderNodeIcon(node.type, 'h-3.5 w-3.5')}</span>
                  <span className="text-[11px] font-medium whitespace-nowrap text-[#e5e0d5]">
                    {shortLabel}
                  </span>
                  {isCompleted && (
                    <span className="text-[10px] text-[#c99345]" aria-label="已完成">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right: Clean concise Node Card + Inventory Chips */}
          <div className="lg:col-span-4 flex flex-col justify-between gap-3">
            {previewNode && (
              <div className="rounded border border-white/10 bg-[#0d1017] p-4">
                <div className="flex items-center justify-between text-xs text-[#8c919e]">
                  <span style={{ color: NODE_STYLE[previewNode.type].color }}>
                    第 {previewNode.row + 1} 层 · {previewNode.hazardTag}
                  </span>
                </div>

                <h3 className="mt-2 font-display text-lg font-bold text-[#e5e0d5]">
                  {previewNode.title}
                </h3>
                <p className="mt-1 text-xs text-[#959aa6]">{previewNode.subtitle}</p>

                <div className="mt-5">
                  {isPreviewReachable ? (
                    <button
                      type="button"
                      data-enter-node={previewNode.id}
                      onClick={() => onSelectNode(previewNode.id)}
                      className="w-full rounded bg-[#c99345] px-4 py-2.5 text-sm font-bold tracking-wider text-[#111318] transition-colors hover:bg-[#d8a557]"
                    >
                      进入节点
                    </button>
                  ) : completedSet.has(previewNode.id) ? (
                    <div className="rounded border border-white/5 py-2 text-center text-xs text-[#6f7584]">
                      已通关
                    </div>
                  ) : (
                    <div className="rounded border border-white/5 py-2 text-center text-xs text-[#6f7584]">
                      请先选择前置路径
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Compact Owned Relics / Augments / Curses */}
            <div className="flex-1 rounded border border-white/10 bg-[#0d1017] p-4">
              <div className="text-xs font-medium text-[#959aa6]">
                构筑 ({hud.activeRelics.length + activeAugList.length})
              </div>

              {hud.activeRelics.length === 0 && activeAugList.length === 0 && hud.activeCurses.length === 0 ? (
                <p className="mt-2 text-xs text-[#5d6370]">暂无遗物与秘术</p>
              ) : (
                <div className="mt-2.5 flex flex-wrap gap-1.5 max-h-[180px] overflow-y-auto">
                  {hud.activeRelics.map((relicId) => {
                    const r = RELIC_MAP[relicId];
                    if (!r) return null;
                    return (
                      <span
                        key={relicId}
                        title={`${r.name}：${r.summary}`}
                        className="rounded border border-white/10 bg-[#151822] px-2 py-1 text-[11px] text-[#d19a47]"
                      >
                        {r.name}
                      </span>
                    );
                  })}
                  {activeAugList.map(([id, count]) => {
                    const aug = AUGMENT_MAP[id];
                    if (!aug) return null;
                    return (
                      <span
                        key={id}
                        title={`${aug.name}：${aug.summary}`}
                        className="rounded border border-white/10 bg-[#151822] px-2 py-1 text-[11px] text-[#cfd3dc]"
                      >
                        {aug.name}
                        {count > 1 ? ` ×${count}` : ''}
                      </span>
                    );
                  })}
                  {hud.activeCurses.map((cid, idx) => {
                    const curse = CURSE_MAP[cid];
                    if (!curse) return null;
                    return (
                      <span
                        key={`${cid}-${idx}`}
                        title={`${curse.name}：${curse.summary}`}
                        className="rounded border border-[#c9625d]/30 bg-[#1c1316] px-2 py-1 text-[11px] text-[#d97772]"
                      >
                        {curse.name}
                      </span>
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
