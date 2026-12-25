import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { broadcast, closeSseClients, sseHandler } from '../../server/sse.js';

function openClient(write = (value) => value, server = null) {
  const req = new EventEmitter();
  if (server) req.socket = { server };
  const output = [];
  const res = {
    headers: null,
    ended: false,
    writeHead(status, headers) { this.status = status; this.headers = headers; },
    write(value) { output.push(value); return write(value); },
    end() { this.ended = true; },
  };
  sseHandler(req, res);
  return { req, res, output, server };
}

test('SSE 客户端收到 hello 和业务事件，断开后停止接收', () => {
  const client = openClient();
  assert.equal(client.res.status, 200);
  assert.equal(client.res.headers['Content-Type'], 'text/event-stream');
  assert.ok(client.output.some((value) => value.includes('event: hello')));

  broadcast('project.created', { projectId: 'project_1' });
  assert.ok(client.output.some((value) => value.includes('event: project.created')));
  const countAfterDelivery = client.output.length;

  client.req.emit('close');
  broadcast('project.deleted', { projectId: 'project_1' });
  assert.equal(client.output.length, countAfterDelivery);
});

test('SSE 写入失败后移除断开的客户端', () => {
  let failWrites = false;
  const client = openClient(() => { if (failWrites) throw new Error('socket closed'); });
  failWrites = true;
  broadcast('project.updated', { projectId: 'project_2' });
  failWrites = false;
  const countAfterFailure = client.output.length;

  broadcast('project.updated', { projectId: 'project_3' });
  assert.equal(client.output.length, countAfterFailure);
  client.req.emit('close');
});

test('closing SSE clients ends streams and can be scoped to one server', () => {
  const serverA = { id: 'a' };
  const serverB = { id: 'b' };
  const clientA = openClient(undefined, serverA);
  const clientB = openClient(undefined, serverB);

  closeSseClients(serverA);
  assert.equal(clientA.res.ended, true);
  assert.equal(clientB.res.ended, false);
  const beforeBroadcast = clientA.output.length;
  broadcast('project.updated', { projectId: 'after_close' });
  assert.equal(clientA.output.length, beforeBroadcast);
  assert.ok(clientB.output.some((value) => value.includes('after_close')));

  closeSseClients();
  assert.equal(clientB.res.ended, true);
});
