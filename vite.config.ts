import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DENMARK_DIR = path.resolve(__dirname, '../Denmark');

function sendDenmarkFile(req: IncomingMessage, res: ServerResponse, next: (err?: unknown) => void) {
  try {
    const rel = decodeURIComponent((req.url ?? '/').split('?')[0]).replace(/^\/+/, '');
    if (!rel || rel.includes('..')) {
      res.statusCode = 400;
      res.end('Bad path');
      return;
    }
    const file = path.join(DENMARK_DIR, rel);
    if (!file.startsWith(DENMARK_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      next();
      return;
    }
    const ext = path.extname(file).toLowerCase();
    res.setHeader(
      'Content-Type',
      ext === '.json' ? 'application/json; charset=utf-8' : 'application/octet-stream',
    );
    res.setHeader('Cache-Control', 'public, max-age=60');
    fs.createReadStream(file).pipe(res);
  } catch (err) {
    next(err);
  }
}

/** Serve local EMOData tiles at /dk-national/* for the national Denmark Renovativ map. */
function denmarkStaticPlugin(): Plugin {
  return {
    name: 'denmark-national-static',
    configureServer(server) {
      server.middlewares.use('/dk-national', sendDenmarkFile);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/dk-national', sendDenmarkFile);
    },
  };
}

// GitHub Pages project site: https://<user>.github.io/renovativ-ai-map/
export default defineConfig({
  plugins: [react(), denmarkStaticPlugin()],
  base: '/renovativ-ai-map/',
  server: {
    port: 5173,
    fs: { allow: [path.resolve(__dirname, '..')] },
  },
});
