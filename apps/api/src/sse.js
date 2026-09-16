export function createSseHub() {
  const clients = new Set();

  function subscribe(req, res) {
    res.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-cache',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    });
    res.write('event: ping\ndata: {}\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
  }

  function broadcast(event, data) {
    const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of clients) res.write(msg);
  }

  setInterval(() => {
    for (const res of clients) res.write('event: ping\ndata: {}\n\n');
  }, 25000).unref();

  return { subscribe, broadcast };
}
