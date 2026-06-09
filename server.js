/* ================================================
   digital.mk // Prediction Radar
   server.js — Servidor Node.js v2.0

   ¿Para qué sirve esto?
   - Sirve los archivos del frontend (index.html, app.js, etc.)
   - Hace de PROXY para la API de BSD (evita errores CORS)
   - Guarda la API key solo en el servidor (más seguro)

   Requisitos: Node.js 16+
   Arrancar:   node server.js
   Puerto:     3000 (o el que pongas en PORT)
================================================ */

'use strict';

// Cargar variables de entorno desde .env en desarrollo local
try {
  const envPath = require('path').join(__dirname, '.env');
  require('fs').readFileSync(envPath, 'utf8').split('\n').forEach(line => {
    const [key, ...rest] = line.trim().split('=');
    if (key && !key.startsWith('#') && rest.length) {
      process.env[key] = rest.join('=').trim();
    }
  });
} catch(e) { /* en Railway/producción no hay .env, se usan las vars del entorno */ }

const http  = require('http');
const https = require('https');
const fs    = require('fs');
const path  = require('path');
const url   = require('url');

/* ══════════════════════════════════════════════
   CONFIGURACIÓN — edita aquí tu API key
══════════════════════════════════════════════ */
const CONFIG = {
  PORT:      process.env.PORT     || 3000,
  BSD_KEY:   process.env.BSD_KEY  || '',
  ODDS_KEY:  process.env.ODDS_KEY || '',
  FDORG_KEY: process.env.FDORG_KEY || '',
  BSD_BASE:  'sports.bzzoiro.com',
  FDORG_BASE: 'api.football-data.org',
  PUBLIC:    path.join(__dirname, 'public'),
};

/* ══════════════════════════════════════════════
   TIPOS MIME (para servir archivos estáticos)
══════════════════════════════════════════════ */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.json': 'application/json',
  '.mp3':  'audio/mpeg',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
  '.webp': 'image/webp',
};

/* ══════════════════════════════════════════════
   SERVIDOR PRINCIPAL
══════════════════════════════════════════════ */
const server = http.createServer((req, res) => {
  const parsed  = url.parse(req.url, true);
  const pathname = parsed.pathname;

  // ── CORS headers ──────────────────────────────
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }


  // ── CONFIG PÚBLICA (ODDS_KEY para el frontend) ──────────────
  if (pathname === '/config.json') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ODDS_KEY: CONFIG.ODDS_KEY }));
    return;
  }

  // ── PROXY a football-data.org ─────────────────
  if (pathname.startsWith('/fdorg/')) {
    const fdPath = '/v4' + pathname.replace('/fdorg', '');
    const queryStr = parsed.search || '';
    const options = {
      hostname: CONFIG.FDORG_BASE,
      path: fdPath + queryStr,
      method: 'GET',
      headers: {
        'X-Auth-Token': CONFIG.FDORG_KEY,
        'Accept': 'application/json',
      },
    };
    const proxyReq = https.request(options, (proxyRes) => {
      res.writeHead(proxyRes.statusCode, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      });
      proxyRes.pipe(res, { end: true });
    });
    proxyReq.on('error', (err) => {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Error football-data.org', detail: err.message }));
    });
    proxyReq.end();
    return;
  }
  // ── PROXY a la API BSD ────────────────────────
  // Cualquier petición a /api/** se reenvía a sports.bzzoiro.com
  if (pathname.startsWith('/api/')) {
    const bsdPath = '/api/v2' + pathname.replace('/api', '');
    const queryStr = parsed.search || '';

    const options = {
      hostname: CONFIG.BSD_BASE,
      path: bsdPath + queryStr,
      method: req.method,
      headers: {
        'Authorization': 'Token ' + CONFIG.BSD_KEY,
        'Accept': 'application/json',
        'User-Agent': 'digital.mk/2.0',
      },
    };

    const proxyReq = https.request(options, (proxyRes) => {
      res.writeHead(proxyRes.statusCode, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      });
      proxyRes.pipe(res, { end: true });
    });

    proxyReq.on('error', (err) => {
      console.error('[proxy error]', err.message);
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Error al conectar con la API de BSD', detail: err.message }));
    });

    proxyReq.end();
    return;
  }

  // ── ARCHIVOS ESTÁTICOS ────────────────────────
  // Servir todo lo que esté en la carpeta /public
  let filePath = pathname === '/' ? '/index.html' : pathname;
  filePath = path.join(CONFIG.PUBLIC, filePath);

  // Seguridad: no salir de la carpeta public
  if (!filePath.startsWith(CONFIG.PUBLIC)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      if (err.code === 'ENOENT') {
        // Si no existe el archivo, devolver index.html (SPA fallback)
        fs.readFile(path.join(CONFIG.PUBLIC, 'index.html'), (err2, html) => {
          if (err2) {
            res.writeHead(404);
            res.end('404 Not Found');
          } else {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(html);
          }
        });
      } else {
        res.writeHead(500);
        res.end('Server Error');
      }
      return;
    }

    const ext  = path.extname(filePath).toLowerCase();
    const mime = MIME[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': mime });
    res.end(data);
  });
});

/* ══════════════════════════════════════════════
   ARRANCAR
══════════════════════════════════════════════ */
server.listen(CONFIG.PORT, () => {
  console.log('');
  console.log('  ██████╗ ██╗ ██████╗ ██╗████████╗ █████╗ ██╗     ███╗   ███╗██╗  ██╗');
  console.log('  ██╔══██╗██║██╔════╝ ██║╚══██╔══╝██╔══██╗██║     ████╗ ████║██║ ██╔╝');
  console.log('  ██║  ██║██║██║  ███╗██║   ██║   ███████║██║     ██╔████╔██║█████╔╝ ');
  console.log('  ██║  ██║██║██║   ██║██║   ██║   ██╔══██║██║     ██║╚██╔╝██║██╔═██╗ ');
  console.log('  ██████╔╝██║╚██████╔╝██║   ██║   ██║  ██║███████╗██║ ╚═╝ ██║██║  ██╗');
  console.log('');
  console.log('  digital.mk // Prediction Radar — servidor listo');
  console.log('  ┌─────────────────────────────────────────────┐');
  console.log('  │  URL local:  http://localhost:' + CONFIG.PORT + '           │');
  console.log('  │  Proxy API:  /api/* → sports.bzzoiro.com    │');
  console.log('  │  Frontend:   ' + CONFIG.PUBLIC + '  │');
  console.log('  └─────────────────────────────────────────────┘');
  console.log('');
  console.log('  Presiona Ctrl+C para detener el servidor.');
  console.log('');
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error('  ❌ El puerto ' + CONFIG.PORT + ' ya está en uso. Cambia PORT en CONFIG.');
  } else {
    console.error('  ❌ Error del servidor:', err.message);
  }
  process.exit(1);
});
