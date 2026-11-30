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
    prose: '血晶祭坛余温未散，祭文等待你的献礼。',
    choices: [
      {
        id: 'sacrifice_hp',
        label: '献祭鲜血',
        detail: '-1 生命 · 获得随机遗物与 20 星髓',
        minLives: 2,
      },
      {
        id: 'pray_gold',
        label: '搜寻祭坛',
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
    prose: '青铜砧台仍有炉火翻涌，可以再次淬炼武器。',
    choices: [
      {
        id: 'temper_weapon',
        label: '炉火淬炼',
        detail: '-40 金币 · 全伤害永久 +1',
        minGold: 40,
      },
      {
        id: 'risky_strike',
        label: '强打炉芯',
        detail: '55% 几率伤害 +1 并获 60 金币 · 否则 -1 生命',
        minLives: 2,
      },
      {
        id: 'salvage',
        label: '回收碎铁',
        detail: '+35 金币',
      },
    ],
  },
  {
    id: 'lost_caravan',
    title: '沙埋商队',
    prose: '翻倒的青铜补给车旁，封存着一只秘宝铁箱。',
    choices: [
      {
        id: 'pry_relic',
        label: '强撬铁箱',
        detail: '-1 生命 · 获得随机遗物与 40 金币',
        minLives: 2,
      },
      {
        id: 'take_supplies',
        label: '搜集干粮',
        detail: '+1 生命 · +25 金币',
      },
    ],
  },
  {
    id: 'obsidian_scale',
    title: '黑曜天平',
    prose: '虚空天平一侧盛满金沙，静候等价的筹码。',
    choices: [
      {
        id: 'offer_gold',
        label: '献上金币',
        detail: '-60 金币 · 获得 1 项秘术与 25 星髓',
        minGold: 60,
      },
      {
        id: 'tip_scale',
        label: '夺取金沙',
        detail: '+70 金币 · -1 生命',
        minLives: 2,
      },
      {
        id: 'pass_by',
        label: '静默离开',
        detail: '+15 星髓',
      },
    ],
  },
  {
    id: 'shattered_library',
    title: '星象碑林',
    prose: '古战场石刻仍闪烁着微光，记录着失传的战技。',
    choices: [
      {
        id: 'study_parry',
        label: '研习古碑',
        detail: '获得 1 项秘术 · +20 金币',
      },
      {
        id: 'gather_shards',
        label: '剥离晶核',
        detail: '+35 星髓 · +30 金币',
      },
    ],
  },
  {
    id: 'whispering_well',
    title: '月井圣泉',
    prose: '清冽井水泛起银辉，能洗净躯体上的黑雾诅咒。',
    choices: [
      {
        id: 'drink_well',
        label: '饮用井水',
        detail: '+2 生命 · 净化 1 个诅咒',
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
    message: '你整备好行装，继续向前进发。',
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
          ? `鲜血渗入祭坛纹路，古老的【${relic.name}】回应了你的代价（并获得 20 星髓）。`
          : '所有遗物皆已入囊，祭坛赐予你 20 星髓作为回响。',
      };
    }
    if (choiceId === 'pray_gold') {
      return {
        ...base,
        goldDelta: 45,
        shardsDelta: 15,
        message: '你在石台底座缝隙中清理出 45 金币与 15 颗星髓。',
      };
    }
    return {
      ...base,
      hpDelta: 1,
      message: '温暖的余烬包裹战车装甲，恢复了 1 点生命。',
    };
  }

  if (eventId === 'ancient_forge') {
    if (choiceId === 'temper_weapon') {
      return {
        ...base,
        goldDelta: -40,
        forgeDamageDelta: 1,
        message: '炉火重燃，你的光球与激光炮获得古矮人铭文加持，本局基础伤害永久 +1！',
      };
    }
    if (choiceId === 'risky_strike') {
      if (rand() < 0.55) {
        return {
          ...base,
          goldDelta: 60,
          forgeDamageDelta: 1,
          message: '完美一击！炉芯迸出耀眼金芒，本局伤害永久 +1 且收获 60 金币！',
        };
      }
      return {
        ...base,
        hpDelta: -1,
        message: '炉膛爆裂飞溅出滚烫熔渣！战车受损失去 1 点生命。',
      };
    }
    return {
      ...base,
      goldDelta: 35,
      message: '你小心拆解了废弃齿轮，换得 35 金币。',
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
          ? `石落震伤了护甲，但铁箱内静卧着【${relic.name}】与 40 金币！`
          : '撬开铁箱后发现了 40 枚金币。',
      };
    }
    return {
      ...base,
      hpDelta: 1,
      goldDelta: 25,
      message: '用补给修复了战车破损处（+1 生命），并搜集到 25 金币。',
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
        message: `天平平稳倾转，秘典化作【${aug.name}】融入战车核心，并附赠 25 星髓。`,
      };
    }
    if (choiceId === 'tip_scale') {
      return {
        ...base,
        hpDelta: -1,
        goldDelta: 70,
        message: '你强行夺走 70 金币，黑曜石天平震荡冲击了船体（-1 生命）。',
      };
    }
    return {
      ...base,
      shardsDelta: 15,
      message: '保持敬畏之心后，天平微光一闪，留下了 15 星髓。',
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
        message: `古碑战法铭记于心！领悟【${aug.name}】并拾获 20 金币。`,
      };
    }
    return {
      ...base,
      goldDelta: 30,
      shardsDelta: 35,
      message: '成功采集到 35 颗星髓与 30 金币。',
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
          ? `银光自井底升起，你取得了【${relic.name}】！`
          : '井水荡漾起涟漪，却未再捞出遗物。',
      };
    }
    return {
      ...base,
      hpDelta: 2,
      cleanseCurse: true,
      message: '清冽的月井圣水洗去疲惫与黑雾：战车恢复 2 点生命，并净化 1 个随机诅咒！',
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
    title: '烤全鸡军粮',
    description: '恢复 2 点战士生命值。',
    price: price(45),
    sold: false,
    accent: '#4ea885',
  });

  items.push({
    id: 'shop-forge',
    kind: 'forge',
    title: '秘银研磨石',
    description: '本局炽焰重击与蓄势伤害永久 +1。',
    price: price(80),
    sold: false,
    accent: '#e09f3e',
  });

  items.push({
    id: 'shop-cleanse',
    kind: 'cleanse',
    title: '净魂圣水',
    description: '驱散身上承受的 1 个遗迹诅咒。',
    price: price(50),
    sold: false,
    accent: '#9d6bc9',
  });

  return items;
}
