#!/usr/bin/env node
/**
 * Servidor estático mínimo para el prototipo de Órbita Cero.
 * Sin dependencias externas: sirve los archivos del proyecto (index.html, app.js,
 * styles.css y src/core/*) con los tipos MIME correctos.
 *
 * Uso:
 *   npm start            → http://localhost:4173
 *   PORT=8080 npm start  → http://localhost:8080
 */
import http from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const PORT = Number(process.env.PORT) || 4173;
const HOST = process.env.HOST || '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}

const server = http.createServer((req, res) => {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      send(res, 405, 'Método no permitido', { Allow: 'GET, HEAD' });
      return;
    }
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') pathname = '/index.html';
    // Normaliza y evita salir de la carpeta del proyecto.
    const filePath = resolve(join(ROOT, normalize(pathname)));
    if (filePath !== ROOT && !filePath.startsWith(ROOT + sep)) {
      send(res, 403, 'Acceso denegado');
      return;
    }
    let stat;
    try {
      stat = statSync(filePath);
    } catch {
      send(res, 404, `No encontrado: ${pathname}`);
      return;
    }
    if (stat.isDirectory()) {
      const indexPath = join(filePath, 'index.html');
      try {
        stat = statSync(indexPath);
        return sendFile(req, res, indexPath, stat);
      } catch {
        send(res, 404, 'No encontrado');
        return;
      }
    }
    sendFile(req, res, filePath, stat);
  } catch (err) {
    send(res, 500, `Error interno del servidor: ${err?.message || err}`);
  }
});

function sendFile(req, res, filePath, stat) {
  const type = MIME[extname(filePath).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': stat.size,
    'Cache-Control': 'no-cache',
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  const stream = createReadStream(filePath);
  stream.on('error', () => {
    if (!res.headersSent) send(res, 500, 'Error leyendo el archivo');
    else res.destroy();
  });
  stream.pipe(res);
}

server.listen(PORT, HOST, () => {
  console.log(`🛰️  Órbita Cero · prototipo servido en http://localhost:${PORT}`);
  console.log('   Pulsa Ctrl+C para detener el servidor.');
});
