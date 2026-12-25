import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeProvenance, provenanceDifferences } from '../../server/quality/provenance.js';

test('normalizes provenance without inventing missing historical fields', () => {
  const normalized = normalizeProvenance({
    commit: 'abc123',
    sourceDigests: ['source-b', 'source-a'],
    qualityTaskId: 'qt_1',
    custom: { b: 2, a: 1 },
  });

  assert.deepEqual(normalized, {
    qualityTaskId: 'qt_1',
    sourceDigests: ['source-a', 'source-b'],
    commit: 'abc123',
    custom: { b: 2, a: 1 },
  });
  assert.deepEqual(Object.keys(normalized), ['qualityTaskId', 'sourceDigests', 'commit', 'custom']);
  assert.equal('projectId' in normalized, false);
  assert.equal('definitionDigest' in normalized, false);
  assert.deepEqual(normalizeProvenance(undefined), {});
});

test('identifies task, source, commit, plan, profile, regression, and definition changes', () => {
  const baseline = {
    projectId: 'prj_1',
    qualityTaskId: 'qt_1',
    planId: 'plan_1',
    testPlanVersion: 1,
    profileId: 'profile_1',
    profileVersion: 1,
    sourceDigests: ['source-a'],
    commit: 'abc123',
    definitionDigest: 'definition-a',
    regressionSetVersion: 1,
  };

  for (const [field, value] of [
    ['projectId', 'prj_2'],
    ['qualityTaskId', 'qt_2'],
    ['planId', 'plan_2'],
    ['testPlanVersion', 2],
    ['profileId', 'profile_2'],
    ['profileVersion', 2],
    ['sourceDigests', ['source-b']],
    ['commit', 'def456'],
    ['definitionDigest', 'definition-b'],
    ['regressionSetVersion', 2],
  ]) {
    assert.deepEqual(
      provenanceDifferences({ ...baseline, [field]: value }, baseline),
      [field],
      `${field} change should be stale`,
    );
  }
  assert.deepEqual(provenanceDifferences({ ...baseline, commit: 'changed', testPlanVersion: 2 }, baseline), ['testPlanVersion', 'commit']);
  assert.deepEqual(provenanceDifferences({ ...baseline, sourceDigests: ['source-a', 'source-a'] }, { ...baseline, sourceDigests: ['source-a'] }), ['sourceDigests']);
});

test('can tolerate legacy provenance that lacks task identity after ownership is resolved', () => {
  const legacyRun = { planId: 'plan_legacy', testPlanVersion: 1, commit: 'abc123', sourceDigests: [] };
  const current = { projectId: 'prj_1', qualityTaskId: 'qt_1', planId: 'plan_legacy', testPlanVersion: 1, commit: 'abc123', sourceDigests: [] };

  assert.deepEqual(provenanceDifferences(legacyRun, current, { ignoreMissing: ['projectId', 'qualityTaskId'] }), []);
  assert.deepEqual(provenanceDifferences({ ...legacyRun, qualityTaskId: 'qt_other' }, current, { ignoreMissing: ['projectId', 'qualityTaskId'] }), ['qualityTaskId']);
});
