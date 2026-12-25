import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const script = path.resolve('scripts/check-syntax.js');

function runCheck(target) {
  return spawnSync(process.execPath, [script, target], { cwd: process.cwd(), encoding: 'utf8' });
}

test('syntax preflight passes valid files and rejects a broken sample', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-check-syntax-'));
  try {
    const valid = path.join(directory, 'valid.mjs');
    const broken = path.join(directory, 'broken.mjs');
    fs.writeFileSync(valid, 'export const value = 1;\n');
    fs.writeFileSync(broken, 'export const value = ;\n');

    const passed = runCheck(valid);
    assert.equal(passed.status, 0, passed.stderr || passed.stdout);
    assert.match(passed.stdout, /1/);

    const failed = runCheck(broken);
    assert.notEqual(failed.status, 0);
    assert.match(`${failed.stdout}\n${failed.stderr}`, /broken\.mjs/);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('directory collection checks nested source files and skips generated directories', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-check-syntax-tree-'));
  try {
    fs.mkdirSync(path.join(directory, 'nested'), { recursive: true });
    fs.mkdirSync(path.join(directory, 'node_modules'), { recursive: true });
    fs.mkdirSync(path.join(directory, 'results'), { recursive: true });
    fs.writeFileSync(path.join(directory, 'nested', 'valid.js'), 'const valid = 1;\n');
    fs.writeFileSync(path.join(directory, 'node_modules', 'ignored.js'), 'const ignored = ;\n');
    fs.writeFileSync(path.join(directory, 'results', 'ignored.js'), 'const ignored = ;\n');

    const result = runCheck(directory);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.match(result.stdout, /1/);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
