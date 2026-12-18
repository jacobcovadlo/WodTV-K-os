import http from 'http';
import fs   from 'fs';
import path  from 'path';
import os    from 'os';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8080;
const FILE = path.join(__dirname, 'tv-display.html');

// ntfy.sh bloquea desde 2026 las publicaciones hechas directamente por un
// navegador (403 si la petición lleva cabecera Origin), así que el móvil ya
// no puede publicar él mismo: envía al servidor y este reenvía a ntfy.sh.
// La suscripción (SSE) sigue permitida y la TV la hace directa.
// El mismo servidor corre en Coolify (kos-wod.lattzy.com) como puente de la
// página publicada en GitHub Pages: de ahí las cabeceras CORS.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400'
};

function publishToNtfy(req, res, code) {
  let body = '';
  let tooBig = false;
  req.setEncoding('utf8');
  req.on('data', chunk => {
    body += chunk;
    if (body.length > 100000) { tooBig = true; req.destroy(); }
  });
  req.on('end', () => {
    if (tooBig) { res.writeHead(413, CORS); res.end('Demasiado grande'); return; }
    fetch('https://ntfy.sh/kos-wod-' + code, { method: 'POST', body })
      .then(r => { res.writeHead(r.ok ? 200 : 502, CORS); res.end(); })
      .catch(() => { res.writeHead(502, CORS); res.end(); });
  });
  req.on('error', () => {});
}

const server = http.createServer((req, res) => {
  const ntfy = req.url.match(/^\/ntfy\/([0-9a-f]{6,64})$/);
  if (req.method === 'POST' && ntfy) {
    publishToNtfy(req, res, ntfy[1]);
  } else if (req.method === 'OPTIONS' && ntfy) {
    res.writeHead(204, CORS); res.end();
  } else if (req.url === '/salud') {
    res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('ok');
  } else if (req.url === '/' || req.url === '/tv-display.html') {
    fs.readFile(FILE, (err, data) => {
      if (err) { res.writeHead(404); res.end('No encontrado'); return; }
      // no-cache: el navegador revalida siempre y los móviles no se quedan
      // con una versión vieja de la página tras una actualización
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache'
      });
      res.end(data);
    });
  } else {
    res.writeHead(404); res.end('No encontrado');
  }
});

server.listen(PORT, '0.0.0.0', () => {
  const ips = [];
  for (const ifaces of Object.values(os.networkInterfaces())) {
    for (const iface of ifaces) {
      if (iface.family === 'IPv4' && !iface.internal) ips.push(iface.address);
    }
  }

  console.log('\n\x1b[1m════════════════════════════════════════\x1b[0m');
  console.log('\x1b[1m  WOD TV — Servidor local activo\x1b[0m');
  console.log('\x1b[1m════════════════════════════════════════\x1b[0m');
  console.log('\n  Abre en el \x1b[1mmóvil\x1b[0m (misma WiFi):');
  ips.forEach(ip => console.log(`  \x1b[36m→ http://${ip}:${PORT}/tv-display.html\x1b[0m`));
  console.log('\n  Pulsa \x1b[1mCtrl+C\x1b[0m para detener');
  console.log('\x1b[1m════════════════════════════════════════\x1b[0m\n');
});
