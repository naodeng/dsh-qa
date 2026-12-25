import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-qa-server-close-'));
process.env.QA_DATA_DIR = dataDir;
const { startQaBench, closeQaBench } = await import('../../server/index.js');

test.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));

test('closing the service ends an active SSE stream without waiting for the client', async () => {
  const boot = await startQaBench({ port: 0, openBrowser: false, log: () => {} });
  try {
    const response = await fetch(`http://127.0.0.1:${boot.server.address().port}/api/events`);
    assert.equal(response.status, 200);
    const reader = response.body.getReader();
    let first;
    try { first = await reader.read(); } catch (error) { first = { error }; }
    if (first.error) throw first.error;
    const closing = closeQaBench(boot.server);
    let timer;
    const closed = await Promise.race([
      (async () => {
        while (!(await reader.read()).done) { /* drain */ }
        return true;
      })(),
      new Promise((resolve) => { timer = setTimeout(() => resolve(false), 3000); }),
    ]);
    clearTimeout(timer);
    assert.equal(closed, true, 'closeQaBench must not wait on an open SSE client');
    await closing;
  } finally {
    await closeQaBench(boot.server);
  }
});
