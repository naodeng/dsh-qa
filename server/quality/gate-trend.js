import { presentGate } from './gate.js';

export function buildGateTrend(project, qualityTaskId, at = new Date()) {
  const series = (project.gates || []).filter((gate) => gate.kind === 'computed' && gate.qualityTaskId === qualityTaskId).sort((a, b) => String(a.calculatedAt).localeCompare(String(b.calculatedAt)) || String(a.id).localeCompare(String(b.id))).map((rawGate) => {
    const gate = presentGate(rawGate, at);
    return {
      id: gate.id,
      verdict: gate.verdict,
      rulesetVersion: gate.rulesetVersion || 'gate-rules-v1',
      ...(gate.originalVerdict ? { originalVerdict: gate.originalVerdict } : {}),
      calculatedAt: gate.calculatedAt,
      checks: structuredClone(gate.checks || []),
    };
  });
  const counts = { PASS: 0, WARN: 0, BLOCK: 0 };
  for (const point of series) if (point.verdict in counts) counts[point.verdict] += 1;
  let consecutiveBlock = 0;
  for (const point of [...series].reverse()) { if (point.verdict !== 'BLOCK') break; consecutiveBlock += 1; }
  return { qualityTaskId, series, counts, consecutiveBlock };
}
