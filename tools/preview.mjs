// Run with "node tools/preview.mjs" from the portfolio directory.
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const origin = 'http://127.0.0.1:4381';
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.pdf': 'application/pdf',
};

createServer(async (req, res) => {
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
  try {
    const path = decodeURIComponent(new URL(req.url, origin).pathname);
    const name = path === '/' ? 'index.html' : path.slice(1);
    const file = resolve(root, name);
    const type = types[extname(file)];
    if (!type || !(/^[\w-]+\.html$/.test(name) || file.startsWith(root + 'assets' + sep))) {
      return res.writeHead(404).end();
    }
    const info = await stat(file);
    if (!info.isFile()) return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': info.size, 'Cache-Control': 'no-store' });
    if (req.method === 'HEAD') return res.end();
    createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch {
    res.writeHead(404).end();
  }
}).listen(4381, '127.0.0.1', () => console.log('Portfolio preview at ' + origin));
