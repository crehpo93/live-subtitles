// Local test server. Not needed on the phone or iPad.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../docs', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.wav': 'audio/wav', '.webmanifest': 'application/manifest+json' };

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (/^\/__[\w-]+\.m?js$/.test(path)) return res.writeHead(200, { 'content-type': types['.js'] }).end(await readFile(new URL('.' + path.replace('__', ''), import.meta.url)));
  if (/^\/__audio\/[\w-]+\.wav$/.test(path)) return res.writeHead(200, { 'content-type': types['.wav'] }).end(await readFile(new URL('.' + path.replace('__', ''), import.meta.url)));
  const file = normalize(join(root, path.endsWith('/') ? path + 'index.html' : path));
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(5178, '127.0.0.1', () => console.log('http://localhost:5178'));
