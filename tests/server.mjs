import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { once } from 'node:events';
export async function preview() {
  if (process.env.SITE) return { url: process.env.SITE, close() {} };
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname.replace(/^\/llfe\//, '') || 'index.html';
    if (!/^(index\.html|(data|assets)\/[a-zA-Z0-9_./-]+)$/.test(path) || path.includes('..'))
      return res.writeHead(404).end();
    const type = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'text/javascript',
      '.png': 'image/png',
      '.webp': 'image/webp',
      '.jpg': 'image/jpeg',
      '.woff2': 'font/woff2',
    }[extname(path)];
    try {
      const body = await readFile(path);
      res.writeHead(200, { 'Content-Type': type || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return { url: 'http://127.0.0.1:' + server.address().port + '/llfe/', close: () => server.close() };
}
