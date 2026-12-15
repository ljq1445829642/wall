import { StorageLike } from './leaderboard';
import { AppLanguage } from './settings';
import { HeroId, HudSnapshot } from './types';

export const STORY_STORAGE_KEY = 'prism_breaker_story_v1';

export interface StoryBeat {
  id: string;
  chapterLabel: string;
  title: string;
  epigraph: string;
  paragraphs: string[];
  stamp: string;
}

export interface HeroStoryProfile {
  heroId: HeroId;
  epithet: string;
  origin: string;
  oath: string;
  chronicle: string;
}

export interface RegionChronicle {
  regionId: string;
  orderLabel: string;
  title: string;
  atmosphere: string;
  paragraphs: string[];
  bossId: string;
  bossName: string;
  bossTitle: string;
  bossTaunt: string;
  bossDefeatNote: string;
}

export interface EpilogueChronicle {
  title: string;
  subtitle: string;
  paragraphs: string[];
  sealText: string;
}

export interface StoryProgressState {
  seenPrologue: boolean;
  unlockedRegions: string[];
  defeatedBosses: string[];
  victories: number;
}

const ZH_PROLOGUE: StoryBeat = {
  id: 'prologue',
  chapterLabel: '星陨纪元 · 序章',
  title: '太初晶狱破封之夜',
  epigraph: '「星髓既裂，万阵苏醒；凡执兵而不退者，皆为破阵之人。」',
  paragraphs: [
    '千年前，观星圣殿以七重星髓古阵封印了沉眠于地脉深处的黑曜太初王庭。每逢星陨之夜，守阵星官便会敲响编钟，令晶壁吐息流光，镇住渊墟裂隙。',
    '直到三个月前，一道赤陨撕裂苍穹，正中灰烬外城的星碑。外环晶锁应声崩裂，逸散的星髓化作悬浮魔阵与冷冽弹雨，将昔日朝圣长道改写为层层杀局。',
    '圣殿钟声早已喑哑。如今踏入渊墟星图的，只剩背负各自誓约的三位破阵者——或以重盾格反渊潮，或借流刃踏破影廊，或以星弧穿贯千阵。前方八阶星阵尽头，王座正在暗火中等待来客。',
  ],
  stamp: '星史卷一',
};

const EN_PROLOGUE: StoryBeat = {
  id: 'prologue',
  chapterLabel: 'STARFALL ERA · PROLOGUE',
  title: 'Night the Prism Bastion Fractured',
  epigraph: '"When the astral core fractures, every seal awakens in wrath; only those who hold the line may shatter the throne."',
  paragraphs: [
    'A millennium ago, the Astral Observatory bound the obsidian court beneath seven concentric prism seals. On every starfall night, temple chimes resonated through crystal walls to keep the abyss asleep.',
    'Three moons past, a crimson meteor pierced the outer steles of the Ash Outskirts. Fractured star-shards animated dormant monoliths into hovering phalanxes and relentless hailstorms across the pilgrim road.',
    'The sanctuary bells have fallen silent. Only three oathbound Prism Breakers now descend into the Star Map—to deflect the abyssal tide, carve through shadow corridors, and shatter the sovereign waiting at the eighth tier.',
  ],
  stamp: 'FOLIO I',
};

const ZH_HERO_LORES: Record<HeroId, HeroStoryProfile> = {
  vanguard: {
    heroId: 'vanguard',
    epithet: '苍穹残卫 · 断钟重盾',
    origin: '星陨守望军第七盾阵幸存骑士',
    oath: '「阵前尚有一寸完石，便绝不放过一发流弹。」',
    chronicle:
      '赤陨坠落那夜，凯恩所在的外城钟楼在三息内倾颓。他从废墟中掘出半融的先祖玄铁护壁，将其改铸为可蓄震反冲的弧光重盾，只为寻回失落于渊墟深处的同袍铭牌。',
  },
  duelist: {
    heroId: 'duelist',
    epithet: '猩红契约 · 残影舞刃',
    origin: '无名刺客会最年轻的破阵剑使',
    oath: '「弹幕越密，步影越轻；破绽只在剑光折返的一瞬。」',
    chronicle:
      '薇拉并未向圣殿立誓，她接下的是城邦议会以百枚星髓悬赏的秘契。她惯以双锋削薄护壁换取鬼魅身法，在最窄的战线间贴壁抢攻，将敌阵弹雨视作借力折返的踏脚石。',
  },
  arcanist: {
    heroId: 'arcanist',
    epithet: '星象流亡者 · 矩光御者',
    origin: '观星高塔被逐出的阵律学者',
    oath: '「星阵既由几何铸成，便必有可被蓄力贯穿的轴线。」',
    chronicle:
      '莱昂曾预言星髓圣碑将因过载而崩解，却被长老会斥为异端逐出高塔。他携带着私录的秘术手札重返裂隙，用重型星弧护壁精准折射每一颗灵球，证明真理不在高阁而在阵前。',
  },
};

const EN_HERO_LORES: Record<HeroId, HeroStoryProfile> = {
  vanguard: {
    heroId: 'vanguard',
    epithet: 'Last Bulwark · Shattered Bell',
    origin: 'Sole surviving knight of the 7th Starfall Shieldwall',
    oath: '"So long as one stone holds behind my guard, no shard passes unchallenged."',
    chronicle:
      'When the crimson meteor leveled the outer belltower, Kael forged a melted ancestral iron girder into a resonant shock-shield and descended alone to recover his fallen legion’s tags.',
  },
  duelist: {
    heroId: 'duelist',
    epithet: 'Crimson Pact · Phantom Blade',
    origin: 'Swift blade envoy bound by astral guild contract',
    oath: '"The denser the storm, the lighter my step; every parry opens a lethal slit."',
    chronicle:
      'Vera swore no temple oath—she took a gilded guild writ paid in star shards. Trading shield breadth for razor-fast footwork, she turns every enemy volley into an improvised springboard.',
  },
  arcanist: {
    heroId: 'arcanist',
    epithet: 'Exiled Astronomer · Prism Architect',
    origin: 'Disavowed master of celestial prism geometry',
    oath: '"Whatever was sealed by geometry can be unmade by a clean charge angle."',
    chronicle:
      'Exiled for warning the Spire elders that the star-core was overpressured, Leon returned with contraband arcana folios to shatter the corrupted lattice with calibrated charged strikes.',
  },
};

const ZH_REGIONS: RegionChronicle[] = [
  {
    regionId: 'ash_outskirts',
    orderLabel: '第一幕 · 第 1–2 阶',
    title: '灰烬外城',
    atmosphere: '焦黑石阶上仍嵌着半截圣殿编钟，余烬随破空灵球在风中明灭。',
    paragraphs: [
      '外城昔日是观星学徒清晨诵读星表的长廊，如今整片石阵被赤陨熔成浮空残垣。最外围的巡逻晶傀并不懂得畏惧，它们只遵循三百年前的防卫密令，齐齐锁定踏入阵眼的来客。',
      '沿途黑市行商却趁乱支起了铜灯与木柜，在滚烫碎石间兜售遗失的星图圣物。',
    ],
    bossId: 'warden_ash',
    bossName: '灰烬石门守望者',
    bossTitle: '第一重晶锁 · 守门石傀',
    bossTaunt: '「止步，无印之人。外城灰烬不收留脆弱的剑鞘！」',
    bossDefeatNote: '石傀胸口的守望纹章裂作两半，通往幽影长廊的铁闸在灰烟中沉重开启。',
  },
  {
    regionId: 'shadow_cloister',
    orderLabel: '第二幕 · 第 3–4 阶',
    title: '幽影回廊',
    atmosphere: '蓝靛石柱折射出倒悬星影，风声掠过裂隙，宛如古代守阵人低语。',
    paragraphs: [
      '越过外城铁闸后，光线骤然沉暗。回廊两侧曾供奉历代破阵先贤的铜镜，如今却被深渊瘴气侵蚀为连环折光迷阵——晶块会在被击碎前悄然换位，黑曜飞矢亦从暗角交叉袭来。',
      '星火营地常在回廊转角燃起，唯有片刻篝火能驱散贴骨的寒霜与诅咒低吟。',
    ],
    bossId: 'mirror_specter',
    bossName: '蚀影镜灵 · 涅罗',
    bossTitle: '第二重晶锁 · 幻影织网者',
    bossTaunt: '「照见你自己的迟疑了吗？千面回廊之中，唯有幻影永恒。」',
    bossDefeatNote: '蚀影铜镜碎落成尘，一缕未被污染的星光垂落至下方的熔核台阶。',
  },
  {
    regionId: 'molten_sanctum',
    orderLabel: '第三幕 · 第 5–6 阶',
    title: '熔核圣殿',
    atmosphere: '地脉赤金浆流沿青铜水槽奔涌，每记重击都震落壁画金箔。',
    paragraphs: [
      '这里是当年铸造星髓护壁与符文灵球的古代冶炉。赤陨的余热唤醒了沉睡的铸阵祭坛，熔岩护甲包裹着高阶晶块，寻常轻击只能在表面迸出零星火花。',
      '唯有借蓄力重斩、精准盾反与连击破势，方能掀开这层滚烫铸甲。',
    ],
    bossId: 'forge_colossus',
    bossName: '熔炉巨像 · 卡尔萨斯',
    bossTitle: '第三重晶锁 · 熄火铸魂',
    bossTaunt: '「千年熔渣在我炉膛中翻涌——且让我看看你的护壁够不够熔！」',
    bossDefeatNote: '炉芯熄灭的一瞬，整座圣殿的水银钟齐声低鸣，露出最后一道直坠王座的星梯。',
  },
  {
    regionId: 'abyssal_throne',
    orderLabel: '终幕 · 第 7–8 阶',
    title: '渊墟王座',
    atmosphere: '穹顶彻底崩裂，碎星与紫金星云悬于头顶，黑曜巨像静候最终一击。',
    paragraphs: [
      '星图最深处已无昼夜之分。太初黑曜王庭的最后防线就在此地，渊墟巨像背负千重晶翼与不灭核心，每一次阵列变换都在重演星陨当日的灾劫。',
      '过往无数挑战者的折戟留在这片黑曜地砖上；今日，你的名字将被刻入荣光碑林，或是沉入尘埃。',
    ],
    bossId: 'abyssal_colossus',
    bossName: '渊墟巨像 · 太初星核',
    bossTitle: '终局领主 · 万阵主宰',
    bossTaunt: '「来吧，破阵者！若连这八阶星海都踏不碎，又凭何重定天序？」',
    bossDefeatNote: '巨像核心在满天星屑中轰然崩散，断裂七百年的观星圣殿编钟，终于再度响彻寰宇。',
  },
];

const EN_REGIONS: RegionChronicle[] = [
  {
    regionId: 'ash_outskirts',
    orderLabel: 'ACT I · TIERS 1–2',
    title: 'Ash Outskirts',
    atmosphere: 'Half-melted temple chimes line scorched pilgrim steps beneath drifting embers.',
    paragraphs: [
      'Once the sunlit promenade where initiates read the dawn star charts, the outskirts were fused by the crimson meteor into suspended ruins. Tireless crystal sentinels still lock onto every trespasser.',
      'Between cooling rubble, lantern-lit black-market merchants hawk recovered astral relics.',
    ],
    bossId: 'warden_ash',
    bossName: 'Ashen Gatewarden',
    bossTitle: 'First Seal · Basalt Sentinel',
    bossTaunt: '"Halt, unmarked traveler. These cinders suffer no brittle blade!"',
    bossDefeatNote: 'The sentinel’s sigil splits in two; bronze gates groan open into the cloister gloom.',
  },
  {
    regionId: 'shadow_cloister',
    orderLabel: 'ACT II · TIERS 3–4',
    title: 'Shadow Cloister',
    atmosphere: 'Indigo colonnades refract inverted starlight as cold drafts echo past whispers.',
    paragraphs: [
      'Beyond the outer gate, twilight swallows the hall. Ancient bronze mirrors honoring past Prism Breakers have darkened into shifting prism traps firing cross-corridor bolts.',
      'Only brief Starfire hearths along the bends can thaw frostbite and steady ragged breath.',
    ],
    bossId: 'mirror_specter',
    bossName: 'Nero, Mirror Specter',
    bossTitle: 'Second Seal · Weaver of Illusions',
    bossTaunt: '"See your hesitation in my glass? Within these mirrors, only phantoms endure."',
    bossDefeatNote: 'Shards of blackened bronze rain down, revealing the blazing descent to the Sanctum.',
  },
  {
    regionId: 'molten_sanctum',
    orderLabel: 'ACT III · TIERS 5–6',
    title: 'Molten Sanctum',
    atmosphere: 'Golden magma courses through bronze aqueducts as every heavy strike shakes ceiling foil.',
    paragraphs: [
      'Here stood the ancestral foundry that tempered astral bulwarks and runic orbs. Rekindled by meteor heat, ironclad monoliths shrug off glancing blows until cracked by charged strikes.',
      'Timing a crisp shield parry is the swiftest chisel against their molten plating.',
    ],
    bossId: 'forge_colossus',
    bossName: 'Karthas, Forge Colossus',
    bossTitle: 'Third Seal · Emberbound Titan',
    bossTaunt: '"Centuries of slag boil in my chest—let us test how much heat your shield can bear!"',
    bossDefeatNote: 'As the titan’s furnace dims, mercury bells chime across the vault toward the final stair.',
  },
  {
    regionId: 'abyssal_throne',
    orderLabel: 'FINALE · TIERS 7–8',
    title: 'Abyssal Throne',
    atmosphere: 'No roof remains—shattered stars and violet nebulae crown the waiting obsidian titan.',
    paragraphs: [
      'At the nadir of the Star Map, night and dawn collapse into one storm. The Abyssal Colossus bears the ancient core whose roar once broke the sky.',
      'Countless broken hilts line these flagstones. Today, your strike settles the ledger.',
    ],
    bossId: 'abyssal_colossus',
    bossName: 'Abyssal Colossus',
    bossTitle: 'Sovereign of the Eighth Seal',
    bossTaunt: '"Come then, Prism Breaker! Shatter my crown—or join the dust beneath my heel!"',
    bossDefeatNote: 'The sovereign core bursts into starlight dust, and the observatory bells ring free at last.',
  },
];

export function getPrologueBeat(lang: AppLanguage): StoryBeat {
  return lang === 'en' ? EN_PROLOGUE : ZH_PROLOGUE;
}

export function getHeroStoryProfile(heroId: HeroId, lang: AppLanguage): HeroStoryProfile {
  return (lang === 'en' ? EN_HERO_LORES : ZH_HERO_LORES)[heroId];
}

export function getAllRegionChronicles(lang: AppLanguage): RegionChronicle[] {
  return lang === 'en' ? EN_REGIONS : ZH_REGIONS;
}

export function getRegionChronicleByStage(stage: number, lang: AppLanguage): RegionChronicle {
  const regions = getAllRegionChronicles(lang);
  if (stage <= 2) return regions[0];
  if (stage <= 4) return regions[1];
  if (stage <= 6) return regions[2];
  return regions[3];
}

export function buildEpilogueChronicle(
  hud: Pick<HudSnapshot, 'heroId' | 'outcome' | 'stage' | 'score' | 'parriesCount' | 'calamityLevel' | 'gameMode'>,
  lang: AppLanguage
): EpilogueChronicle {
  const hero = getHeroStoryProfile(hud.heroId, lang);
  const region = getRegionChronicleByStage(hud.stage, lang);
  const isVictory = hud.outcome === 'victory';

  if (lang === 'en') {
    if (isVictory) {
      return {
        title: 'Starfall Restored · Chronicle of Victory',
        subtitle: `${hero.epithet} · Calamity Lv.${hud.calamityLevel}`,
        paragraphs: [
          `On the final strike, ${region.bossDefeatNote}`,
          `With ${hud.parriesCount} decisive parries and ${hud.score.toLocaleString()} combat valor, the broken seals sealed peacefully back into the observatory dome. ${hero.oath}`,
        ],
        sealText: 'CHRONICLE SEALED',
      };
    }
    return {
      title: `Echoes in ${region.title}`,
      subtitle: `${hero.epithet} · Tier ${hud.stage}`,
      paragraphs: [
        `Though the bulwark fractured amid ${region.title}, embers of ${hud.score.toLocaleString()} valor still glimmer along the carved pillars for the next descent.`,
        `${hero.chronicle}`,
      ],
      sealText: 'ASHES REMEMBER',
    };
  }

  if (isVictory) {
    return {
      title: '星海重明 · 凯旋史诗',
      subtitle: `${hero.epithet} · 灾厄 Lv.${hud.calamityLevel}`,
      paragraphs: [
        `最后一颗蓄力灵球贯入王座核心的刹那，${region.bossDefeatNote}`,
        `凭 ${hud.parriesCount} 次稳健盾反与 ${hud.score.toLocaleString()} 点战绩，尘封七百年的七重星锁重归秩序。史官于羊皮卷末落款：${hero.oath}`,
      ],
      sealText: '太史落印',
    };
  }

  return {
    title: `折戟 · ${region.title}纪闻`,
    subtitle: `${hero.epithet} · 第 ${hud.stage} 阶`,
    paragraphs: [
      `此番远征止步于「${region.title}」第 ${hud.stage} 阶。${region.atmosphere}`,
      `散落的 ${hud.score.toLocaleString()} 点战绩已凝作星髓微光，归入工坊熔炉，待下次重返星图再续破阵之章。`,
    ],
    sealText: '卷宗暂封',
  };
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function createDefaultStoryProgress(): StoryProgressState {
  return {
    seenPrologue: false,
    unlockedRegions: ['ash_outskirts'],
    defeatedBosses: [],
    victories: 0,
  };
}

export function loadStoryProgress(
  storage: StorageLike | null = getDefaultStorage()
): StoryProgressState {
  const fallback = createDefaultStoryProgress();
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(STORY_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoryProgressState>;
    const unlocked = Array.isArray(parsed.unlockedRegions)
      ? Array.from(new Set(['ash_outskirts', ...parsed.unlockedRegions.filter((x) => typeof x === 'string')]))
      : fallback.unlockedRegions;
    const defeatedBosses = Array.isArray(parsed.defeatedBosses)
      ? Array.from(new Set(parsed.defeatedBosses.filter((x) => typeof x === 'string')))
      : [];
    return {
      seenPrologue: Boolean(parsed.seenPrologue),
      unlockedRegions: unlocked,
      defeatedBosses,
      victories: typeof parsed.victories === 'number' ? Math.max(0, Math.floor(parsed.victories)) : 0,
    };
  } catch {
    return fallback;
  }
}

export function saveStoryProgress(
  state: StoryProgressState,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(STORY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordStoryMilestone(
  state: StoryProgressState,
  update: {
    seenPrologue?: boolean;
    stageReached?: number;
    outcome?: 'victory' | 'defeat' | null;
    bossDefeated?: boolean;
  },
  storage: StorageLike | null = getDefaultStorage()
): StoryProgressState {
  const nextRegions = new Set(state.unlockedRegions);
  nextRegions.add('ash_outskirts');
  const stage = update.stageReached ?? 1;
  if (stage >= 3) nextRegions.add('shadow_cloister');
  if (stage >= 5) nextRegions.add('molten_sanctum');
  if (stage >= 7) nextRegions.add('abyssal_throne');

  const nextBosses = new Set(state.defeatedBosses);
  if (update.bossDefeated || update.outcome === 'victory') {
    const region = getRegionChronicleByStage(stage, 'zh');
    nextBosses.add(region.bossId);
  }
  if (update.outcome === 'victory') {
    nextRegions.add('shadow_cloister');
    nextRegions.add('molten_sanctum');
    nextRegions.add('abyssal_throne');
    nextBosses.add('abyssal_colossus');
  }

  const nextState: StoryProgressState = {
    seenPrologue: state.seenPrologue || Boolean(update.seenPrologue),
    unlockedRegions: Array.from(nextRegions),
    defeatedBosses: Array.from(nextBosses),
    victories: state.victories + (update.outcome === 'victory' ? 1 : 0),
  };

  saveStoryProgress(nextState, storage);
  return nextState;
}
