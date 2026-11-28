import { GUARD_BASE_BONUS, INITIAL_LIVES, RALLY_MAX_STACKS_BASE } from './constants';
import {
  AugmentId,
  CurseId,
  MetaState,
  RelicId,
  RoguelikeAugment,
  RunModifiers,
} from './types';

export const AUGMENT_CATALOG: RoguelikeAugment[] = [
  {
    id: 'iron_bastion',
    name: '铁壁格挡架势',
    rarity: 'common',
    summary: '盾反结束后额外维持 1.3 秒举盾格挡姿态，抵消弹幕伤害，且盾反冷却缩减 15%。',
    accent: '#b08954',
    maxStacks: 2,
  },
  {
    id: 'counter_guard',
    name: '反击重盾震波',
    rarity: 'rare',
    summary: '成功格挡或盾反敌方弹幕时，释放一道反击剑气并使下一次击球伤害 +2。',
    accent: '#e09f3e',
    maxStacks: 1,
  },
  {
    id: 'thorns_bulwark',
    name: '荆棘守望战甲',
    rarity: 'epic',
    summary: '未主动举盾时仍有 35% 概率自动格挡敌方伤害（每层叠加至多 65%）。',
    accent: '#4ea885',
    maxStacks: 2,
  },
  {
    id: 'momentum_master',
    name: '乘风蓄势连击',
    rarity: 'rare',
    summary: '连续接球蓄势上限 +4 层，且每次接球即可使球体额外增伤（更快、更强、更猛）。',
    accent: '#d9534f',
    maxStacks: 2,
  },
  {
    id: 'twin_split',
    name: '双子星矩阵',
    rarity: 'rare',
    summary: '每场战斗开局额外多发 1 枚破魔光球，大幅提升清阵效率。',
    accent: '#5b9bd5',
    maxStacks: 3,
  },
  {
    id: 'pierce_matrix',
    name: '虚空贯通核心',
    rarity: 'epic',
    summary: '光球可直接贯穿剩余 1 点血量的石砖而无需反弹，横扫密集阵型。',
    accent: '#d9534f',
    maxStacks: 1,
  },
  {
    id: 'volatile_shards',
    name: '爆裂熔岩符文',
    rarity: 'rare',
    summary: '每击碎 4 次目标自动触发一次范围炎爆，波及周围石砖与怪物。',
    accent: '#e09f3e',
    maxStacks: 2,
  },
  {
    id: 'magnetic_rails',
    name: '狂食铁胃扩翼',
    rarity: 'common',
    summary: '战士基础体格 +18%，并强力磁吸周边掉落的鸡腿与战场道具。',
    accent: '#4ea885',
    maxStacks: 3,
  },
  {
    id: 'plasma_capacitor',
    name: '连弩战技精通',
    rarity: 'common',
    summary: '道具（含鸡腿）持续时间 +35%，点击剑气与连弩射速加快 28%。',
    accent: '#d9534f',
    maxStacks: 3,
  },
  {
    id: 'crit_prism',
    name: '破甲暴击铭文',
    rarity: 'rare',
    summary: '对重甲砖块、守卫怪物与 Boss 造成双倍暴击伤害的概率 +25%。',
    accent: '#e09f3e',
    maxStacks: 3,
  },
  {
    id: 'aegis_recharge',
    name: '玄岩底盾阵列',
    rarity: 'common',
    summary: '每场战斗开局激活 10 秒底部拦截光盾，防止漏球触发诅咒。',
    accent: '#9d6bc9',
    maxStacks: 3,
  },
  {
    id: 'hyper_velocity',
    name: '超频动能推进',
    rarity: 'common',
    summary: '光球基础飞行速度 +12%，全局得分倍率提升 25%。',
    accent: '#63b3ed',
    maxStacks: 3,
  },
  {
    id: 'ricochet_overdrive',
    name: '连击共鸣增幅',
    rarity: 'common',
    summary: '每次连续弹射的连击得分增幅提高 40%。',
    accent: '#c084fc',
    maxStacks: 3,
  },
  {
    id: 'repair_core',
    name: '圣火战甲修补',
    rarity: 'common',
    summary: '立即恢复 1 点战士生命值，并额外获得 40 金币。',
    accent: '#4ea885',
    maxStacks: 5,
  },
];

export const AUGMENT_MAP: Record<AugmentId, RoguelikeAugment> = Object.fromEntries(
  AUGMENT_CATALOG.map((aug) => [aug.id, aug])
) as Record<AugmentId, RoguelikeAugment>;

export function rollAugmentChoices(
  activeAugments: Partial<Record<AugmentId, number>>,
  count = 3,
  rand: () => number = Math.random
): RoguelikeAugment[] {
  const eligible = AUGMENT_CATALOG.filter((aug) => {
    const current = activeAugments[aug.id] ?? 0;
    return current < aug.maxStacks;
  });

  const pool = [...eligible];
  const picked: RoguelikeAugment[] = [];

  while (picked.length < count && pool.length > 0) {
    let totalWeight = 0;
    const weights = pool.map((aug) => {
      const w = aug.rarity === 'common' ? 3 : aug.rarity === 'rare' ? 2 : 1.1;
      totalWeight += w;
      return w;
    });

    let roll = rand() * totalWeight;
    let chosenIdx = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        chosenIdx = i;
        break;
      }
    }

    picked.push(pool[chosenIdx]);
    pool.splice(chosenIdx, 1);
  }

  return picked;
}

export function computeRunModifiers(
  activeAugments: Partial<Record<AugmentId, number>>,
  meta: MetaState,
  activeRelics: RelicId[] = [],
  forgeBonusDamage = 0,
  activeCurses: CurseId[] = []
): RunModifiers {
  const hullLv = meta.upgrades.hull_plating ?? 0;
  const chassisLv = meta.upgrades.magnetic_chassis ?? 0;
  const fluxLv = meta.upgrades.flux_capacitor ?? 0;
  const reactorLv = meta.upgrades.reactor_core ?? 0;
  const shardLv = meta.upgrades.shard_harvester ?? 0;
  const aegisLv = meta.upgrades.aegis_startup ?? 0;

  const twinStacks = activeAugments.twin_split ?? 0;
  const pierceStacks = activeAugments.pierce_matrix ?? 0;
  const volatileStacks = activeAugments.volatile_shards ?? 0;
  const magnetStacks = activeAugments.magnetic_rails ?? 0;
  const plasmaStacks = activeAugments.plasma_capacitor ?? 0;
  const critStacks = activeAugments.crit_prism ?? 0;
  const aegisStacks = activeAugments.aegis_recharge ?? 0;
  const hyperStacks = activeAugments.hyper_velocity ?? 0;
  const comboStacks = activeAugments.ricochet_overdrive ?? 0;
  const bastionStacks = activeAugments.iron_bastion ?? 0;
  const counterStacks = activeAugments.counter_guard ?? 0;
  const thornsStacks = activeAugments.thorns_bulwark ?? 0;
  const momentumStacks = activeAugments.momentum_master ?? 0;

  const hasRelic = (id: RelicId) => activeRelics.includes(id);
  const countCurse = (id: CurseId) => activeCurses.filter((c) => c === id).length;

  const leadBoots = countCurse('lead_boots');
  const fragileArmor = countCurse('fragile_armor');
  const frenzyEnemies = countCurse('frenzy_enemies');
  const greedyTax = countCurse('greedy_tax');
  const heavyAtmosphere = countCurse('heavy_atmosphere');

  return {
    startingLives: INITIAL_LIVES + (hullLv >= 2 ? 1 : 0) + (hullLv >= 4 ? 1 : 0),
    paddleWidthScale: 1 + chassisLv * 0.08 + magnetStacks * 0.18,
    moveSpeedScale: Math.max(0.55, Math.pow(0.85, leadBoots)),
    ballSpeedScale: 1 + hyperStacks * 0.12,
    scoreMultiplier: 1 + reactorLv * 0.15 + hyperStacks * 0.25,
    extraStageBalls: twinStacks + (hasRelic('twin_satellites') ? 1 : 0),
    pierceStandard: pierceStacks > 0,
    powerUpDropBonus: fluxLv * 0.04,
    powerUpDurationScale: 1 + fluxLv * 0.12 + plasmaStacks * 0.35 + (hasRelic('star_compass') ? 0.25 : 0),
    laserCooldownScale: Math.pow(0.72, plasmaStacks),
    // Normal / laser attack stays intentionally light (1 base; reactor Lv4 & arcane_cell add +1)
    laserDamage: 1 + (reactorLv >= 4 ? 1 : 0) + (hasRelic('arcane_cell') ? 1 : 0),
    volatileInterval: volatileStacks === 0 ? 0 : volatileStacks === 1 ? 4 : 2,
    magnetStrength: magnetStacks * 190 + (hasRelic('star_compass') ? 210 : 0),
    critChance: Math.min(0.75, critStacks * 0.25),
    stageShieldSeconds:
      (aegisLv > 0 ? 4 + aegisLv * 3 : 0) + aegisStacks * 10 + (hasRelic('bronze_mirror') ? 12 : 0),
    comboStepBonus: 0.15 + comboStacks * 0.06,
    shardMultiplier: 1 + shardLv * 0.2,
    parryCooldownScale:
      (hasRelic('bronze_mirror') ? 0.7 : 1) *
      (hasRelic('arcane_cell') ? 0.75 : 1) *
      Math.pow(0.85, bastionStacks) *
      Math.pow(1.2, heavyAtmosphere),
    dashCooldownScale:
      (hasRelic('arcane_cell') ? 0.75 : 1) * Math.pow(1.2, heavyAtmosphere),
    chargedBonusDamage: 2 + (hasRelic('shatter_maul') ? 2 : 0) + forgeBonusDamage,
    shopDiscount: hasRelic('guild_seal') ? 0.75 : 1,
    goldBonusScale: (hasRelic('twin_satellites') ? 1.3 : 1) * Math.pow(0.75, greedyTax),
    guardDurationBonus: GUARD_BASE_BONUS + bastionStacks * 1.3,
    counterWaveOnBlock: counterStacks > 0,
    autoBlockChance: Math.min(0.65, thornsStacks === 0 ? 0 : thornsStacks === 1 ? 0.35 : 0.65),
    maxRallyStacks: RALLY_MAX_STACKS_BASE + momentumStacks * 4,
    rallyDamageInterval: momentumStacks > 0 ? 1 : 2,
    enemyAttackCadenceScale: Math.max(0.55, Math.pow(0.8, frenzyEnemies)),
    fragileStunChance: Math.min(0.85, fragileArmor * 0.4),
  };
}
