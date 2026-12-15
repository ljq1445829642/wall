import { BalanceReportMetrics, HeldOutComparisonRow } from './metrics';

export interface Perf800pTelemetryReport {
  capturedAt: string;
  url: string;
  viewport: { width: number; height: number; pixelRatio: number };
  glRendererString: string;
  isSoftwareGl: boolean;
  hasGpuTimerQuery: boolean;
  shaderCompileMs: number;
  firstFrameRenderMs: number;
  sampleCount: number;
  renderCpuMs: { p50: number; p95: number; p99: number; p99_9: number; max: number };
  frameIntervalMs: { p50: number; p95: number; p99: number; p99_9: number; max: number };
  hitchOver50msCount: number;
  renderOver16_7Count: number;
  rendererInfo: {
    render: { calls: number; peakCalls: number; triangles: number; peakTriangles: number; lines: number; points: number };
    memory: { geometries: number; peakGeometries: number; textures: number; peakTextures: number; programs: number };
  };
  jsHeapMB: { initial: number; current: number; peak: number; deltaPeak: number };
  simTick: number;
  simPhase: string;
  measuredFps: number;
  frameDropOver16_7Count: number;
  totalLoopFrames: number;
}

export interface PrototypeComparisonEntry {
  id: string;
  label: string;
  baselineHeldOutWinRate: number;
  protoHeldOutWinRate: number;
  deltaWinRate: number;
  baselineEntropyBits: number;
  protoEntropyBits: number;
  heroRates: Array<{ heroId: string; before: number; after: number; delta: number }>;
  lv3OutOfBandCountBefore: number;
  lv3OutOfBandCountAfter: number;
}

export interface FullBalanceArtifact {
  generatedAt: string;
  rerunCommand: string;
  splitPolicy: {
    calibrationSeeds: string;
    heldOutSeeds: string;
    calibrationRuns: number;
    heldOutRuns: number;
    note: string;
  };
  heldOutMetrics: BalanceReportMetrics;
  heldOutByBot: {
    random?: BalanceReportMetrics;
    greedy?: BalanceReportMetrics;
    good?: BalanceReportMetrics;
  };
  calibrationCheck?: {
    overallWithinCI: boolean;
    overallCalibrationCI: BalanceReportMetrics['overallCI'];
    overallHeldOutCI: BalanceReportMetrics['overallCI'];
    heroCalamityChecks: HeldOutComparisonRow[];
    passCount: number;
    totalChecks: number;
  };
  prototypeComparisons?: PrototypeComparisonEntry[];
  perf800p?: Perf800pTelemetryReport | null;
  ciGates?: {
    passed: boolean;
    gates: Array<{ name: string; passed: boolean; detail: string }>;
  } | null;
}

function pct(v: number): string {
  return `${(v * 100).toFixed(2)}%`;
}

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderBalanceReportHtml(data: FullBalanceArtifact): string {
  const m = data.heldOutMetrics;
  const lv3OutAug = m.augments.filter(
    (a) => a.lv3PickedCI.n > 0 && (a.lv3PickedCI.rate < 0.4 || a.lv3PickedCI.rate > 0.6)
  );
  const lv3OutRel = m.relics.filter(
    (r) => r.lv3PickedCI.n > 0 && (r.lv3PickedCI.rate < 0.4 || r.lv3PickedCI.rate > 0.6)
  );
  const lv3OutCur = m.curses.filter(
    (c) => c.lv3WithCurseCI.n > 0 && (c.lv3WithCurseCI.rate < 0.4 || c.lv3WithCurseCI.rate > 0.6)
  );

  const heroRowsHtml = m.heroByCalamity
    .map(
      (r) => `<tr>
        <td>${esc(r.heroName)} (<code>${esc(r.heroId)}</code>)</td>
        <td>Lv.${r.calamityLevel}</td>
        <td>${r.ci.n}</td>
        <td>${r.ci.wins}</td>
        <td><strong>${pct(r.ci.rate)}</strong></td>
        <td>[${pct(r.ci.lower)}, ${pct(r.ci.upper)}]</td>
        <td>${r.avgFloorReached}</td>
        <td>${r.avgDurationSec}s</td>
      </tr>`
    )
    .join('\n');

  const augRowsHtml = [...m.augments]
    .sort((a, b) => b.pickedRuns - a.pickedRuns)
    .map((a) => {
      const lv3Fail = a.lv3PickedCI.n > 0 && (a.lv3PickedCI.rate < 0.4 || a.lv3PickedCI.rate > 0.6);
      return `<tr class="${lv3Fail ? 'warn-row' : ''}">
        <td>${esc(a.name)} (<code>${esc(a.id)}</code>)</td>
        <td>${esc(a.rarity)}</td>
        <td>${pct(a.offerRate)} (${a.offeredTotal})</td>
        <td>${pct(a.pickRateWhenOffered)} (${a.pickedTotal})</td>
        <td>${pct(a.pickedCI.rate)}</td>
        <td>${a.winRateDeltaWhenOffered >= 0 ? '+' : ''}${pct(a.winRateDeltaWhenOffered)}</td>
        <td>${a.lv3PickedCI.n > 0 ? `${pct(a.lv3PickedCI.rate)} (n=${a.lv3PickedCI.n})` : 'N/A (n=0)'}</td>
      </tr>`;
    })
    .join('\n');

  const relRowsHtml = [...m.relics]
    .sort((a, b) => b.pickedRuns - a.pickedRuns)
    .map((r) => {
      const lv3Fail = r.lv3PickedCI.n > 0 && (r.lv3PickedCI.rate < 0.4 || r.lv3PickedCI.rate > 0.6);
      return `<tr class="${lv3Fail ? 'warn-row' : ''}">
        <td>${esc(r.name)} (<code>${esc(r.id)}</code>)</td>
        <td>${esc(r.rarity)}</td>
        <td>${pct(r.offerRate)} (${r.offeredRuns})</td>
        <td>${pct(r.pickRateWhenOffered)} (${r.pickedRuns})</td>
        <td>${pct(r.pickedCI.rate)}</td>
        <td>${r.winRateDeltaVsOverall >= 0 ? '+' : ''}${pct(r.winRateDeltaVsOverall)}</td>
        <td>${r.lv3PickedCI.n > 0 ? `${pct(r.lv3PickedCI.rate)} (n=${r.lv3PickedCI.n})` : 'N/A (n=0)'}</td>
      </tr>`;
    })
    .join('\n');

  const curseRowsHtml = m.curses
    .map((c) => {
      const lv3Fail = c.lv3WithCurseCI.n > 0 && (c.lv3WithCurseCI.rate < 0.4 || c.lv3WithCurseCI.rate > 0.6);
      return `<tr class="${lv3Fail ? 'warn-row' : ''}">
        <td>${esc(c.name)} (<code>${esc(c.id)}</code>)</td>
        <td>${c.appliedRuns} (${pct(c.appliedRate)})</td>
        <td>${pct(c.withCurseCI.rate)}</td>
        <td>${c.winRateDeltaVsOverall >= 0 ? '+' : ''}${pct(c.winRateDeltaVsOverall)}</td>
        <td>${c.lv3WithCurseCI.n > 0 ? `${pct(c.lv3WithCurseCI.rate)} (n=${c.lv3WithCurseCI.n})` : 'N/A (n=0)'}</td>
      </tr>`;
    })
    .join('\n');

  const floorRowsHtml = m.floorMortalityCurve
    .map(
      (f) => `<tr>
        <td>Floor ${f.floor}</td>
        <td>${f.entries}</td>
        <td>${f.clears}</td>
        <td>${f.deaths}</td>
        <td><strong>${pct(f.floorMortalityRate)}</strong></td>
        <td><code>${esc(JSON.stringify(f.deathCauses))}</code></td>
      </tr>`
    )
    .join('\n');

  const combatRuleRowsHtml = (m.combatRuleStats || [])
    .map(
      (r) => `<tr>
        <td><code>${esc(r.combatRule)}</code></td>
        <td>${r.entries}</td>
        <td>${r.clears}</td>
        <td>${r.deaths}</td>
        <td><strong>${pct(r.mortalityRate)}</strong></td>
        <td>${r.avgDurationSec}s</td>
      </tr>`
    )
    .join('\n');

  const dmgRowsHtml = m.damageAttribution
    .map(
      (d) => `<tr>
        <td><code>${esc(d.source)}</code></td>
        <td>${d.totalDamage.toLocaleString()}</td>
        <td><strong>${d.sharePct.toFixed(2)}%</strong></td>
      </tr>`
    )
    .join('\n');

  const botRowsHtml = Object.entries(m.byBot)
    .map(
      ([bot, b]) => `<tr>
        <td><code>${esc(bot)}</code></td>
        <td>${b.n}</td>
        <td>${b.wins}</td>
        <td><strong>${pct(b.rate)}</strong></td>
        <td>[${pct(b.lower)}, ${pct(b.upper)}]</td>
        <td>${b.avgFloor}</td>
        <td>${b.avgDurationSec}s</td>
      </tr>`
    )
    .join('\n');

  const protoHtml = data.prototypeComparisons?.length
    ? `<h2>Phase 4 Prototype Re-Evaluation (Same 2,000 Held-Out Seeds)</h2>
       <table><thead><tr><th>Prototype</th><th>Baseline Win Rate</th><th>Proto Win Rate</th><th>Delta</th><th>Entropy (Before -> After)</th><th>Lv.3 Out-of-Band Items</th></tr></thead><tbody>
       ${data.prototypeComparisons
         .map(
           (p) => `<tr>
             <td><strong>${esc(p.label)}</strong> (<code>${esc(p.id)}</code>)</td>
             <td>${pct(p.baselineHeldOutWinRate)}</td>
             <td>${pct(p.protoHeldOutWinRate)}</td>
             <td>${p.deltaWinRate >= 0 ? '+' : ''}${pct(p.deltaWinRate)}</td>
             <td>${p.baselineEntropyBits.toFixed(3)} -> ${p.protoEntropyBits.toFixed(3)} bits</td>
             <td>${p.lv3OutOfBandCountBefore} -> ${p.lv3OutOfBandCountAfter}</td>
           </tr>`
         )
         .join('\n')}
       </tbody></table>`
    : '';

  const perfHtml = data.perf800p
    ? `<h2>Phase 3: 800p (1280×800) Frame Budget Trace</h2>
       <p>GL Renderer: <code>${esc(data.perf800p.glRendererString)}</code> | Software GL: <strong>${data.perf800p.isSoftwareGl}</strong> | <code>EXT_disjoint_timer_query_webgl2</code>: <strong>${data.perf800p.hasGpuTimerQuery}</strong></p>
       <ul>
         <li>Render CPU ms (n=${data.perf800p.sampleCount}): p50=${data.perf800p.renderCpuMs.p50}ms | p99=${data.perf800p.renderCpuMs.p99}ms | p99.9=${data.perf800p.renderCpuMs.p99_9}ms | max=${data.perf800p.renderCpuMs.max}ms</li>
         <li>Frame Interval ms: p50=${data.perf800p.frameIntervalMs.p50}ms | p99=${data.perf800p.frameIntervalMs.p99}ms | p99.9=${data.perf800p.frameIntervalMs.p99_9}ms</li>
         <li>Shader Compile: ${data.perf800p.shaderCompileMs}ms | First Frame Render: ${data.perf800p.firstFrameRenderMs}ms | &gt;50ms Hitches: ${data.perf800p.hitchOver50msCount}</li>
         <li><code>renderer.info</code>: draw calls=${data.perf800p.rendererInfo.render.calls} (peak ${data.perf800p.rendererInfo.render.peakCalls}), triangles=${data.perf800p.rendererInfo.render.triangles} (peak ${data.perf800p.rendererInfo.render.peakTriangles}), geometries=${data.perf800p.rendererInfo.memory.geometries}, textures=${data.perf800p.rendererInfo.memory.textures}, programs=${data.perf800p.rendererInfo.memory.programs}</li>
         <li>JS Heap MB: initial=${data.perf800p.jsHeapMB.initial}, peak=${data.perf800p.jsHeapMB.peak}, deltaPeak=${data.perf800p.jsHeapMB.deltaPeak}</li>
       </ul>`
    : `<p><em>800p performance trace not attached yet (run Playwright 800p trace collector).</em></p>`;

  const gateHtml = data.ciGates
    ? `<h2>External Referee CI Gates: ${data.ciGates.passed ? '<span style="color:#15803d">PASSED</span>' : '<span style="color:#b91c1c">FAILED</span>'}</h2>
       <ul>${data.ciGates.gates
         .map(
           (g) =>
             `<li><strong>${g.passed ? 'PASS' : 'FAIL'}</strong> · ${esc(g.name)} — ${esc(g.detail)}</li>`
         )
         .join('\n')}</ul>`
    : '';

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>《星陨破阵》量化平衡与性能审计报告 (Held-Out)</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; margin: 28px auto; max-width: 1180px; padding: 0 20px; background: #f7f4ec; color: #1f1b18; line-height: 1.5; }
    h1, h2 { border-bottom: 2px solid #d4c6ab; padding-bottom: 6px; margin-top: 28px; }
    code { background: #eae2d0; padding: 2px 5px; border-radius: 4px; font-size: 0.9em; }
    table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 0.9rem; background: #fffdf8; }
    th, td { border: 1px solid #d9ceb7; padding: 7px 10px; text-align: left; }
    th { background: #efe6d3; }
    .warn-row { background: #fee2e2; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 16px 0; }
    .kpi { background: #fffdf8; border: 1px solid #d9ceb7; padding: 12px; border-radius: 6px; }
    .kpi .label { font-size: 0.8rem; color: #6e6353; }
    .kpi .val { font-size: 1.35rem; font-weight: 700; margin-top: 4px; }
  </style>
</head>
<body>
  <h1>《星陨破阵》量化平衡与性能审计报告</h1>
  <p>Generated: <code>${esc(data.generatedAt)}</code></p>
  <p>Rerun command: <code>${esc(data.rerunCommand)}</code></p>
  <p>Held-out policy: ${esc(data.splitPolicy.note)} (Calibration: ${data.splitPolicy.calibrationRuns} runs on seeds ${esc(data.splitPolicy.calibrationSeeds)}; Reported below: <strong>${data.splitPolicy.heldOutRuns} held-out runs</strong> on seeds ${esc(data.splitPolicy.heldOutSeeds)})</p>

  <div class="kpi-grid">
    <div class="kpi"><div class="label">Held-Out Overall Win Rate</div><div class="val">${pct(m.overallCI.rate)}</div><div>CI [${pct(m.overallCI.lower)}, ${pct(m.overallCI.upper)}]</div></div>
    <div class="kpi"><div class="label">Final Loadout Shannon Entropy</div><div class="val">${m.loadoutEntropy.entropyBits} / ${m.loadoutEntropy.maxEntropyBits} bits</div><div>Evenness: ${(m.loadoutEntropy.evenness * 100).toFixed(1)}%</div></div>
    <div class="kpi"><div class="label">Run Duration (p50 / p90)</div><div class="val">${m.durationSecDistribution.p50}s / ${m.durationSecDistribution.p90}s</div><div>Mean: ${m.durationSecDistribution.mean}s (max ${m.durationSecDistribution.max}s)</div></div>
    <div class="kpi"><div class="label">Lv.3 40–60% Violations</div><div class="val">${lv3OutAug.length + lv3OutRel.length + lv3OutCur.length}</div><div>Aug=${lv3OutAug.length}, Rel=${lv3OutRel.length}, Cur=${lv3OutCur.length}</div></div>
  </div>

  ${gateHtml}

  <h2>Bot Tier Breakdown (Held-Out)</h2>
  <table><thead><tr><th>Bot Tier</th><th>Runs</th><th>Wins</th><th>Win Rate</th><th>Wilson 95% CI</th><th>Avg Floor</th><th>Avg Duration</th></tr></thead><tbody>${botRowsHtml}</tbody></table>

  <h2>Hero × Calamity Win Rates (Held-Out, Wilson 95% CI)</h2>
  <table><thead><tr><th>Hero</th><th>Calamity</th><th>Runs</th><th>Wins</th><th>Win Rate</th><th>Wilson 95% CI</th><th>Avg Floor</th><th>Avg Duration</th></tr></thead><tbody>${heroRowsHtml}</tbody></table>

  ${
    data.calibrationCheck
      ? `<h2>8,000-Seed Calibration vs 2,000-Seed Held-Out CI Consistency</h2>
         <p>Overall Held-Out (${pct(data.calibrationCheck.overallHeldOutCI.rate)}) within 8k Wilson CI [${pct(data.calibrationCheck.overallCalibrationCI.lower)}, ${pct(data.calibrationCheck.overallCalibrationCI.upper)}]: <strong>${data.calibrationCheck.overallWithinCI}</strong> | Hero×Calamity cells inside 8k CI: <strong>${data.calibrationCheck.passCount}/${data.calibrationCheck.totalChecks}</strong></p>`
      : ''
  }

  <h2>Augments (Offer Rate / Pick Rate / Win Rate Delta / Lv.3 Gate)</h2>
  <table><thead><tr><th>Augment</th><th>Rarity</th><th>Offer Rate</th><th>Pick Rate</th><th>Picked Win Rate</th><th>Delta (vs Not Picked)</th><th>Lv.3 Win Rate</th></tr></thead><tbody>${augRowsHtml}</tbody></table>

  <h2>Relics (Offer Rate / Pick Rate / Win Rate Delta / Lv.3 Gate)</h2>
  <table><thead><tr><th>Relic</th><th>Rarity</th><th>Offer Rate</th><th>Pick Rate</th><th>Picked Win Rate</th><th>Delta (vs Overall)</th><th>Lv.3 Win Rate</th></tr></thead><tbody>${relRowsHtml}</tbody></table>

  <h2>Curses</h2>
  <table><thead><tr><th>Curse</th><th>Applied Runs</th><th>Win Rate w/ Curse</th><th>Delta (vs Overall)</th><th>Lv.3 Win Rate</th></tr></thead><tbody>${curseRowsHtml}</tbody></table>

  <h2>Per-Floor Mortality Curve</h2>
  <table><thead><tr><th>Floor</th><th>Entries</th><th>Clears</th><th>Deaths</th><th>Floor Mortality</th><th>Death Causes</th></tr></thead><tbody>${floorRowsHtml}</tbody></table>

  <h2>Encounter Mode Breakdown (Expedition Nodes)</h2>
  <table><thead><tr><th>Combat Rule</th><th>Entries</th><th>Clears</th><th>Deaths</th><th>Mortality</th><th>Avg Duration</th></tr></thead><tbody>${combatRuleRowsHtml}</tbody></table>

  <h2>Damage Source Attribution</h2>
  <table><thead><tr><th>Source</th><th>Total Effective Damage</th><th>Share %</th></tr></thead><tbody>${dmgRowsHtml}</tbody></table>

  ${protoHtml}
  ${perfHtml}
</body>
</html>`;
}
