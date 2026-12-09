#!/usr/bin/env node
/**
 * generate_report.js — Generate a Markdown eval report
 *
 * Usage: node generate_report.js <results.json> [--baseline <baseline.json>] [--metrics <metrics.json>]
 *
 * Output: Markdown report to stdout + writes .eval-report.md
 */

const fs = require('fs');
const path = require('path');

function loadJson(p) {
  if (!p || !fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function fmtPct(x) {
  return x === null || x === undefined ? 'N/A' : (x * 100).toFixed(1) + '%';
}

function generate(results, metrics, baseline) {
  const lines = [`# Eval Report`, ``, `Generated at: ${new Date().toISOString()}`, ``];

  // Overall metrics table
  lines.push('## Overall Metrics', '');
  if (metrics) {
    lines.push('| Metric | Current' + (baseline ? ' | Baseline | Delta' : '') + ' |');
    lines.push('|------|-----' + (baseline ? '|------|------' : '') + ' |');
    const cur = metrics.trigger_metrics;
    const base = baseline ? baseline.trigger_metrics : null;
    const diff = (a, b) => (a !== null && b !== null ? ((a - b) * 100).toFixed(1) + 'pp' : '—');
    lines.push(`| Hit rate (recall) | ${fmtPct(cur.recall)}${base ? ` | ${fmtPct(base.recall)} | ${diff(cur.recall, base.recall)}` : ''} |`);
    lines.push(`| False positive rate (FPR) | ${fmtPct(cur.fpr)}${base ? ` | ${fmtPct(base.fpr)} | ${diff(cur.fpr, base.fpr)}` : ''} |`);
    const ac = metrics.assertion_metrics;
    const ab = baseline ? baseline.assertion_metrics : null;
    lines.push(`| Assertion pass rate | ${fmtPct(ac.pass_rate)}${base ? ` | ${fmtPct(ab.pass_rate)} | ${diff(ac.pass_rate, ab.pass_rate)}` : ''} |`);
    const ec = metrics.efficiency;
    const eb = baseline ? baseline.efficiency : null;
    lines.push(`| Avg tokens | ${ec.avg_tokens.toFixed(0)}${eb ? ` | ${eb.avg_tokens.toFixed(0)} | ${(ec.avg_tokens - eb.avg_tokens).toFixed(0)}` : ''} |`);
    lines.push(`| Avg turns | ${ec.avg_turns.toFixed(1)}${eb ? ` | ${eb.avg_turns.toFixed(1)} | ${(ec.avg_turns - eb.avg_turns).toFixed(1)}` : ''} |`);
  } else {
    lines.push('(No metrics provided; skipping the metrics table)');
  }
  lines.push('');

  // Detailed results
  lines.push('## Detailed Results', '');
  lines.push('| # | prompt | Expected trigger | Actual trigger | assertion | Pass |');
  lines.push('|---|--------|---------|---------|-----------|------|');
  results.forEach((r, i) => {
    const prompt = r.prompt.length > 40 ? r.prompt.slice(0, 37) + '...' : r.prompt;
    const pass = r.assertion ? (r.assertion_pass ? '✓' : '✗') : '—';
    lines.push(`| ${i + 1} | ${prompt} | ${r.expected_trigger ? '✓' : '✗'} | ${r.actual_trigger ? '✓' : '✗'} | ${r.assertion ? 'Yes' : '—'} | ${pass} |`);
  });
  lines.push('');

  // Failure analysis
  const failures = results.filter((r) => r.expected_trigger !== r.actual_trigger || (r.assertion && !r.assertion_pass));
  if (failures.length > 0) {
    lines.push('## Failure Analysis', '');
    failures.forEach((r, i) => {
      lines.push(`### Failure ${i + 1}`);
      lines.push(`- **prompt**: ${r.prompt}`);
      if (r.expected_trigger !== r.actual_trigger) {
        lines.push(`- **Trigger issue**: expected ${r.expected_trigger}, got ${r.actual_trigger}`);
      }
      if (r.assertion && !r.assertion_pass) {
        lines.push(`- **assertion failed**: ${r.assertion}`);
      }
      if (r.output) {
        lines.push(`- **Output excerpt**: ${r.output.slice(0, 200)}${r.output.length > 200 ? '...' : ''}`);
      }
      lines.push('');
    });
  } else {
    lines.push('## Failure Analysis', '', '✓ No failed cases', '');
  }

  // Conclusions and recommendations
  lines.push('## Conclusions', '');
  if (metrics) {
    if (metrics.trigger_metrics.recall !== null && metrics.trigger_metrics.recall < 0.7) {
      lines.push('- ⚠️ Hit rate is low; use `skill-description-optimizer` to improve triggering');
    }
    if (metrics.trigger_metrics.fpr !== null && metrics.trigger_metrics.fpr > 0.3) {
      lines.push('- ⚠️ False positive rate is high; use `skill-description-optimizer` to add negative triggers');
    }
    if (metrics.assertion_metrics.pass_rate !== null && metrics.assertion_metrics.pass_rate < 0.7) {
      lines.push('- ⚠️ Assertion pass rate is low; use `skill-refactor` to rework the SKILL.md content');
    }
    if (lines[lines.length - 1] === '') lines.push('- ✓ All metrics look good');
  }

  return lines.join('\n');
}

function main() {
  const args = process.argv.slice(2);
  const resultsPath = args[0];
  if (!resultsPath) {
    console.error('Usage: node generate_report.js <results.json> [--baseline <baseline.json>] [--metrics <metrics.json>]');
    process.exit(1);
  }

  const results = loadJson(resultsPath);
  const baselineIdx = args.indexOf('--baseline');
  const metricsIdx = args.indexOf('--metrics');
  const baseline = baselineIdx !== -1 ? loadJson(args[baselineIdx + 1]) : null;
  const metrics = metricsIdx !== -1
    ? loadJson(args[metricsIdx + 1])
    : loadJson(resultsPath.replace(/\.json$/, '') + '.metrics.json');

  const report = generate(results, metrics, baseline);
  console.log(report);
  const outFile = path.join(process.cwd(), '.eval-report.md');
  fs.writeFileSync(outFile, report);
  console.error(`\n→ Report written to ${outFile}`);
}

main();
