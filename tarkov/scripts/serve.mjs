/**
 * Dev server for the Kappa tracker.
 * Accessible from your local network — your phone can connect
 * via your PC's local IP address.
 *
 * Usage: node scripts/serve.mjs [port]
 */
import http from 'node:http';
import fs   from 'node:fs';
import path from 'node:path';
import os   from 'node:os';

const PORT = parseInt(process.argv[2] ?? '3000', 10);
const ROOT = path.resolve(import.meta.dirname, '..');  // tarkov/ directory

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg':  'image/svg+xml',
};

function serve(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const ct  = MIME[ext] ?? 'application/octet-stream';
  const stream = fs.createReadStream(filePath);
  stream.on('open', () => {
    res.writeHead(200, { 'Content-Type': ct });
    stream.pipe(res);
  });
  stream.on('error', () => {
    try { res.writeHead(500); res.end(); } catch {}
  });
}

http.createServer((req, res) => {
  let urlPath = req.url === '/' ? '/index.html' : req.url.split('?')[0];
  const filePath = path.join(ROOT, urlPath);

  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403); res.end();
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }
    if (stat.isDirectory()) {
      const indexPath = path.join(filePath, 'index.html');
      fs.stat(indexPath, (e) => {
        if (e) { res.writeHead(404); res.end(); return; }
        serve(res, indexPath);
      });
      return;
    }
    serve(res, filePath);
  });
}).listen(PORT, '0.0.0.0', () => {
  console.log(`  Kappa Tracker — http://localhost:${PORT}/`);
  try {
    for (const iface of Object.values(os.networkInterfaces())) {
      for (const addr of iface.addresses) {
        if (addr.family === 'IPv4' && addr.address !== '127.0.0.1') {
          console.log(`  Network:  http://${addr.address}:${PORT}/`);
        }
      }
    }
    console.log();
  } catch {}
});