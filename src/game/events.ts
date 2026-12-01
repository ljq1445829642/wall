import { rollAvailableRelic } from './relics';
import { AUGMENT_CATALOG, rollAugmentChoices } from './roguelike';
import { ActiveEventState, AugmentId, RelicId, ShopItem } from './types';

export interface EventTemplate {
  id: string;
  title: string;
  prose: string;
  choices: Array<{
    id: string;
    label: string;
    detail: string;
    minGold?: number;
    minLives?: number;
  }>;
}

export const EVENT_CATALOG: EventTemplate[] = [
  {
    id: 'crimson_altar',
    title: '猩红祭坛',
    prose: '血晶余温未冷，古老碑文静候献礼。',
    choices: [
      {
        id: 'sacrifice_hp',
        label: '滴血献祭',
        detail: '-1 生命 · 随机遗物 + 20 星髓',
        minLives: 2,
      },
      {
        id: 'pray_gold',
        label: '翻找石缝',
        detail: '+45 金币 · +15 星髓',
      },
      {
        id: 'cleanse',
        label: '汲取余烬',
        detail: '+1 生命',
      },
    ],
  },
  {
    id: 'ancient_forge',
    title: '矮人锻炉',
    prose: '青铜砧台尚有余火，可供再次淬锋。',
    choices: [
      {
        id: 'temper_weapon',
        label: '重金淬锋',
        detail: '-40 金币 · 全伤害永久 +1',
        minGold: 40,
      },
      {
        id: 'risky_strike',
        label: '强锤炉芯',
        detail: '55% 几率伤害 +1 并获 60 金币 · 否则 -1 生命',
        minLives: 2,
      },
      {
        id: 'salvage',
        label: '拾取碎铜',
        detail: '+35 金币',
      },
    ],
  },
  {
    id: 'lost_caravan',
    title: '沙埋商队',
    prose: '倾覆的青铜车架下，半埋着一只铁锁箱。',
    choices: [
      {
        id: 'pry_relic',
        label: '硬撬铁箱',
        detail: '-1 生命 · 随机遗物 + 40 金币',
        minLives: 2,
      },
      {
        id: 'take_supplies',
        label: '搜寻行囊',
        detail: '+1 生命 · +25 金币',
      },
    ],
  },
  {
    id: 'obsidian_scale',
    title: '黑曜天平',
    prose: '黑曜石天平一端沉满金沙，静待对等筹码。',
    choices: [
      {
        id: 'offer_gold',
        label: '奉上金币',
        detail: '-60 金币 · 1 项秘术 + 25 星髓',
        minGold: 60,
      },
      {
        id: 'tip_scale',
        label: '强夺金沙',
        detail: '+70 金币 · -1 生命',
        minLives: 2,
      },
      {
        id: 'pass_by',
        label: '静默退去',
        detail: '+15 星髓',
      },
    ],
  },
  {
    id: 'shattered_library',
    title: '星象残碑',
    prose: '断壁刻满旧日战法，石纹间仍有微光流转。',
    choices: [
      {
        id: 'study_parry',
        label: '参悟碑文',
        detail: '获得 1 项秘术 · +20 金币',
      },
      {
        id: 'gather_shards',
        label: '剥取晶屑',
        detail: '+35 星髓 · +30 金币',
      },
    ],
  },
  {
    id: 'whispering_well',
    title: '月井圣泉',
    prose: '清泉泛起冷月银辉，可涤荡缠身黑雾。',
    choices: [
      {
        id: 'drink_well',
        label: '掬水饮下',
        detail: '+2 生命 · 驱散 1 道诅咒',
      },
      {
        id: 'fish_relic',
        label: '投币祈愿',
        detail: '-45 金币 · 获得 1 件遗物',
        minGold: 45,
      },
    ],
  },
];

export function pickRandomEvent(seenIds: string[], rand: () => number = Math.random): ActiveEventState {
  const unseen = EVENT_CATALOG.filter((ev) => !seenIds.includes(ev.id));
  const pool = unseen.length > 0 ? unseen : EVENT_CATALOG;
  const picked = pool[Math.floor(rand() * pool.length)];
  return {
    id: picked.id,
    title: picked.title,
    prose: picked.prose,
    choices: picked.choices.map((c) => ({ ...c })),
  };
}

export interface EventResolution {
  message: string;
  hpDelta: number;
  maxHpDelta: number;
  goldDelta: number;
  shardsDelta: number;
  forgeDamageDelta: number;
  cleanseCurse?: boolean;
  grantedRelicId?: RelicId;
  grantedAugmentId?: AugmentId;
}

export function resolveEventChoice(
  eventId: string,
  choiceId: string,
  ownedRelics: RelicId[],
  activeAugments: Partial<Record<AugmentId, number>>,
  rand: () => number = Math.random
): EventResolution {
  const base: EventResolution = {
    message: '整顿行装，继续向前。',
    hpDelta: 0,
    maxHpDelta: 0,
    goldDelta: 0,
    shardsDelta: 0,
    forgeDamageDelta: 0,
  };

  if (eventId === 'crimson_altar') {
    if (choiceId === 'sacrifice_hp') {
      const relic = rollAvailableRelic(ownedRelics, undefined, rand);
      return {
        ...base,
        hpDelta: -1,
        shardsDelta: 20,
        grantedRelicId: relic?.id,
        message: relic
          ? `鲜血渗入石纹，祭坛赐下【${relic.name}】与 20 星髓。`
          : '遗物已满，祭坛只留下一缕 20 星髓。',
      };
    }
    if (choiceId === 'pray_gold') {
      return {
        ...base,
        goldDelta: 45,
        shardsDelta: 15,
        message: '石缝间摸出 45 金币与 15 颗星髓。',
      };
    }
    return {
      ...base,
      hpDelta: 1,
      message: '余烬暖意流遍四肢，生命恢复 1 点。',
    };
  }

  if (eventId === 'ancient_forge') {
    if (choiceId === 'temper_weapon') {
      return {
        ...base,
        goldDelta: -40,
        forgeDamageDelta: 1,
        message: '炉火重燃，刀锋铭刻古纹，全伤害 +1。',
      };
    }
    if (choiceId === 'risky_strike') {
      if (rand() < 0.55) {
        return {
          ...base,
          goldDelta: 60,
          forgeDamageDelta: 1,
          message: '火候恰好！剑锋淬亮，伤害 +1 并拾获 60 金币。',
        };
      }
      return {
        ...base,
        hpDelta: -1,
        message: '炉膛炸裂！飞溅熔渣灼伤护甲，失去 1 点生命。',
      };
    }
    return {
      ...base,
      goldDelta: 35,
      message: '撬下几块青铜残片，换得 35 金币。',
    };
  }

  if (eventId === 'lost_caravan') {
    if (choiceId === 'pry_relic') {
      const relic = rollAvailableRelic(ownedRelics, 'rare', rand) ?? rollAvailableRelic(ownedRelics, undefined, rand);
      return {
        ...base,
        hpDelta: -1,
        goldDelta: 40,
        grantedRelicId: relic?.id,
        message: relic
          ? `断木擦伤手臂（-1 生命），箱中静卧着【${relic.name}】与 40 金币。`
          : '撬开铁箱，只余 40 枚金币。',
      };
    }
    return {
      ...base,
      hpDelta: 1,
      goldDelta: 25,
      message: '裹好伤处（+1 生命），顺手拾走 25 金币。',
    };
  }

  if (eventId === 'obsidian_scale') {
    if (choiceId === 'offer_gold') {
      const augs = rollAugmentChoices(activeAugments, 1, rand);
      const aug = augs[0] ?? AUGMENT_CATALOG[0];
      return {
        ...base,
        goldDelta: -60,
        shardsDelta: 25,
        grantedAugmentId: aug.id,
        message: `天平缓缓平衡，领悟【${aug.name}】并收获 25 星髓。`,
      };
    }
    if (choiceId === 'tip_scale') {
      return {
        ...base,
        hpDelta: -1,
        goldDelta: 70,
        message: '抓走 70 金币之际遭到黑曜重压反噬，失去 1 点生命。',
      };
    }
    return {
      ...base,
      shardsDelta: 15,
      message: '天平微颤，落下 15 颗星髓。',
    };
  }

  if (eventId === 'shattered_library') {
    if (choiceId === 'study_parry') {
      const augs = rollAugmentChoices(activeAugments, 1, rand);
      const aug = augs[0] ?? AUGMENT_CATALOG[0];
      return {
        ...base,
        goldDelta: 20,
        grantedAugmentId: aug.id,
        message: `参透碑上剑意，领悟【${aug.name}】，拾获 20 金币。`,
      };
    }
    return {
      ...base,
      goldDelta: 30,
      shardsDelta: 35,
      message: '从碑座剥下 35 颗星髓与 30 金币。',
    };
  }

  if (eventId === 'whispering_well') {
    if (choiceId === 'fish_relic') {
      const relic = rollAvailableRelic(ownedRelics, undefined, rand);
      return {
        ...base,
        goldDelta: -45,
        grantedRelicId: relic?.id,
        message: relic
          ? `井底浮起银辉，捞出【${relic.name}】！`
          : '井水荡开一圈涟漪，空无一物。',
      };
    }
    return {
      ...base,
      hpDelta: 2,
      cleanseCurse: true,
      message: '泉水洗去浊雾：恢复 2 点生命，驱散 1 道诅咒。',
    };
  }

  return base;
}

export function generateShopInventory(
  ownedRelics: RelicId[],
  activeAugments: Partial<Record<AugmentId, number>>,
  discountFactor = 1,
  rand: () => number = Math.random
): ShopItem[] {
  const items: ShopItem[] = [];
  const price = (raw: number) => Math.max(15, Math.round(raw * discountFactor));

  const relic1 = rollAvailableRelic(ownedRelics, 'rare', rand) ?? rollAvailableRelic(ownedRelics, undefined, rand);
  if (relic1) {
    items.push({
      id: `shop-relic-${relic1.id}`,
      kind: 'relic',
      title: `遗物 · ${relic1.name}`,
      description: relic1.summary,
      price: price(relic1.rarity === 'boss' ? 140 : relic1.rarity === 'rare' ? 110 : 85),
      sold: false,
      relicId: relic1.id,
      accent: relic1.accent,
    });
  }

  const augs = rollAugmentChoices(activeAugments, 2, rand);
  for (const aug of augs) {
    items.push({
      id: `shop-aug-${aug.id}`,
      kind: 'augment',
      title: `秘术 · ${aug.name}`,
      description: aug.summary,
      price: price(
        aug.rarity === 'red' ? 105 : aug.rarity === 'blue' ? 85 : aug.rarity === 'green' ? 68 : 50
      ),
      sold: false,
      augmentId: aug.id,
      accent: aug.accent,
    });
  }

  items.push({
    id: 'shop-heal',
    kind: 'heal',
    title: '炙烤行军肉',
    description: '恢复 2 点生命。',
    price: price(45),
    sold: false,
    accent: '#4ea885',
  });

  items.push({
    id: 'shop-forge',
    kind: 'forge',
    title: '秘银磨刀石',
    description: '本局重击与蓄势伤害 +1。',
    price: price(80),
    sold: false,
    accent: '#e09f3e',
  });

  items.push({
    id: 'shop-cleanse',
    kind: 'cleanse',
    title: '净魂圣水',
    description: '驱散 1 道遗迹诅咒。',
    price: price(50),
    sold: false,
    accent: '#9d6bc9',
  });

  return items;
}
