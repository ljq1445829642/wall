import { getCalamityConfig } from './calamity';
import { GUARD_BASE_BONUS, INITIAL_LIVES, RALLY_MAX_STACKS_BASE } from './constants';
import { HERO_MAP } from './heroes';
import {
  AugmentId,
  AugmentRarity,
  CurseId,
  HeroId,
  MetaState,
  RelicId,
  RoguelikeAugment,
  RunModifiers,
} from './types';

export const RARITY_META: Record<
  AugmentRarity,
  { label: string; color: string; border: string; bg: string }
> = {
  white: {
    label: '凡纹',
    color: '#e5bd77',
    border: 'rgba(229, 189, 119, 0.44)',
    bg: '#19150f',
  },
  green: {
    label: '精良',
    color: '#5fb88a',
    border: 'rgba(95, 184, 138, 0.42)',
    bg: '#111917',
  },
  blue: {
    label: '稀有',
    color: '#5ea4e0',
    border: 'rgba(94, 164, 224, 0.48)',
    bg: '#111722',
  },
  red: {
    label: '传说',
    color: '#de5b5b',
    border: 'rgba(222, 91, 91, 0.58)',
    bg: '#1c1215',
  },
};

export const AUGMENT_ARCHETYPE_META: Record<
  import('./types').AugmentArchetype,
  { zh: string; en: string; color: string }
> = {
  strike: { zh: '破甲重击', en: 'Heavy Strike', color: '#f0b65e' },
  defense: { zh: '铁壁守御', en: 'Bastion Guard', color: '#7cc49b' },
  arcane: { zh: '星弧连弩', en: 'Arcane Volley', color: '#7bbef2' },
  agile: { zh: '身法蓄势', en: 'Swift Tempo', color: '#d9a4eb' },
};

export function countOwnedArchetypeStacks(
  activeAugments: Partial<Record<AugmentId, number>>,
  archetype: import('./types').AugmentArchetype | undefined
): number {
  if (!archetype) return 0;
  let total = 0;
  for (const aug of AUGMENT_CATALOG) {
    if (aug.archetype === archetype) {
      total += activeAugments[aug.id] ?? 0;
    }
  }
  return total;
}

export const AUGMENT_CATALOG: RoguelikeAugment[] = [
  // 凡纹 (Bronze-Ivory - Common foundations)
  {
    id: 'magnetic_rails',
    name: '磁石护臂',
    rarity: 'white',
    archetype: 'defense',
    summary: '护壁加宽 16% · 吸附战利品',
    accent: '#e5bd77',
    maxStacks: 3,
  },
  {
    id: 'repair_core',
    name: '余烬愈伤',
    rarity: 'white',
    archetype: 'defense',
    summary: '恢复 1 点生命 · 金币 +40',
    accent: '#e5bd77',
    maxStacks: 5,
  },
  {
    id: 'hyper_velocity',
    name: '破风疾行',
    rarity: 'white',
    archetype: 'agile',
    summary: '球速 +10% · 活动域扩大 · 战绩 +25%',
    accent: '#e5bd77',
    maxStacks: 3,
  },
  {
    id: 'ricochet_overdrive',
    name: '连击共鸣',
    rarity: 'white',
    archetype: 'arcane',
    summary: '连击得分增幅 +40%',
    accent: '#e5bd77',
    maxStacks: 3,
  },
  {
    id: 'aegis_recharge',
    name: '玄岩底盾',
    rarity: 'white',
    archetype: 'defense',
    summary: '开局附带 10 秒底盾',
    accent: '#e5bd77',
    maxStacks: 3,
  },

  // 精良 (Green - Uncommon tactical upgrades)
  {
    id: 'swift_charge',
    name: '凝神蓄力',
    rarity: 'green',
    archetype: 'agile',
    summary: '蓄力 +35% · 挥剑判定延长',
    accent: '#5fb88a',
    maxStacks: 2,
  },
  {
    id: 'iron_bastion',
    name: '铁壁架势',
    rarity: 'green',
    archetype: 'defense',
    summary: '格挡 +1.3 秒 · 盾反冷却 -15%',
    accent: '#5fb88a',
    maxStacks: 2,
  },
  {
    id: 'plasma_capacitor',
    name: '连弩精通',
    rarity: 'green',
    archetype: 'arcane',
    summary: '连弩掉落时长 +35% · 冷却 -28%',
    accent: '#5fb88a',
    maxStacks: 3,
  },
  {
    id: 'momentum_master',
    name: '乘风蓄势',
    rarity: 'green',
    archetype: 'agile',
    summary: '蓄势上限 +4 层 · 活动域扩大',
    accent: '#5fb88a',
    maxStacks: 2,
  },

  // 稀有 (Blue - Rare build definers)
  {
    id: 'crit_prism',
    name: '破甲暴击',
    rarity: 'blue',
    archetype: 'strike',
    summary: '暴击率 +25%（双倍伤害）',
    accent: '#5ea4e0',
    maxStacks: 3,
  },
  {
    id: 'volatile_shards',
    name: '爆裂符文',
    rarity: 'blue',
    archetype: 'strike',
    summary: '每碎 4 块目标触发范围炎爆',
    accent: '#5ea4e0',
    maxStacks: 2,
  },
  {
    id: 'counter_guard',
    name: '反击重盾',
    rarity: 'blue',
    archetype: 'defense',
    summary: '格挡或盾反释出剑气 · 下击 +2 伤',
    accent: '#5ea4e0',
    maxStacks: 1,
  },
  {
    id: 'twin_split',
    name: '分星双影',
    rarity: 'blue',
    archetype: 'arcane',
    summary: '开局额外多发 1 颗星核',
    accent: '#5ea4e0',
    maxStacks: 2,
  },

  // 传说 (Red - Legendary apex powers)
  {
    id: 'crimson_cleave',
    name: '红莲剑意',
    rarity: 'red',
    archetype: 'strike',
    summary: '满蓄必碎钢铁并引爆烈焰震波',
    accent: '#de5b5b',
    maxStacks: 1,
  },
  {
    id: 'pierce_matrix',
    name: '穿星之锋',
    rarity: 'red',
    archetype: 'strike',
    summary: '星核击碎残血砖块后直接贯穿',
    accent: '#de5b5b',
    maxStacks: 1,
  },
  {
    id: 'thorns_bulwark',
    name: '荆棘战甲',
    rarity: 'red',
    archetype: 'defense',
    summary: '受击时 35% 几率自动挡反',
    accent: '#de5b5b',
    maxStacks: 2,
  },
];

export const AUGMENT_MAP: Record<AugmentId, RoguelikeAugment> = Object.fromEntries(
  AUGMENT_CATALOG.map((aug) => [aug.id, aug])
) as Record<AugmentId, RoguelikeAugment>;

const RARITY_WEIGHT_NORMAL: Record<AugmentRarity, number> = {
  white: 4.2,
  green: 3.0,
  blue: 1.7,
  red: 0.7,
};

const RARITY_WEIGHT_ELITE: Record<AugmentRarity, number> = {
  white: 1.6,
  green: 2.6,
  blue: 3.2,
  red: 1.8,
};

export function rollAugmentChoices(
  activeAugments: Partial<Record<AugmentId, number>>,
  count = 3,
  rand: () => number = Math.random,
  boostHighRarity = false
): RoguelikeAugment[] {
  const eligible = AUGMENT_CATALOG.filter((aug) => {
    const current = activeAugments[aug.id] ?? 0;
    return current < aug.maxStacks;
  });

  const pool = [...eligible];
  const picked: RoguelikeAugment[] = [];
  const weightTable = boostHighRarity ? RARITY_WEIGHT_ELITE : RARITY_WEIGHT_NORMAL;

  if (boostHighRarity && pool.length > 0) {
    const highTier = pool.filter((a) => a.rarity === 'blue' || a.rarity === 'red');
    if (highTier.length > 0) {
      const guaranteed = highTier[Math.floor(rand() * highTier.length)];
      picked.push(guaranteed);
      const rmIdx = pool.findIndex((a) => a.id === guaranteed.id);
      if (rmIdx >= 0) pool.splice(rmIdx, 1);
    }
  }

  while (picked.length < count && pool.length > 0) {
    let totalWeight = 0;
    const weights = pool.map((aug) => {
      const w = weightTable[aug.rarity];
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
  activeCurses: CurseId[] = [],
  heroId: HeroId = 'vanguard',
  calamityLevel = 0
): RunModifiers {
  const hero = HERO_MAP[heroId] ?? HERO_MAP.vanguard;
  const calamity = getCalamityConfig(calamityLevel);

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
  const swiftChargeStacks = activeAugments.swift_charge ?? 0;
  const crimsonCleaveStacks = activeAugments.crimson_cleave ?? 0;

  const hasRelic = (id: RelicId) => activeRelics.includes(id);
  const countCurse = (id: CurseId) => activeCurses.filter((c) => c === id).length;

  const leadBoots = countCurse('lead_boots');
  const fragileArmor = countCurse('fragile_armor');
  const frenzyEnemies = countCurse('frenzy_enemies');
  const greedyTax = countCurse('greedy_tax');
  const heavyAtmosphere = countCurse('heavy_atmosphere');

  const metaLivesBonus = (hullLv >= 2 ? 1 : 0) + (hullLv >= 4 ? 1 : 0);

  return {
    startingLives: (hero.startingLives || INITIAL_LIVES) + metaLivesBonus,
    paddleWidthScale: (1 + chassisLv * 0.08 + magnetStacks * 0.16) * hero.widthScale,
    moveSpeedScale: Math.max(0.55, Math.pow(0.85, leadBoots) * hero.moveSpeedScale),
    ballSpeedScale: (1 + hyperStacks * 0.1) * hero.ballSpeedScale,
    scoreMultiplier: 1 + reactorLv * 0.15 + hyperStacks * 0.25,
    extraStageBalls: twinStacks + (hasRelic('twin_satellites') ? 1 : 0),
    pierceStandard: pierceStacks > 0,
    powerUpDropBonus: fluxLv * 0.04,
    powerUpDurationScale: 1 + fluxLv * 0.12 + plasmaStacks * 0.35 + (hasRelic('star_compass') ? 0.25 : 0),
    laserCooldownScale: Math.pow(0.72, plasmaStacks),
    laserDamage: 1 + (reactorLv >= 4 ? 1 : 0) + (hasRelic('arcane_cell') ? 1 : 0),
    volatileInterval: volatileStacks === 0 ? 0 : volatileStacks === 1 ? 4 : 2,
    magnetStrength: magnetStacks * 190 + (hasRelic('star_compass') ? 210 : 0),
    critChance: Math.min(0.75, critStacks * 0.25),
    stageShieldSeconds:
      hero.startingShieldSeconds +
      (aegisLv > 0 ? 4 + aegisLv * 3 : 0) +
      aegisStacks * 10 +
      (hasRelic('bronze_mirror') ? 12 : 0),
    comboStepBonus: 0.15 + comboStacks * 0.06,
    shardMultiplier: (1 + shardLv * 0.2) * calamity.shardMultiplier,
    parryCooldownScale:
      (hasRelic('bronze_mirror') ? 0.7 : 1) *
      (hasRelic('arcane_cell') ? 0.75 : 1) *
      Math.pow(0.85, bastionStacks) *
      Math.pow(1.2, heavyAtmosphere),
    dashCooldownScale:
      hero.dashCooldownScale *
      (hasRelic('arcane_cell') ? 0.75 : 1) *
      Math.pow(1.2, heavyAtmosphere),
    chargedBonusDamage: 2 + hero.baseStrikeDamageBonus + (hasRelic('shatter_maul') ? 2 : 0) + forgeBonusDamage,
    shopDiscount: hasRelic('guild_seal') ? 0.75 : 1,
    goldBonusScale: (hasRelic('twin_satellites') ? 1.3 : 1) * Math.pow(0.75, greedyTax),
    guardDurationBonus: GUARD_BASE_BONUS + hero.parryWindowBonus + bastionStacks * 1.3,
    counterWaveOnBlock: counterStacks > 0,
    autoBlockChance: Math.min(0.65, thornsStacks === 0 ? 0 : thornsStacks === 1 ? 0.35 : 0.65),
    maxRallyStacks: RALLY_MAX_STACKS_BASE + momentumStacks * 4,
    rallyDamageInterval: momentumStacks > 0 ? 1 : 2,
    enemyAttackCadenceScale: Math.max(0.45, Math.pow(0.8, frenzyEnemies) * calamity.enemyCadenceScale),
    fragileStunChance: Math.min(0.85, fragileArmor * 0.4),
    chargeSpeedScale: hero.chargeSpeedScale * (1 + swiftChargeStacks * 0.35),
    swingWindowBonus: swiftChargeStacks * 0.06,
    strikeDamageBonus: hero.baseStrikeDamageBonus,
    crimsonCleave: crimsonCleaveStacks > 0,
    moveRangeForwardBonus:
      hero.moveRangeForwardBonus +
      hyperStacks * 35 +
      momentumStacks * 30 +
      swiftChargeStacks * 25 +
      (hasRelic('star_compass') ? 40 : 0) -
      leadBoots * 60 -
      heavyAtmosphere * 35 -
      calamity.moveRangeForwardPenalty,
    moveRangeSideBonus:
      hero.moveRangeSideBonus +
      hyperStacks * 25 +
      momentumStacks * 20 +
      bastionStacks * 25 +
      (hasRelic('star_compass') ? 30 : 0) -
      leadBoots * 45 -
      heavyAtmosphere * 25 -
      calamity.moveRangeSidePenalty,
    enemyProjSpeedScale: calamity.enemyProjSpeedScale,
    calamityLevel: calamity.level,
  };
}

export function computeRunRankAndBonus(
  score: number,
  stage: number,
  outcome: 'none' | 'victory' | 'defeat'
): { rank: 'S' | 'A' | 'B' | 'C'; scoreBonusShards: number } {
  const safeScore = Math.max(0, Math.floor(score));
  const scoreBonusShards = Math.floor(safeScore / 450);

  let rank: 'S' | 'A' | 'B' | 'C' = 'C';
  if (outcome === 'victory' && (safeScore >= 9000 || stage >= 8)) {
    rank = 'S';
  } else if (outcome === 'victory' || safeScore >= 6500 || stage >= 6) {
    rank = 'A';
  } else if (safeScore >= 2600 || stage >= 3) {
    rank = 'B';
  }

  return { rank, scoreBonusShards };
}

