import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const files = new Set(['index.html', 'styles.css', 'bloom.svg', 'study.svg',
  'src/app.js', 'src/model.js', 'src/art.js']);
const types = {html:'text/html', svg:'image/svg+xml', css:'text/css', js:'text/javascript'};

export function createDemoServer(labHandler) {
  return http.createServer(async (req, res) => {
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; worker-src 'none'");
    if(labHandler)res.setHeader('Content-Security-Policy',res.getHeader('Content-Security-Policy').replace("connect-src 'none'","connect-src 'self'"));
    try {
      if(labHandler && req.headers.host==='127.0.0.1:'+req.socket.localPort && req.url.startsWith('/api/'))
        return await labHandler(req,res);
      if (!['GET','HEAD'].includes(req.method) ||
          req.headers.host !== '127.0.0.1:' + req.socket.localPort) {
        res.writeHead(403).end();
        return;
      }
      const file = new URL(req.url, 'http://127.0.0.1').pathname.slice(1) || 'index.html';
      if (!files.has(file)) return res.writeHead(404).end();
      let body = await readFile(new URL(file, import.meta.url));
      if(labHandler && file==='index.html')body=body.toString().replace('<html lang="en">','<html lang="en" data-lab="true">');
      res.writeHead(200, {'Content-Type':types[file.split('.').pop()] + '; charset=utf-8'});
      res.end(body);
    } catch { res.writeHead(500).end('Bloom could not load this asset.'); }
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const port = Number(process.env.BLOOM_PORT || 48321);
  if (!Number.isInteger(port) || port < 1024 || port > 65535 || port === 4173)
    throw Error('Choose a dedicated BLOOM_PORT between 1024 and 65535, excluding 4173.');
  createDemoServer().listen(port, '127.0.0.1', () =>
    console.log('Bloom local demo at http://127.0.0.1:' + port));
}
