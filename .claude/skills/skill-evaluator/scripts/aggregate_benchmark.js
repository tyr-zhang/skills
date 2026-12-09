#!/usr/bin/env node
/**
 * aggregate_benchmark.js — Aggregate eval results and compute quantitative metrics
 *
 * Input: results.json (written by Claude after collecting subagent outputs)
 * Output: metrics.json + a human-readable summary
 *
 * results.json format:
 * [
 *   {
 *     "case_index": 0,
 *     "prompt": "...",
 *     "expected_trigger": true,
 *     "actual_trigger": true,
 *     "output": "...",
 *     "output_tokens": 350,
 *     "turns": 3,
 *     "assertion": "should output the SKILL.md skeleton",
 *     "assertion_pass": true
 *   }
 * ]
 *
 * Usage: node aggregate_benchmark.js <results.json>
 */

const fs = require('fs');

function aggregate(results) {
  const total = results.length;
  const shouldTrigger = results.filter((r) => r.expected_trigger === true);
  const shouldNotTrigger = results.filter((r) => r.expected_trigger === false);
  const withAssertion = results.filter((r) => r.assertion);

  const correctTriggers = shouldTrigger.filter((r) => r.actual_trigger === true).length;
  const wrongTriggers = shouldNotTrigger.filter((r) => r.actual_trigger === true).length;
  const assertionPassed = withAssertion.filter((r) => r.assertion_pass === true).length;

  const triggered = results.filter((r) => r.actual_trigger === true);
  const tokens = triggered.map((r) => r.output_tokens || 0).filter((t) => t > 0);
  const turns = triggered.map((r) => r.turns || 0).filter((t) => t > 0);

  const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
  const std = (arr) => {
    if (arr.length < 2) return 0;
    const m = mean(arr);
    return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length);
  };

  return {
    total,
    trigger_metrics: {
      recall: shouldTrigger.length ? correctTriggers / shouldTrigger.length : null,
      fpr: shouldNotTrigger.length ? wrongTriggers / shouldNotTrigger.length : null,
      correct_triggers: correctTriggers,
      total_should_trigger: shouldTrigger.length,
      wrong_triggers: wrongTriggers,
      total_should_not_trigger: shouldNotTrigger.length,
    },
    assertion_metrics: {
      pass_rate: withAssertion.length ? assertionPassed / withAssertion.length : null,
      passed: assertionPassed,
      total: withAssertion.length,
    },
    efficiency: {
      avg_tokens: mean(tokens),
      std_tokens: std(tokens),
      avg_turns: mean(turns),
      std_turns: std(turns),
      sample_size: tokens.length,
    },
  };
}

function main() {
  const resultsPath = process.argv[2];
  if (!resultsPath) {
    console.error('Usage: node aggregate_benchmark.js <results.json>');
    process.exit(1);
  }
  const results = JSON.parse(fs.readFileSync(resultsPath, 'utf8'));
  const metrics = aggregate(results);

  // JSON output
  const outPath = resultsPath.replace(/\.json$/, '') + '.metrics.json';
  fs.writeFileSync(outPath, JSON.stringify(metrics, null, 2));
  console.log(JSON.stringify(metrics, null, 2));
  console.error(`\n→ Metrics written to ${outPath}`);

  // Human-readable summary
  const lines = [
    '## Eval Metrics Summary',
    '',
    `**Total cases**: ${metrics.total}`,
    '',
    '### Trigger Metrics',
    `- Hit rate (recall): ${metrics.trigger_metrics.recall !== null ? (metrics.trigger_metrics.recall * 100).toFixed(1) + '%' : 'N/A'} (${metrics.trigger_metrics.correct_triggers}/${metrics.trigger_metrics.total_should_trigger})`,
    `- False positive rate (FPR): ${metrics.trigger_metrics.fpr !== null ? (metrics.trigger_metrics.fpr * 100).toFixed(1) + '%' : 'N/A'} (${metrics.trigger_metrics.wrong_triggers}/${metrics.trigger_metrics.total_should_not_trigger})`,
    '',
    '### Assertion Metrics',
    `- Pass rate: ${metrics.assertion_metrics.pass_rate !== null ? (metrics.assertion_metrics.pass_rate * 100).toFixed(1) + '%' : 'N/A'} (${metrics.assertion_metrics.passed}/${metrics.assertion_metrics.total})`,
    '',
    '### Efficiency Metrics',
    `- Avg tokens: ${metrics.efficiency.avg_tokens.toFixed(0)} ± ${metrics.efficiency.std_tokens.toFixed(0)} (n=${metrics.efficiency.sample_size})`,
    `- Avg turns: ${metrics.efficiency.avg_turns.toFixed(1)} ± ${metrics.efficiency.std_turns.toFixed(1)}`,
  ];
  console.error(lines.join('\n'));
}

main();
