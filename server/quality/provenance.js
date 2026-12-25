export const PROVENANCE_FIELDS = Object.freeze([
  'projectId',
  'qualityTaskId',
  'planId',
  'testPlanVersion',
  'profileId',
  'profileVersion',
  'provider',
  'capability',
  'sourceDigests',
  'commit',
  'definitionDigest',
  'regressionSetId',
  'regressionSetVersion',
  'hostExecutionId',
  'hostResultDigest',
]);

const FIELD_SET = new Set(PROVENANCE_FIELDS);

export function normalizeProvenance(provenance) {
  if (!provenance || typeof provenance !== 'object' || Array.isArray(provenance)) return {};
  const unknown = Object.keys(provenance).filter((key) => !FIELD_SET.has(key)).sort();
  const keys = [...PROVENANCE_FIELDS.filter((key) => Object.prototype.hasOwnProperty.call(provenance, key)), ...unknown];
  const normalized = {};
  for (const key of keys) {
    const value = provenance[key];
    if (value === undefined) continue;
    normalized[key] = key === 'sourceDigests' && Array.isArray(value)
      ? [...value].sort()
      : value && typeof value === 'object' ? structuredClone(value) : value;
  }
  return normalized;
}

function comparable(field, value) {
  if (field === 'sourceDigests') return JSON.stringify([...(Array.isArray(value) ? value : [])].sort());
  return JSON.stringify(value ?? null);
}

export function provenanceDifferences(actual = {}, expected = {}, options = {}) {
  const left = normalizeProvenance(actual);
  const right = normalizeProvenance(expected);
  const ignoreMissing = new Set(options.ignoreMissing || []);
  return PROVENANCE_FIELDS.filter((field) => {
    if (ignoreMissing.has(field) && (left[field] === undefined || left[field] === null)) return false;
    return comparable(field, left[field]) !== comparable(field, right[field]);
  });
}
