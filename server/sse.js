// SSE 实时事件总线：所有变更推送到浏览器看板
const clients = new Set();

export function sseHandler(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 3000\n\n');
  const c = { res, alive: true, server: req.socket?.server || null };
  clients.add(c);
  const ping = setInterval(() => {
    if (c.alive) { try { c.res.write(': ping\n\n'); } catch { /* ignore */ } }
  }, 25000);
  c.ping = ping;
  const cleanup = () => {
    c.alive = false;
    clearInterval(ping);
    clients.delete(c);
  };
  req.on('close', cleanup);
  if (typeof res.on === 'function') res.on('close', cleanup);
  broadcast('hello', { ts: Date.now() });
}

export function broadcast(type, payload) {
  const data = `event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const c of clients) {
    if (!c.alive) { clients.delete(c); continue; }
    try { c.res.write(data); } catch { c.alive = false; clients.delete(c); }
  }
}

export function closeSseClients(server = null) {
  for (const c of [...clients]) {
    if (server && c.server && c.server !== server) continue;
    c.alive = false;
    clearInterval(c.ping);
    clients.delete(c);
    try { c.res.end?.(); } catch { /* already closed */ }
  }
}
