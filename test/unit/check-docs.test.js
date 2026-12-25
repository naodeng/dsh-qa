import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const script = path.resolve('scripts/check-docs.js');

function write(root, file, content) {
  const target = path.join(root, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
}

function makeDocsFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-check-docs-'));
  write(root, 'package.json', JSON.stringify({ name: 'fixture', version: '1.2.3' }, null, 2));
  write(root, 'README.md', [
    '# Fixture',
    '[![Version](https://img.shields.io/badge/version-1.2.3-informational)]()',
    '[English](./README_EN.md) · [中文指南](./docs/quality-workbench/user-guide-zh-CN.md)',
    '[section](./docs/guide.md#section)',
  ].join('\n'));
  write(root, 'README_EN.md', [
    '# Fixture',
    '[![Version](https://img.shields.io/badge/version-1.2.3-informational)]()',
    '[中文](./README.md) · [English guide](./docs/quality-workbench/user-guide-en.md)',
  ].join('\n'));
  write(root, 'docs/guide.md', '# Guide\n\n## Section\n');
  write(root, 'docs/quality-workbench/2026-09-15-version-map.md', '# Version map\n\nCurrent: `v1.2.3`\n');
  write(root, 'docs/quality-workbench/user-guide-zh-CN.md', '# 指南\n\n[English guide](./user-guide-en.md) · [English README](../../README_EN.md)\n');
  write(root, 'docs/quality-workbench/user-guide-en.md', '# Guide\n\n[中文指南](./user-guide-zh-CN.md) · [中文 README](../../README.md)\n');
  return root;
}

function run(root) {
  return spawnSync(process.execPath, [script, '--root', root], { encoding: 'utf8' });
}

test('documentation preflight passes a complete bilingual fixture and rejects a broken local link', () => {
  const root = makeDocsFixture();
  try {
    const passed = run(root);
    assert.equal(passed.status, 0, passed.stderr || passed.stdout);
    assert.match(passed.stdout, /local links/i);

    fs.appendFileSync(path.join(root, 'README.md'), '\n[broken](./docs/missing.md)\n');
    const broken = run(root);
    assert.notEqual(broken.status, 0);
    assert.match(`${broken.stdout}\n${broken.stderr}`, /missing\.md/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('documentation preflight rejects a version badge that differs from package.json', () => {
  const root = makeDocsFixture();
  try {
    const packagePath = path.join(root, 'package.json');
    const manifest = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    manifest.version = '9.9.9';
    fs.writeFileSync(packagePath, JSON.stringify(manifest, null, 2));

    const result = run(root);
    assert.notEqual(result.status, 0);
    assert.match(`${result.stdout}\n${result.stderr}`, /version|版本/i);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('package documentation preflight distinguishes repo-only links from missing entry links', () => {
  const root = makeDocsFixture();
  try {
    const packagePath = path.join(root, 'package.json');
    const manifest = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    manifest.files = [
      'README.md',
      'README_EN.md',
      'docs/guide.md',
      'docs/quality-workbench/user-guide-en.md',
      'docs/quality-workbench/user-guide-zh-CN.md',
    ];
    fs.writeFileSync(packagePath, JSON.stringify(manifest, null, 2));
    write(root, 'repo-only.md', '# Repository-only note\n');
    fs.appendFileSync(path.join(root, 'docs/guide.md'), '\n[repository note](../repo-only.md)\n');

    const passed = spawnSync(process.execPath, [script, '--root', root, '--package'], { encoding: 'utf8' });
    assert.equal(passed.status, 0, passed.stderr || passed.stdout);
    assert.match(passed.stdout, /repo-only/i);

    fs.appendFileSync(path.join(root, 'README.md'), '\n[missing from package](./repo-only.md)\n');
    const failed = spawnSync(process.execPath, [script, '--root', root, '--package'], { encoding: 'utf8' });
    assert.notEqual(failed.status, 0);
    assert.match(`${failed.stdout}\n${failed.stderr}`, /repo-only\.md/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
