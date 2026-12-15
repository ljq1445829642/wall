import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ReplayFile, runReplay } from '../game/replay';
import { createDefaultMetaState } from '../game/meta';
import { FullBalanceArtifact, Perf800pTelemetryReport, renderBalanceReportHtml } from './reportHtml';

interface GateResult {
  name: string;
  passed: boolean;
  detail: string;
}

function buildDeterministicSmokeReplay(seed: number): ReplayFile {
  return {
    version: 1,
    seed,
    heroId: 'vanguard',
    gameMode: 'expedition',
    calamityLevel: 2,
    directStage: 1,
    language: 'zh',
    metaState: createDefaultMetaState(),
    totalTicks: 240,
    actions: [],
    inputFrames: [
      { tick: 1, moveX: 0, moveY: 0, aimX: 480, aimY: 220, attackDown: true, parryHeld: false, attackJustPressed: true },
      { tick: 2, moveX: 0, moveY: 0, aimX: 480, aimY: 220, attackDown: false, parryHeld: false, attackJustReleased: true },
      { tick: 60, moveX: 0.8, moveY: -0.2, aimX: 520, aimY: 200, attackDown: false, parryHeld: false, dashJustPressed: true },
      { tick: 120, moveX: -0.6, moveY: 0, aimX: 380, aimY: 240, attackDown: false, parryHeld: true, parryJustPressed: true },
    ],
  };
}

function main(): void {
  const reportsDir = path.resolve(process.cwd(), 'reports');
  const balancePath = path.join(reportsDir, 'balance-report.json');
  const perfPath = path.join(reportsDir, 'perf-800p-telemetry.json');
  const gates: GateResult[] = [];

  // Gate 1: Replay determinism double-run equality
  try {
    const r1a = runReplay(buildDeterministicSmokeReplay(424242));
    const r1b = runReplay(buildDeterministicSmokeReplay(424242));
    assert.equal(r1a.finalHash, r1b.finalHash);
    const r2 = runReplay(buildDeterministicSmokeReplay(999991));
    assert.notEqual(r1a.finalHash, r2.finalHash);
    gates.push({
      name: 'Replay State-Hash Determinism (Double Run Same Seed)',
      passed: true,
      detail: `seed=424242 hashA=${r1a.finalHash} === hashB=${r1b.finalHash}; distinct seed=999991 -> ${r2.finalHash}`,
    });
  } catch (err) {
    gates.push({
      name: 'Replay State-Hash Determinism (Double Run Same Seed)',
      passed: false,
      detail: String(err),
    });
  }

  let balance: FullBalanceArtifact | null = null;
  if (fs.existsSync(balancePath)) {
    balance = JSON.parse(fs.readFileSync(balancePath, 'utf8')) as FullBalanceArtifact;

    // Gate 2: Held-out win rate falls inside 8,000-seed Wilson 95% CI
    if (balance.calibrationCheck) {
      const cc = balance.calibrationCheck;
      const cellFail = cc.heroCalamityChecks.filter((c) => !c.withinCalibrationCI);
      gates.push({
        name: 'Held-Out Win Rate Within 8,000-Seed Wilson 95% CI',
        passed: cc.overallWithinCI,
        detail: `Overall held-out ${(cc.overallHeldOutCI.rate * 100).toFixed(2)}% vs 8k CI [${(
          cc.overallCalibrationCI.lower * 100
        ).toFixed(2)}%, ${(cc.overallCalibrationCI.upper * 100).toFixed(2)}%]; per-cell pass=${cc.passCount}/${cc.totalChecks}${
          cellFail.length ? ` (out-of-CI cells: ${cellFail.map((f) => f.key).join(', ')})` : ''
        }`,
      });
    } else {
      gates.push({
        name: 'Held-Out Win Rate Within 8,000-Seed Wilson 95% CI',
        passed: false,
        detail: 'Missing calibrationCheck in balance-report.json (run with --calibrate 8000 --validate 2000).',
      });
    }

    // Gate 3: Lv.3 Augment / Relic / Curse Picked Win Rate in [40%, 60%]
    const violations: string[] = [];
    const m = balance.heldOutMetrics;
    for (const a of m.augments) {
      if (a.lv3PickedCI.n > 0 && (a.lv3PickedCI.rate < 0.4 || a.lv3PickedCI.rate > 0.6)) {
        violations.push(`augment:${a.id}=${(a.lv3PickedCI.rate * 100).toFixed(1)}%(n=${a.lv3PickedCI.n})`);
      }
    }
    for (const r of m.relics) {
      if (r.lv3PickedCI.n > 0 && (r.lv3PickedCI.rate < 0.4 || r.lv3PickedCI.rate > 0.6)) {
        violations.push(`relic:${r.id}=${(r.lv3PickedCI.rate * 100).toFixed(1)}%(n=${r.lv3PickedCI.n})`);
      }
    }
    for (const c of m.curses) {
      if (c.lv3WithCurseCI.n > 0 && (c.lv3WithCurseCI.rate < 0.4 || c.lv3WithCurseCI.rate > 0.6)) {
        violations.push(`curse:${c.id}=${(c.lv3WithCurseCI.rate * 100).toFixed(1)}%(n=${c.lv3WithCurseCI.n})`);
      }
    }
    gates.push({
      name: 'Lv.3 Augment / Relic / Curse Picked Win Rate in [40%, 60%]',
      passed: violations.length === 0,
      detail:
        violations.length === 0
          ? 'All sampled Lv.3 items within [40%, 60%].'
          : `${violations.length} out-of-band items: ${violations.join(', ')}`,
    });
  } else {
    gates.push({
      name: 'Balance Report Availability',
      passed: false,
      detail: `Missing ${balancePath}`,
    });
  }

  // Gate 4: 800p p99 <= 16.7ms and >50ms shader/frame hitches === 0
  let perf: Perf800pTelemetryReport | null = null;
  if (fs.existsSync(perfPath)) {
    perf = JSON.parse(fs.readFileSync(perfPath, 'utf8')) as Perf800pTelemetryReport;
    const p99Cpu = perf.renderCpuMs.p99;
    const p99Interval = perf.frameIntervalMs.p99;
    const hitches = perf.hitchOver50msCount;
    const perfPassed = p99Cpu <= 16.7 && hitches === 0 && !perf.isSoftwareGl;
    gates.push({
      name: '800p Frame Budget (p99 <= 16.7ms, >50ms hitch = 0, Real GPU)',
      passed: perfPassed,
      detail: `GL="${perf.glRendererString}" (softwareGl=${perf.isSoftwareGl}), renderCpu p99=${p99Cpu}ms, frameInterval p99=${p99Interval}ms, >50ms hitches=${hitchStatus(perf)}`,
    });
  } else {
    gates.push({
      name: '800p Frame Budget (p99 <= 16.7ms, >50ms hitch = 0, Real GPU)',
      passed: false,
      detail: `Missing ${perfPath}`,
    });
  }

  const allPassed = gates.every((g) => g.passed);
  const gateSummary = {
    checkedAt: new Date().toISOString(),
    passed: allPassed,
    gates,
  };

  fs.mkdirSync(reportsDir, { recursive: true });
  fs.writeFileSync(path.join(reportsDir, 'ci-gate-result.json'), JSON.stringify(gateSummary, null, 2));

  if (balance) {
    balance.perf800p = perf;
    balance.ciGates = { passed: allPassed, gates };
    fs.writeFileSync(balancePath, JSON.stringify(balance, null, 2));
    fs.writeFileSync(path.join(reportsDir, 'balance-report.html'), renderBalanceReportHtml(balance));
  }

  for (const g of gates) {
    console.log(`[CI GATE] ${g.passed ? 'PASS' : 'FAIL'} | ${g.name} :: ${g.detail}`);
  }
  if (!allPassed) {
    console.error('[CI GATE] One or more External Referee gates failed.');
    process.exit(1);
  }
}

function hitchStatus(perf: Perf800pTelemetryReport): string {
  return `${perf.hitchOver50msCount} (compile=${perf.shaderCompileMs}ms, firstFrame=${perf.firstFrameRenderMs}ms)`;
}

main();
