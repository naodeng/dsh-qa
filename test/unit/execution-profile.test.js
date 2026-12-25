import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeProject } from '../helpers/quality-fixtures.js';
import * as executionProfiles from '../../server/quality/execution-profile.js';

const { createExecutionProfile, createExecutionProfileVersion, resolveExecutionCommand, resolveExecutionTargets } = executionProfiles;

test('validates execution profiles and keeps immutable versions', () => {
  const workspacePath = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-profile-'));
  fs.mkdirSync(path.join(workspacePath, 'test/unit'), { recursive: true });
  fs.writeFileSync(path.join(workspacePath, 'test/unit/store.test.js'), '');
  const project = makeProject({ workspacePath });
  assert.throws(() => createExecutionProfile(project, { executor: 'shell', cwdRelative: '.' }), /executor/);
  assert.throws(() => createExecutionProfile(project, { executor: 'node-test', cwdRelative: '../outside' }), /工作区/);
  assert.throws(() => createExecutionProfile(project, { executor: 'node-test', cwdRelative: '.', targetFiles: ['test/unit/*.test.js'] }), /精确文件/);
  assert.throws(() => createExecutionProfile(project, { executor: 'node-test', cwdRelative: '.', targetFiles: ['test/unit/missing.test.js'] }), /不存在/);
  const v1 = createExecutionProfile(project, { name: 'unit', executor: 'node-test', cwdRelative: '.', targetFiles: ['test/unit/store.test.js'], networkIntent: 'none' });
  const v2 = createExecutionProfileVersion(project, v1.id, { timeoutMs: 120000 });
  assert.equal(v2.version, 2);
  assert.equal(v1.version, 1);
  assert.equal(typeof executionProfiles.currentExecutionProfileVersion, 'function');
  assert.deepEqual(executionProfiles.currentExecutionProfileVersion(v1), v2);
  assert.deepEqual(resolveExecutionCommand(project, v2, []), [process.execPath, '--test', 'test/unit/store.test.js']);
});

test('uses the current immutable profile version for execution settings', () => {
  const workspacePath = process.cwd();
  const project = makeProject({ workspacePath });
  const profile = createExecutionProfile(project, {
    name: 'v1', executor: 'node-test', cwdRelative: '.', targetFiles: ['test/fixtures/runner/fail.fixture.mjs'], networkIntent: 'none', timeoutMs: 10_000,
  });

  createExecutionProfileVersion(project, profile.id, {
    name: 'v2', targetFiles: ['test/fixtures/runner/pass.fixture.mjs'], timeoutMs: 20_000,
  });

  assert.equal(typeof executionProfiles.currentExecutionProfileVersion, 'function');
  const current = executionProfiles.currentExecutionProfileVersion(profile);
  assert.equal(current.version, 2);
  assert.equal(current.name, 'v2');
  assert.equal(current.timeoutMs, 20_000);
  assert.deepEqual(current.targetFiles, ['test/fixtures/runner/pass.fixture.mjs']);
});

test('bases each new profile version on the current version', () => {
  const workspacePath = process.cwd();
  const project = makeProject({ workspacePath });
  const profile = createExecutionProfile(project, {
    name: 'v1', executor: 'node-test', cwdRelative: '.', targetFiles: ['test/fixtures/runner/fail.fixture.mjs'], networkIntent: 'none', timeoutMs: 10_000,
  });
  createExecutionProfileVersion(project, profile.id, { name: 'v2', targetFiles: ['test/fixtures/runner/pass.fixture.mjs'] });

  createExecutionProfileVersion(project, profile.id, { timeoutMs: 30_000 });

  const current = executionProfiles.currentExecutionProfileVersion(profile);
  assert.equal(current.version, 3);
  assert.equal(current.name, 'v2');
  assert.equal(current.timeoutMs, 30_000);
  assert.deepEqual(current.targetFiles, ['test/fixtures/runner/pass.fixture.mjs']);
});

test('normalizes project-level host profiles while keeping legacy local profiles executable', () => {
  const project = makeProject({ workspacePath: process.cwd() });
  const host = createExecutionProfile(project, {
    name: 'browser host',
    kind: 'host',
    provider: 'browser-use',
    capabilities: ['navigate'],
    targetPolicy: { origins: ['https://example.test'] },
    artifactPolicy: { logs: true, screenshots: true, trace: true },
    timeoutMs: 30_000,
  });

  const currentHost = executionProfiles.currentExecutionProfileVersion(host);
  assert.equal(host.kind, 'host');
  assert.equal(currentHost.kind, 'host');
  assert.equal(currentHost.provider, 'browser-use');
  assert.deepEqual(currentHost.targetPolicy, { origins: ['https://example.test'], mcpTargets: [] });

  const local = createExecutionProfile(project, {
    name: 'local', executor: 'node-test', cwdRelative: '.', targetFiles: ['test/fixtures/runner/pass.fixture.mjs'], networkIntent: 'none',
  });
  assert.equal(executionProfiles.currentExecutionProfileVersion(local).executor, 'node-test');
  assert.deepEqual(resolveExecutionCommand(project, executionProfiles.currentExecutionProfileVersion(local)), [process.execPath, '--test', 'test/fixtures/runner/pass.fixture.mjs']);
});

test('does not expose nested host profile aliases across snapshots or version returns', () => {
  const project = makeProject({ workspacePath: process.cwd() });
  const profile = createExecutionProfile(project, {
    name: 'browser host',
    kind: 'host',
    provider: 'mcp',
    capabilities: ['tool-call'],
    targetPolicy: { origins: [], mcpTargets: [{ serverId: 'server_1', toolNames: ['inspect'] }] },
    artifactPolicy: { logs: true, screenshots: false, trace: true },
    timeoutMs: 30_000,
  });
  const storedV1 = profile.versions[0];

  assert.notStrictEqual(profile.targetPolicy, storedV1.targetPolicy);
  assert.notStrictEqual(profile.targetPolicy.mcpTargets, storedV1.targetPolicy.mcpTargets);
  assert.notStrictEqual(profile.artifactPolicy, storedV1.artifactPolicy);

  const current = executionProfiles.currentExecutionProfileVersion(profile);
  current.targetPolicy.mcpTargets[0].toolNames.push('inspect-extra');
  current.artifactPolicy.logs = false;
  assert.deepEqual(executionProfiles.currentExecutionProfileVersion(profile).targetPolicy, {
    origins: [],
    mcpTargets: [{ serverId: 'server_1', toolNames: ['inspect'] }],
  });
  assert.deepEqual(executionProfiles.currentExecutionProfileVersion(profile).artifactPolicy, {
    logs: true,
    screenshots: false,
    trace: true,
  });

  const version2 = createExecutionProfileVersion(project, profile.id, { name: 'browser host v2' });
  assert.notStrictEqual(version2.targetPolicy, profile.versions[1].targetPolicy);
  assert.notStrictEqual(version2.targetPolicy.mcpTargets, profile.versions[1].targetPolicy.mcpTargets);
  version2.targetPolicy.mcpTargets[0].toolNames.push('run');
  version2.artifactPolicy.trace = false;
  assert.deepEqual(profile.versions[1].targetPolicy.mcpTargets, [{ serverId: 'server_1', toolNames: ['inspect'] }]);
  assert.deepEqual(profile.versions[1].artifactPolicy, { logs: true, screenshots: false, trace: true });
});

test('resolves each selected testcase target from the profile cwd and reports gaps', () => {
  const workspacePath = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-targets-'));
  try {
    fs.mkdirSync(path.join(workspacePath, 'sub'), { recursive: true });
    fs.writeFileSync(path.join(workspacePath, 'sub', 'pass.test.mjs'), '');
    fs.writeFileSync(path.join(workspacePath, 'other.test.mjs'), '');
    const project = makeProject({
      workspacePath,
      testcases: [
        { id: 'tc_bound', title: '有目标', target: 'pass.test.mjs' },
        { id: 'tc_unbound', title: '无目标' },
        { id: 'tc_missing_file', title: '文件缺失', target: 'missing.test.mjs' },
        { id: 'tc_parent', title: '父目录目标', target: '../other.test.mjs' },
      ],
    });
    const profile = createExecutionProfile(project, {
      name: 'sub cwd', executor: 'node-test', cwdRelative: 'sub', targetFiles: ['pass.test.mjs'], networkIntent: 'none',
    });
    const current = executionProfiles.currentExecutionProfileVersion(profile);
    const resolved = resolveExecutionTargets(project, current, ['tc_bound', 'tc_unbound', 'tc_missing_file', 'tc_parent']);

    assert.equal(resolved.cwd, path.join(workspacePath, 'sub'));
    assert.deepEqual(resolved.cases.map(({ testcaseId, status, target }) => ({ testcaseId, status, target })), [
      { testcaseId: 'tc_bound', status: 'bound', target: 'pass.test.mjs' },
      { testcaseId: 'tc_unbound', status: 'missing-target', target: null },
      { testcaseId: 'tc_missing_file', status: 'missing-file', target: 'missing.test.mjs' },
      { testcaseId: 'tc_parent', status: 'bound', target: '../other.test.mjs' },
    ]);
    assert.deepEqual(resolved.missingTestcaseIds, ['tc_unbound', 'tc_missing_file']);
    assert.equal(resolved.runnable, false);
    assert.deepEqual(resolved.argv, []);
    assert.throws(() => resolveExecutionCommand(project, current, ['tc_bound', 'tc_unbound']), /未绑定|目标/);
    assert.deepEqual(resolveExecutionCommand(project, current, ['tc_bound', 'tc_parent']), [
      process.execPath, '--test', 'pass.test.mjs', '../other.test.mjs',
    ]);
  } finally {
    fs.rmSync(workspacePath, { recursive: true, force: true });
  }
});
