import { CURSE_CATALOG } from '../game/curses';
import { HERO_CATALOG } from '../game/heroes';
import { RELIC_CATALOG } from '../game/relics';
import { AUGMENT_CATALOG } from '../game/roguelike';
import { AugmentId, CurseId, DamageSource, HeroId, RelicId } from '../game/types';
import { SimRunSummary } from './bots';

const Z_95 = 1.959963984540054;

export interface WilsonCI {
  wins: number;
  n: number;
  rate: number;
  lower: number;
  upper: number;
}

export function wilson95CI(wins: number, n: number): WilsonCI {
  if (n <= 0) {
    return { wins: 0, n: 0, rate: 0, lower: 0, upper: 0 };
  }
  const p = wins / n;
  const z2 = Z_95 * Z_95;
  const denom = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / denom;
  const half = (Z_95 * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
  return {
    wins,
    n,
    rate: Number(p.toFixed(4)),
    lower: Number(Math.max(0, center - half).toFixed(4)),
    upper: Number(Math.min(1, center + half).toFixed(4)),
  };
}

export function shannonEntropyBits(counts: Record<string, number>): {
  entropyBits: number;
  maxEntropyBits: number;
  evenness: number;
  totalMass: number;
} {
  let total = 0;
  const nonZero: number[] = [];
  for (const val of Object.values(counts)) {
    if (val > 0) {
      total += val;
      nonZero.push(val);
    }
  }
  if (total <= 0 || nonZero.length === 0) {
    return { entropyBits: 0, maxEntropyBits: 0, evenness: 0, totalMass: 0 };
  }
  let h = 0;
  for (const c of nonZero) {
    const p = c / total;
    h -= p * Math.log2(p);
  }
  const maxH = Math.log2(Object.keys(counts).length || nonZero.length);
  return {
    entropyBits: Number(h.toFixed(4)),
    maxEntropyBits: Number(maxH.toFixed(4)),
    evenness: maxH > 0 ? Number((h / maxH).toFixed(4)) : 0,
    totalMass: total,
  };
}

function quantileSorted(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * q)));
  return Number(sorted[idx].toFixed(2));
}

export interface HeroCalamityMetric {
  heroId: HeroId;
  heroName: string;
  calamityLevel: number;
  ci: WilsonCI;
  avgFloorReached: number;
  avgDurationSec: number;
  avgScore: number;
}

export interface ItemBalanceMetric {
  id: string;
  name: string;
  rarity: string;
  offeredTotal: number;
  offeredRuns: number;
  offerRate: number;
  pickedTotal: number;
  pickedRuns: number;
  pickRateWhenOffered: number;
  pickedCI: WilsonCI;
  notPickedOfferedCI: WilsonCI;
  winRateDeltaVsOverall: number;
  winRateDeltaWhenOffered: number;
  lv3PickedCI: WilsonCI;
}

export interface CurseBalanceMetric {
  id: CurseId;
  name: string;
  appliedRuns: number;
  appliedRate: number;
  withCurseCI: WilsonCI;
  winRateDeltaVsOverall: number;
  lv3WithCurseCI: WilsonCI;
}

export interface FloorMortalityPoint {
  floor: number;
  entries: number;
  clears: number;
  deaths: number;
  floorMortalityRate: number;
  deathCauses: Record<string, number>;
}

export interface BalanceReportMetrics {
  totalRuns: number;
  overallCI: WilsonCI;
  byBot: Record<string, WilsonCI & { avgDurationSec: number; avgFloor: number }>;
  heroByCalamity: HeroCalamityMetric[];
  augments: ItemBalanceMetric[];
  relics: ItemBalanceMetric[];
  curses: CurseBalanceMetric[];
  loadoutEntropy: {
    entropyBits: number;
    maxEntropyBits: number;
    evenness: number;
    totalMass: number;
    distribution: Array<{ id: string; name: string; picks: number; sharePct: number }>;
  };
  floorMortalityCurve: FloorMortalityPoint[];
  combatRuleStats: Array<{
    combatRule: string;
    entries: number;
    clears: number;
    deaths: number;
    mortalityRate: number;
    avgDurationSec: number;
  }>;
  durationSecDistribution: {
    min: number;
    p10: number;
    p25: number;
    p50: number;
    p75: number;
    p90: number;
    p99: number;
    max: number;
    mean: number;
  };
  damageAttribution: Array<{
    source: DamageSource;
    totalDamage: number;
    sharePct: number;
  }>;
}

export function aggregateBalanceReport(runs: SimRunSummary[]): BalanceReportMetrics {
  const totalRuns = runs.length;
  const totalWins = runs.reduce((acc, r) => acc + (r.won ? 1 : 0), 0);
  const overallCI = wilson95CI(totalWins, totalRuns);
  const overallRate = overallCI.rate;

  const totalDraftSlots = runs.reduce((acc, r) => {
    let slots = 0;
    for (const v of Object.values(r.augmentsOffered)) slots += v ?? 0;
    return acc + slots;
  }, 0);

  // By bot
  const byBot: BalanceReportMetrics['byBot'] = {};
  for (const botKey of ['random', 'greedy', 'good'] as const) {
    const subset = runs.filter((r) => r.bot === botKey);
    if (subset.length === 0) continue;
    const wins = subset.filter((r) => r.won).length;
    const ci = wilson95CI(wins, subset.length);
    const avgDurationSec = Number(
      (subset.reduce((a, r) => a + r.durationSec, 0) / subset.length).toFixed(2)
    );
    const avgFloor = Number(
      (subset.reduce((a, r) => a + r.maxFloorReached, 0) / subset.length).toFixed(2)
    );
    byBot[botKey] = { ...ci, avgDurationSec, avgFloor };
  }

  // Hero x Calamity
  const heroByCalamity: HeroCalamityMetric[] = [];
  for (const hero of HERO_CATALOG) {
    for (let cal = 0; cal <= 5; cal++) {
      const subset = runs.filter((r) => r.heroId === hero.id && r.calamityLevel === cal);
      if (subset.length === 0) continue;
      const wins = subset.filter((r) => r.won).length;
      heroByCalamity.push({
        heroId: hero.id,
        heroName: hero.name,
        calamityLevel: cal,
        ci: wilson95CI(wins, subset.length),
        avgFloorReached: Number(
          (subset.reduce((a, r) => a + r.maxFloorReached, 0) / subset.length).toFixed(2)
        ),
        avgDurationSec: Number(
          (subset.reduce((a, r) => a + r.durationSec, 0) / subset.length).toFixed(2)
        ),
        avgScore: Math.round(subset.reduce((a, r) => a + r.score, 0) / subset.length),
      });
    }
  }

  // Augments
  const finalAugmentCounts: Record<string, number> = {};
  for (const aug of AUGMENT_CATALOG) finalAugmentCounts[aug.id] = 0;

  const augments: ItemBalanceMetric[] = AUGMENT_CATALOG.map((aug) => {
    let offeredTotal = 0;
    let offeredRuns = 0;
    let pickedTotal = 0;
    let pickedRuns = 0;
    let pickedWins = 0;
    let notPickedOfferedRuns = 0;
    let notPickedOfferedWins = 0;
    let lv3PickedRuns = 0;
    let lv3PickedWins = 0;

    for (const r of runs) {
      const off = r.augmentsOffered[aug.id] ?? 0;
      const pick = r.augmentsPicked[aug.id] ?? 0;
      const finalStacks = r.finalAugments[aug.id] ?? 0;
      if (finalStacks > 0) {
        finalAugmentCounts[aug.id] += finalStacks;
      }
      offeredTotal += off;
      if (off > 0) offeredRuns++;
      pickedTotal += pick;
      if (pick > 0) {
        pickedRuns++;
        if (r.won) pickedWins++;
        if (r.calamityLevel === 3) {
          lv3PickedRuns++;
          if (r.won) lv3PickedWins++;
        }
      } else if (off > 0) {
        notPickedOfferedRuns++;
        if (r.won) notPickedOfferedWins++;
      }
    }

    const pickedCI = wilson95CI(pickedWins, pickedRuns);
    const notPickedOfferedCI = wilson95CI(notPickedOfferedWins, notPickedOfferedRuns);
    const lv3PickedCI = wilson95CI(lv3PickedWins, lv3PickedRuns);

    return {
      id: aug.id,
      name: aug.name,
      rarity: aug.rarity,
      offeredTotal,
      offeredRuns,
      offerRate: totalDraftSlots > 0 ? Number((offeredTotal / totalDraftSlots).toFixed(4)) : 0,
      pickedTotal,
      pickedRuns,
      pickRateWhenOffered: offeredTotal > 0 ? Number(Math.min(1, pickedTotal / offeredTotal).toFixed(4)) : 0,
      pickedCI,
      notPickedOfferedCI,
      winRateDeltaVsOverall: pickedRuns > 0 ? Number((pickedCI.rate - overallRate).toFixed(4)) : 0,
      winRateDeltaWhenOffered:
        pickedRuns > 0 && notPickedOfferedRuns > 0
          ? Number((pickedCI.rate - notPickedOfferedCI.rate).toFixed(4))
          : 0,
      lv3PickedCI,
    };
  });

  // Relics
  const relics: ItemBalanceMetric[] = RELIC_CATALOG.map((rel) => {
    let offeredTotal = 0;
    let offeredRuns = 0;
    let pickedTotal = 0;
    let pickedRuns = 0;
    let pickedWins = 0;
    let notPickedOfferedRuns = 0;
    let notPickedOfferedWins = 0;
    let lv3PickedRuns = 0;
    let lv3PickedWins = 0;

    for (const r of runs) {
      const off = r.relicsOffered[rel.id] ?? 0;
      const pick = r.relicsPicked[rel.id] ?? 0;
      offeredTotal += off;
      if (off > 0) offeredRuns++;
      pickedTotal += pick;
      if (pick > 0) {
        pickedRuns++;
        if (r.won) pickedWins++;
        if (r.calamityLevel === 3) {
          lv3PickedRuns++;
          if (r.won) lv3PickedWins++;
        }
      } else if (off > 0) {
        notPickedOfferedRuns++;
        if (r.won) notPickedOfferedWins++;
      }
    }

    const pickedCI = wilson95CI(pickedWins, pickedRuns);
    const notPickedOfferedCI = wilson95CI(notPickedOfferedWins, notPickedOfferedRuns);
    const lv3PickedCI = wilson95CI(lv3PickedWins, lv3PickedRuns);

    return {
      id: rel.id,
      name: rel.name,
      rarity: rel.rarity,
      offeredTotal,
      offeredRuns,
      offerRate: totalRuns > 0 ? Number((offeredRuns / totalRuns).toFixed(4)) : 0,
      pickedTotal,
      pickedRuns,
      pickRateWhenOffered: offeredTotal > 0 ? Number(Math.min(1, pickedTotal / offeredTotal).toFixed(4)) : 0,
      pickedCI,
      notPickedOfferedCI,
      winRateDeltaVsOverall: pickedRuns > 0 ? Number((pickedCI.rate - overallRate).toFixed(4)) : 0,
      winRateDeltaWhenOffered:
        pickedRuns > 0 && notPickedOfferedRuns > 0
          ? Number((pickedCI.rate - notPickedOfferedCI.rate).toFixed(4))
          : 0,
      lv3PickedCI,
    };
  });

  // Curses
  const curses: CurseBalanceMetric[] = CURSE_CATALOG.map((c) => {
    let appliedRuns = 0;
    let appliedWins = 0;
    let lv3Runs = 0;
    let lv3Wins = 0;

    for (const r of runs) {
      const has = (r.cursesApplied[c.id] ?? 0) > 0 || r.finalCurses.includes(c.id);
      if (has) {
        appliedRuns++;
        if (r.won) appliedWins++;
        if (r.calamityLevel === 3) {
          lv3Runs++;
          if (r.won) lv3Wins++;
        }
      }
    }

    const withCurseCI = wilson95CI(appliedWins, appliedRuns);
    const lv3WithCurseCI = wilson95CI(lv3Wins, lv3Runs);
    return {
      id: c.id,
      name: c.name,
      appliedRuns,
      appliedRate: totalRuns > 0 ? Number((appliedRuns / totalRuns).toFixed(4)) : 0,
      withCurseCI,
      winRateDeltaVsOverall: appliedRuns > 0 ? Number((withCurseCI.rate - overallRate).toFixed(4)) : 0,
      lv3WithCurseCI,
    };
  });

  // Shannon entropy of final augment builds
  const ent = shannonEntropyBits(finalAugmentCounts);
  const augNameMap = new Map<string, string>(AUGMENT_CATALOG.map((a) => [a.id, a.name]));
  const distList = Object.entries(finalAugmentCounts)
    .map(([id, picks]) => ({
      id,
      name: augNameMap.get(id) ?? id,
      picks,
      sharePct: ent.totalMass > 0 ? Number(((picks / ent.totalMass) * 100).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.picks - a.picks);

  // Floor mortality curve (floors 1..8)
  const floorMap = new Map<
    number,
    { entries: number; clears: number; deaths: number; deathCauses: Record<string, number> }
  >();
  for (let f = 1; f <= 8; f++) {
    floorMap.set(f, { entries: 0, clears: 0, deaths: 0, deathCauses: {} });
  }
  for (const r of runs) {
    for (const fh of r.floorHistory) {
      const bucket = floorMap.get(fh.floor);
      if (!bucket) continue;
      bucket.entries += 1;
      if (fh.cleared) bucket.clears += 1;
      if (fh.diedHere) {
        bucket.deaths += 1;
        const dc = r.deathCause || 'unknown';
        bucket.deathCauses[dc] = (bucket.deathCauses[dc] ?? 0) + 1;
      }
    }
  }
  const floorMortalityCurve: FloorMortalityPoint[] = [];
  for (let f = 1; f <= 8; f++) {
    const b = floorMap.get(f)!;
    floorMortalityCurve.push({
      floor: f,
      entries: b.entries,
      clears: b.clears,
      deaths: b.deaths,
      floorMortalityRate: b.entries > 0 ? Number((b.deaths / b.entries).toFixed(4)) : 0,
      deathCauses: b.deathCauses,
    });
  }

  // Combat rule stats (standard vs siege vs tetris vs boss)
  const ruleMap = new Map<string, { entries: number; clears: number; deaths: number; totalTicks: number }>();
  for (const r of runs) {
    for (const fh of r.floorHistory) {
      const rule = fh.combatRule || 'standard';
      let bucket = ruleMap.get(rule);
      if (!bucket) {
        bucket = { entries: 0, clears: 0, deaths: 0, totalTicks: 0 };
        ruleMap.set(rule, bucket);
      }
      bucket.entries += 1;
      if (fh.cleared) bucket.clears += 1;
      if (fh.diedHere) bucket.deaths += 1;
      bucket.totalTicks += Math.max(0, fh.exitedTick - fh.enteredTick);
    }
  }
  const combatRuleStats = Array.from(ruleMap.entries())
    .map(([combatRule, b]) => ({
      combatRule,
      entries: b.entries,
      clears: b.clears,
      deaths: b.deaths,
      mortalityRate: b.entries > 0 ? Number((b.deaths / b.entries).toFixed(4)) : 0,
      avgDurationSec: b.entries > 0 ? Number((b.totalTicks / b.entries / 60).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.entries - a.entries);

  // Run duration distribution
  const durations = runs.map((r) => r.durationSec).sort((a, b) => a - b);
  const meanDur =
    durations.length > 0 ? Number((durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(2)) : 0;

  // Damage attribution
  const dmgTotals: Record<DamageSource, number> = {
    ball_passive: 0,
    ball_strike: 0,
    ball_charged: 0,
    melee_cleave: 0,
    laser_crossbow: 0,
    parry_deflect: 0,
    explosive_chain: 0,
    arcane_volley: 0,
    relic_lightning: 0,
  };
  let grandTotalDmg = 0;
  for (const r of runs) {
    for (const [k, v] of Object.entries(r.damageBySource) as Array<[DamageSource, number]>) {
      dmgTotals[k] += v;
      grandTotalDmg += v;
    }
  }
  const damageAttribution = (Object.entries(dmgTotals) as Array<[DamageSource, number]>)
    .map(([source, totalDamage]) => ({
      source,
      totalDamage,
      sharePct: grandTotalDmg > 0 ? Number(((totalDamage / grandTotalDmg) * 100).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.totalDamage - a.totalDamage);

  return {
    totalRuns,
    overallCI,
    byBot,
    heroByCalamity,
    augments,
    relics,
    curses,
    loadoutEntropy: {
      ...ent,
      distribution: distList,
    },
    floorMortalityCurve,
    combatRuleStats,
    durationSecDistribution: {
      min: quantileSorted(durations, 0),
      p10: quantileSorted(durations, 0.1),
      p25: quantileSorted(durations, 0.25),
      p50: quantileSorted(durations, 0.5),
      p75: quantileSorted(durations, 0.75),
      p90: quantileSorted(durations, 0.9),
      p99: quantileSorted(durations, 0.99),
      max: quantileSorted(durations, 1),
      mean: meanDur,
    },
    damageAttribution,
  };
}

export interface HeldOutComparisonRow {
  key: string;
  calibrationCI: WilsonCI;
  heldOutCI: WilsonCI;
  withinCalibrationCI: boolean;
}

export function compareCalibrationVsHeldOut(
  calibration: BalanceReportMetrics,
  heldOut: BalanceReportMetrics
): {
  overallWithinCI: boolean;
  overallCalibrationCI: WilsonCI;
  overallHeldOutCI: WilsonCI;
  heroCalamityChecks: HeldOutComparisonRow[];
  passCount: number;
  totalChecks: number;
} {
  const overallWithinCI =
    heldOut.overallCI.rate >= calibration.overallCI.lower &&
    heldOut.overallCI.rate <= calibration.overallCI.upper;

  const calMap = new Map(
    calibration.heroByCalamity.map((row) => [`${row.heroId}@L${row.calamityLevel}`, row])
  );
  const heroCalamityChecks: HeldOutComparisonRow[] = [];

  for (const hRow of heldOut.heroByCalamity) {
    const key = `${hRow.heroId}@L${hRow.calamityLevel}`;
    const cRow = calMap.get(key);
    if (!cRow) continue;
    const within = hRow.ci.rate >= cRow.ci.lower && hRow.ci.rate <= cRow.ci.upper;
    heroCalamityChecks.push({
      key,
      calibrationCI: cRow.ci,
      heldOutCI: hRow.ci,
      withinCalibrationCI: within,
    });
  }

  return {
    overallWithinCI,
    overallCalibrationCI: calibration.overallCI,
    overallHeldOutCI: heldOut.overallCI,
    heroCalamityChecks,
    passCount: heroCalamityChecks.filter((c) => c.withinCalibrationCI).length,
    totalChecks: heroCalamityChecks.length,
  };
}
