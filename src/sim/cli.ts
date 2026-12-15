import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { HERO_CATALOG } from '../game/heroes';
import { CURSE_CATALOG } from '../game/curses';
import { RELIC_CATALOG } from '../game/relics';
import { AUGMENT_CATALOG } from '../game/roguelike';
import { SimBalanceOverrides } from '../game/simCore';
import { HeroId } from '../game/types';
import { BotTier, SimRunSummary, simulateSingleRun } from './bots';
import { aggregateBalanceReport, compareCalibrationVsHeldOut } from './metrics';
import { FullBalanceArtifact, Perf800pTelemetryReport, PrototypeComparisonEntry, renderBalanceReportHtml } from './reportHtml';

interface CliArgs {
  runs: number;
  calibrate: number;
  validate: number;
  ascension: number | 'all';
  hero: HeroId | 'all';
  bot: BotTier | 'all';
  outDir: string;
  withPrototypes: boolean;
  reuseCalibrationPath?: string;
  workerTaskFile?: string;
}

interface SimTask {
  seed: number;
  heroId: HeroId;
  calamityLevel: number;
  bot: BotTier;
  balanceOverrides?: SimBalanceOverrides;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    runs: 0,
    calibrate: 8000,
    validate: 2000,
    ascension: 'all',
    hero: 'all',
    bot: 'all',
    outDir: 'reports',
    withPrototypes: true,
  };

  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const next = argv[i + 1];
    if (k === '--runs' && next) {
      args.runs = Math.max(1, Math.floor(Number(next)));
      args.calibrate = 0;
      args.validate = 0;
      i++;
    } else if (k === '--calibrate' && next) {
      args.calibrate = Math.max(0, Math.floor(Number(next)));
      i++;
    } else if (k === '--validate' && next) {
      args.validate = Math.max(0, Math.floor(Number(next)));
      i++;
    } else if (k === '--ascension' && next) {
      args.ascension = next === 'all' ? 'all' : Math.max(0, Math.min(5, Math.floor(Number(next))));
      i++;
    } else if (k === '--hero' && next) {
      args.hero = next === 'all' ? 'all' : (next as HeroId);
      i++;
    } else if (k === '--bot' && next) {
      args.bot = next === 'all' ? 'all' : (next as BotTier);
      i++;
    } else if (k === '--out' && next) {
      args.outDir = next;
      i++;
    } else if (k === '--no-prototypes') {
      args.withPrototypes = false;
    } else if (k === '--reuse-calibration' && next) {
      args.reuseCalibrationPath = next;
      i++;
    } else if (k === '--worker-task-file' && next) {
      args.workerTaskFile = next;
      i++;
    }
  }
  return args;
}

function buildTaskGrid(
  count: number,
  seedOffset: number,
  ascension: number | 'all',
  hero: HeroId | 'all',
  bot: BotTier | 'all',
  balanceOverrides?: SimBalanceOverrides
): SimTask[] {
  const heroes: HeroId[] =
    hero === 'all' ? HERO_CATALOG.map((h) => h.id) : [hero];
  const calamities: number[] =
    ascension === 'all' ? [0, 1, 2, 3, 4, 5] : [ascension];
  // Realistic player-pool mix when bot === 'all': 20% random, 35% greedy, 45% good
  const botsPool: BotTier[] =
    bot === 'all'
      ? ['random', 'greedy', 'greedy', 'good', 'good', 'good']
      : [bot];

  const tasks: SimTask[] = [];
  for (let i = 0; i < count; i++) {
    const heroId = heroes[i % heroes.length];
    const calamityLevel = calamities[Math.floor(i / heroes.length) % calamities.length];
    const botTier = botsPool[Math.floor(i / (heroes.length * calamities.length)) % botsPool.length];
    tasks.push({
      seed: seedOffset + i + 1,
      heroId,
      calamityLevel,
      bot: botTier,
      balanceOverrides,
    });
  }
  return tasks;
}

function runWorkerFile(taskFile: string): void {
  const raw = JSON.parse(fs.readFileSync(taskFile, 'utf8')) as {
    tasks: SimTask[];
    outFile: string;
  };
  const results: SimRunSummary[] = raw.tasks.map((t) =>
    simulateSingleRun({
      seed: t.seed,
      heroId: t.heroId,
      calamityLevel: t.calamityLevel,
      bot: t.bot,
      balanceOverrides: t.balanceOverrides,
    })
  );
  fs.writeFileSync(raw.outFile, JSON.stringify(results));
}

async function runTasksParallel(tasks: SimTask[], label: string): Promise<SimRunSummary[]> {
  if (tasks.length === 0) return [];
  const cpuCount = Math.max(1, Math.min(os.cpus().length, 4));
  if (cpuCount === 1 || tasks.length < 40) {
    return tasks.map((t) =>
      simulateSingleRun({
        seed: t.seed,
        heroId: t.heroId,
        calamityLevel: t.calamityLevel,
        bot: t.bot,
        balanceOverrides: t.balanceOverrides,
      })
    );
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'prism-sim-'));
  const chunkSize = Math.ceil(tasks.length / cpuCount);
  const selfScript = path.resolve(process.cwd(), 'src/sim/cli.ts');
  const tsxBin = path.resolve(process.cwd(), 'node_modules/.bin/tsx');
  const cmd = fs.existsSync(tsxBin) ? tsxBin : 'npx';
  const baseArgs = fs.existsSync(tsxBin) ? [selfScript] : ['tsx', selfScript];

  try {
    const promises: Array<Promise<SimRunSummary[]>> = [];
    for (let w = 0; w < cpuCount; w++) {
      const slice = tasks.slice(w * chunkSize, (w + 1) * chunkSize);
      if (slice.length === 0) continue;
      const taskFile = path.join(tmpDir, `tasks-${w}.json`);
      const outFile = path.join(tmpDir, `out-${w}.json`);
      fs.writeFileSync(taskFile, JSON.stringify({ tasks: slice, outFile }));

      promises.push(
        new Promise((resolve, reject) => {
          const child = spawn(cmd, [...baseArgs, '--worker-task-file', taskFile], {
            stdio: ['ignore', 'ignore', 'pipe'],
          });
          let stderr = '';
          child.stderr.on('data', (d) => {
            stderr += String(d);
          });
          child.on('exit', (code) => {
            if (code !== 0) {
              reject(new Error(`[sim worker ${label} #${w}] exited ${code}: ${stderr}`));
              return;
            }
            resolve(JSON.parse(fs.readFileSync(outFile, 'utf8')) as SimRunSummary[]);
          });
        })
      );
    }

    const parts = await Promise.all(promises);
    const merged: SimRunSummary[] = [];
    for (const p of parts) merged.push(...p);
    console.log(`[sim] ${label}: completed ${merged.length} runs across ${promises.length} workers.`);
    return merged;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function countLv3Violations(runs: SimRunSummary[]): number {
  const m = aggregateBalanceReport(runs);
  let violations = 0;
  for (const a of m.augments) {
    if (a.lv3PickedCI.n > 0 && (a.lv3PickedCI.rate < 0.4 || a.lv3PickedCI.rate > 0.6)) violations++;
  }
  for (const r of m.relics) {
    if (r.lv3PickedCI.n > 0 && (r.lv3PickedCI.rate < 0.4 || r.lv3PickedCI.rate > 0.6)) violations++;
  }
  for (const c of m.curses) {
    if (c.lv3WithCurseCI.n > 0 && (c.lv3WithCurseCI.rate < 0.4 || c.lv3WithCurseCI.rate > 0.6)) violations++;
  }
  return violations;
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (args.workerTaskFile) {
    runWorkerFile(args.workerTaskFile);
    return;
  }

  const outDir = path.resolve(process.cwd(), args.outDir);
  fs.mkdirSync(outDir, { recursive: true });

  const t0 = Date.now();
  let calibrationMetricsSaved: ReturnType<typeof aggregateBalanceReport> | null = null;
  let heldOutRuns: SimRunSummary[] = [];
  let calibrationSeedRange = 'N/A';
  let calibrationCount = 0;
  let heldOutSeedRange = '';

  if (args.reuseCalibrationPath && fs.existsSync(args.reuseCalibrationPath)) {
    const cached = JSON.parse(fs.readFileSync(args.reuseCalibrationPath, 'utf8')) as {
      seedRange: string;
      runsCount: number;
      metrics: ReturnType<typeof aggregateBalanceReport>;
    };
    calibrationMetricsSaved = cached.metrics;
    calibrationSeedRange = cached.seedRange;
    calibrationCount = cached.runsCount;
    const valTasks = buildTaskGrid(args.validate, 100000, args.ascension, args.hero, args.bot);
    heldOutRuns = await runTasksParallel(valTasks, `held-out(${args.validate})`);
    heldOutSeedRange = `100001..${100000 + args.validate}`;
  } else if (args.runs > 0) {
    const tasks = buildTaskGrid(args.runs, 100000, args.ascension, args.hero, args.bot);
    heldOutRuns = await runTasksParallel(tasks, `single-batch(${args.runs})`);
    heldOutSeedRange = `100001..${100000 + args.runs}`;
  } else {
    const calTasks = buildTaskGrid(args.calibrate, 0, args.ascension, args.hero, args.bot);
    const valTasks = buildTaskGrid(args.validate, 100000, args.ascension, args.hero, args.bot);
    const calibrationRuns = await runTasksParallel(calTasks, `calibration(${args.calibrate})`);
    heldOutRuns = await runTasksParallel(valTasks, `held-out(${args.validate})`);
    calibrationSeedRange = `1..${args.calibrate}`;
    calibrationCount = calibrationRuns.length;
    heldOutSeedRange = `100001..${100000 + args.validate}`;
    if (calibrationRuns.length > 0) {
      calibrationMetricsSaved = aggregateBalanceReport(calibrationRuns);
      fs.writeFileSync(
        path.join(outDir, 'calibration-metrics.json'),
        JSON.stringify({ seedRange: calibrationSeedRange, runsCount: calibrationCount, metrics: calibrationMetricsSaved })
      );
    }
  }

  const heldOutMetrics = aggregateBalanceReport(heldOutRuns);
  const heldOutByBot: FullBalanceArtifact['heldOutByBot'] = {};
  for (const b of ['random', 'greedy', 'good'] as const) {
    const sub = heldOutRuns.filter((r) => r.bot === b);
    if (sub.length > 0) heldOutByBot[b] = aggregateBalanceReport(sub);
  }

  let calibrationCheck: FullBalanceArtifact['calibrationCheck'];
  if (calibrationMetricsSaved) {
    calibrationCheck = compareCalibrationVsHeldOut(calibrationMetricsSaved, heldOutMetrics);
  }

  // Prototype comparisons on exact same held-out seeds
  const prototypeComparisons: PrototypeComparisonEntry[] = [];
  if (args.withPrototypes && heldOutRuns.length >= 200) {
    const baselineViolations = countLv3Violations(heldOutRuns);
    const baselineHeroMap = new Map<string, number>();
    for (const h of HERO_CATALOG) {
      const sub = heldOutRuns.filter((r) => r.heroId === h.id);
      baselineHeroMap.set(h.id, sub.length ? sub.filter((r) => r.won).length / sub.length : 0);
    }

    const protoDefs: Array<{ id: string; label: string; overrides: SimBalanceOverrides }> = [
      {
        id: 'proto_a_hero_rebalance',
        label: 'Decision 1 Prototype: Hero Rebalance (Buff Vanguard reach/+6s shield & Duelist; trim Arcanist 10s->4s shield)',
        overrides: { heroBaselineMode: 'proto_rebalance' },
      },
      {
        id: 'proto_b_augment_rebalance',
        label: 'Decision 2 Prototype: Pool Rework (Buff Red trap thorns_bulwark & counter_guard; unblock Common Relics; cap twin_split)',
        overrides: { augmentRebalanceMode: 'proto_rebalance' },
      },
      {
        id: 'proto_c_map_streamlined',
        label: 'Decision 3 Prototype: Map Streamlining (Cut Siege 0.75%-mortality pinata branch in Expedition & Row 6 double campfire)',
        overrides: { mapPacingMode: 'proto_streamlined' },
      },
    ];

    const seedCount = args.runs > 0 ? args.runs : args.validate;
    for (const proto of protoDefs) {
      const pTasks = buildTaskGrid(seedCount, 100000, args.ascension, args.hero, args.bot, proto.overrides);
      const pRuns = await runTasksParallel(pTasks, proto.id);
      const pMetrics = aggregateBalanceReport(pRuns);
      const heroRates = HERO_CATALOG.map((h) => {
        const sub = pRuns.filter((r) => r.heroId === h.id);
        const after = sub.length ? Number((sub.filter((r) => r.won).length / sub.length).toFixed(4)) : 0;
        const before = Number((baselineHeroMap.get(h.id) ?? 0).toFixed(4));
        return {
          heroId: h.id,
          before,
          after,
          delta: Number((after - before).toFixed(4)),
        };
      });
      prototypeComparisons.push({
        id: proto.id,
        label: proto.label,
        baselineHeldOutWinRate: heldOutMetrics.overallCI.rate,
        protoHeldOutWinRate: pMetrics.overallCI.rate,
        deltaWinRate: Number((pMetrics.overallCI.rate - heldOutMetrics.overallCI.rate).toFixed(4)),
        baselineEntropyBits: heldOutMetrics.loadoutEntropy.entropyBits,
        protoEntropyBits: pMetrics.loadoutEntropy.entropyBits,
        heroRates,
        lv3OutOfBandCountBefore: baselineViolations,
        lv3OutOfBandCountAfter: countLv3Violations(pRuns),
      });
    }
  }

  let perf800p: Perf800pTelemetryReport | null = null;
  const perfPath = path.join(outDir, 'perf-800p-telemetry.json');
  if (fs.existsSync(perfPath)) {
    try {
      perf800p = JSON.parse(fs.readFileSync(perfPath, 'utf8')) as Perf800pTelemetryReport;
    } catch {
      perf800p = null;
    }
  }

  const artifact: FullBalanceArtifact = {
    generatedAt: new Date().toISOString(),
    rerunCommand: `npm run sim -- ${process.argv.slice(2).join(' ')}`.trim(),
    splitPolicy: {
      calibrationSeeds: calibrationSeedRange,
      heldOutSeeds: heldOutSeedRange,
      calibrationRuns: calibrationCount,
      heldOutRuns: heldOutRuns.length,
      note:
        calibrationCount > 0
          ? 'Main tables report exclusively the held-out validation seed set; calibration set is used only to compute reference Wilson 95% CIs.'
          : 'Single held-out batch reported directly.',
    },
    heldOutMetrics,
    heldOutByBot,
    calibrationCheck,
    prototypeComparisons,
    perf800p,
    ciGates: null,
  };

  const jsonPath = path.join(outDir, 'balance-report.json');
  const htmlPath = path.join(outDir, 'balance-report.html');
  fs.writeFileSync(jsonPath, JSON.stringify(artifact, null, 2));
  fs.writeFileSync(htmlPath, renderBalanceReportHtml(artifact));

  const elapsedSec = ((Date.now() - t0) / 1000).toFixed(2);
  console.log(
    `[sim] Done in ${elapsedSec}s -> ${jsonPath} & ${htmlPath} | Held-out overall win rate: ${(
      heldOutMetrics.overallCI.rate * 100
    ).toFixed(2)}% [${(heldOutMetrics.overallCI.lower * 100).toFixed(2)}%, ${(
      heldOutMetrics.overallCI.upper * 100
    ).toFixed(2)}%]`
  );
  // Reference catalog counts to prevent tree-shaking unused checks
  void AUGMENT_CATALOG.length;
  void RELIC_CATALOG.length;
  void CURSE_CATALOG.length;
  void execFileSync;
}

main().catch((err) => {
  console.error('[sim] Fatal error:', err);
  process.exit(1);
});
