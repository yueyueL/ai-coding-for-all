// Throwaway: serves build/ the way GitHub Pages does — gzip on text assets.
// `docusaurus serve` sends everything uncompressed, which inflates any
// bandwidth measurement ~4x (main.js: 780 KB raw vs 206,531 B over the wire
// from github.io, measured 2026-08-13).
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// Overridable so a gate can serve an isolated build directory on a spare port
// instead of racing the 4174 instance a measurement session may already hold.
const ROOT = path.resolve(__dirname, '../../', process.env.GZIP_SERVE_DIR ?? 'build');
const BASE = '/ai-coding-for-all';
const PORT = Number(process.env.GZIP_SERVE_PORT ?? 4174);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};
const COMPRESS = new Set(['.html', '.js', '.css', '.json', '.svg', '.xml', '.txt']);
const cache = new Map();

function resolve(urlPath) {
  let p = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  if (p.startsWith(BASE)) p = p.slice(BASE.length);
  if (!p.startsWith('/')) p = '/' + p;
  const candidates = [p, p + '.html', path.join(p, 'index.html')];
  for (const c of candidates) {
    const abs = path.join(ROOT, c);
    if (!abs.startsWith(ROOT)) continue;
    try {
      if (fs.statSync(abs).isFile()) return abs;
    } catch {}
  }
  return null;
}

http
  .createServer((req, res) => {
    const abs = resolve(req.url);
    const notFound = !abs;
    const file = abs || path.join(ROOT, '404.html');
    const ext = path.extname(file).toLowerCase();
    const wantGzip =
      /\bgzip\b/.test(req.headers['accept-encoding'] || '') && COMPRESS.has(ext);
    const key = file + (wantGzip ? '|gz' : '');
    let body = cache.get(key);
    if (!body) {
      try {
        body = fs.readFileSync(file);
      } catch {
        res.writeHead(404).end('not found');
        return;
      }
      if (wantGzip) body = zlib.gzipSync(body, {level: 6});
      cache.set(key, body);
    }
    const headers = {
      'Content-Type': TYPES[ext] || 'application/octet-stream',
      'Content-Length': body.length,
      'Cache-Control': 'max-age=600',
    };
    if (wantGzip) headers['Content-Encoding'] = 'gzip';
    if (process.env.ACCESS_LOG) {
      fs.appendFileSync(
        process.env.ACCESS_LOG,
        `${Date.now()}\t${body.length}\t${req.url}\n`,
      );
    }
    res.writeHead(notFound ? 404 : 200, headers).end(body);
  })
  .listen(PORT, '127.0.0.1', () => console.log('gzip mirror on ' + PORT));
