import { HeroDef, HeroId } from './types';

export const HERO_CATALOG: HeroDef[] = [
  {
    id: 'vanguard',
    name: '凯恩',
    title: '铁壁重剑士',
    startingLives: 5,
    widthScale: 1.14,
    moveSpeedScale: 0.96,
    chargeSpeedScale: 1.0,
    dashCooldownScale: 1.0,
    parryWindowBonus: 0.08,
    baseStrikeDamageBonus: 1,
    startingShieldSeconds: 0,
    ballSpeedScale: 1.0,
    moveRangeForwardBonus: -20,
    moveRangeSideBonus: 25,
    traitName: '重剑破钢',
    traitSummary: '5 生命 · 护壁 +14% · 横向防线较宽 · 挥击 +1 · 满蓄碎钢',
    accent: '#c99345',
    capeHex: 0x7c2321,
    trimHex: 0xbd9355,
    coreHex: 0xf4b653,
  },
  {
    id: 'duelist',
    name: '薇拉',
    title: '绯影双刃',
    startingLives: 4,
    widthScale: 0.96,
    moveSpeedScale: 1.2,
    chargeSpeedScale: 1.45,
    dashCooldownScale: 0.7,
    parryWindowBonus: 0,
    baseStrikeDamageBonus: 0,
    startingShieldSeconds: 0,
    ballSpeedScale: 1.04,
    moveRangeForwardBonus: 90,
    moveRangeSideBonus: 55,
    traitName: '瞬步连斩',
    traitSummary: '4 生命 · 移速 +20% · 活动域大增 · 蓄力 +45% · 3层暴击',
    accent: '#de5b5b',
    capeHex: 0x26483e,
    trimHex: 0xc24949,
    coreHex: 0xf87171,
  },
  {
    id: 'arcanist',
    name: '莱昂',
    title: '星辉魔导',
    startingLives: 4,
    widthScale: 1.02,
    moveSpeedScale: 1.02,
    chargeSpeedScale: 1.15,
    dashCooldownScale: 0.9,
    parryWindowBonus: 0.04,
    baseStrikeDamageBonus: 0,
    startingShieldSeconds: 10,
    ballSpeedScale: 0.93,
    moveRangeForwardBonus: 35,
    moveRangeSideBonus: 35,
    traitName: '星陨共鸣',
    traitSummary: '4 生命 · 开局 10s 底盾 · 活动域微扩 · 球速微缓 · 蓄力飞弹',
    accent: '#5ea4e0',
    capeHex: 0x253b63,
    trimHex: 0x9bb7db,
    coreHex: 0x60a5fa,
  },
];

export const HERO_MAP: Record<HeroId, HeroDef> = Object.fromEntries(
  HERO_CATALOG.map((hero) => [hero.id, hero])
) as Record<HeroId, HeroDef>;

export interface HeroDisplayCopy {
  name: string;
  title: string;
  traitName: string;
  traitSummary: string;
  domainLabel: string;
  signatureLabel: string;
}

const HERO_DISPLAY_EN: Record<HeroId, HeroDisplayCopy> = {
  vanguard: {
    name: 'Kael',
    title: 'Ironwall Greatsword',
    traitName: 'Bastion Breaker',
    traitSummary: '5 HP · +14% Guard Width · Wide Flank Line · +1 Strike · Armor-Break Charge',
    domainLabel: 'Wide Flank Line · Rear Anchor',
    signatureLabel: 'Full charge shatters armor plating',
  },
  duelist: {
    name: 'Vera',
    title: 'Crimson Twinblade',
    traitName: 'Blink Flurry',
    traitSummary: '4 HP · +20% Speed · Deep Forward Reach · +45% Charge · 3-Hit Crit',
    domainLabel: 'Deep Forward Reach · Agile Flanks',
    signatureLabel: 'Every 3rd strike deals guaranteed crit',
  },
  arcanist: {
    name: 'Leon',
    title: 'Astral Archmage',
    traitName: 'Starfall Resonance',
    traitSummary: '4 HP · 10s Floor Shield · Balanced Reach · Calm Ball Speed · Star Bolts',
    domainLabel: 'Expanded Mid-Court · Ward Anchor',
    signatureLabel: 'Charged swings launch twin star bolts',
  },
};

const HERO_DISPLAY_ZH_EXTRA: Record<HeroId, Pick<HeroDisplayCopy, 'domainLabel' | 'signatureLabel'>> = {
  vanguard: {
    domainLabel: '广域横防 · 稳守中后线',
    signatureLabel: '满蓄破甲一击，直接碎裂重甲防壁',
  },
  duelist: {
    domainLabel: '前压突进域大增 · 全场游走',
    signatureLabel: '连续第三次挥剑必定触发星辉暴击',
  },
  arcanist: {
    domainLabel: '全域微扩 · 开局自带 10s 底盾',
    signatureLabel: '满蓄挥击同步齐射双枚追踪星弹',
  },
};

export function getHeroDisplay(heroId: HeroId, lang: 'zh' | 'en'): HeroDisplayCopy {
  const hero = HERO_MAP[heroId] ?? HERO_CATALOG[0];
  if (lang === 'en') {
    return HERO_DISPLAY_EN[hero.id];
  }
  const extra = HERO_DISPLAY_ZH_EXTRA[hero.id];
  return {
    name: hero.name,
    title: hero.title,
    traitName: hero.traitName,
    traitSummary: hero.traitSummary,
    domainLabel: extra.domainLabel,
    signatureLabel: extra.signatureLabel,
  };
}
