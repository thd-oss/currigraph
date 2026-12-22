import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');
const ALLOWED_FILES = new Set([
  'standards',
  'concepts',
  'units',
  'edges',
  'themes',
  'recommendations',
  'content_atoms',
  'advanced_modules',
  'advanced_templates',
  'advanced_presets',
  'sources',
]);

async function readAllDataFiles() {
  const entries = await Promise.all(
    Array.from(ALLOWED_FILES).map(async (name) => {
      const filePath = path.join(DATA_DIR, `${name}.json`);
      try {
        const raw = await fs.readFile(filePath, 'utf-8');
        const parsed = JSON.parse(raw);
        if (name === 'sources' && parsed && typeof parsed === 'object') {
          const { driveAccount: _removed, ...rest } = parsed;
          return [name, rest];
        }
        return [name, parsed];
      } catch {
        return [name, name === 'sources' ? null : []];
      }
    })
  );
  const payload = Object.fromEntries(entries);
  const advModSig = (payload.advanced_modules || [])
    .map((m) => `${m.id}:${(m.weeklyFlow || []).reduce((n, w) => n + (w.steps || []).length, 0)}`)
    .join(',');
  const advPresetSig = (payload.advanced_presets || [])
    .map((p) => `${p.id}:${(p.modules || []).reduce((n, m) => n + (m.weeklyFlow || []).length, 0)}`)
    .join(',');
  const versionInput = [
    (payload.units || []).map((u) => u.id).join(','),
    `e:${(payload.edges || []).length}`,
    `t:${(payload.themes || []).length}`,
    `r:${(payload.recommendations || []).length}`,
    `a:${(payload.content_atoms || []).length}`,
    `m:${(payload.advanced_modules || []).length}:${advModSig}`,
    `p:${(payload.advanced_presets || []).length}:${advPresetSig}`,
    `c:${(payload.concepts || []).length}`,
  ].join('|');
  payload.datasetVersion = crypto.createHash('sha1').update(versionInput).digest('hex').slice(0, 10);
  return payload;
}

function currigraphLocalDataPlugin() {
  let lastClientWriteAt = 0;

  return {
    name: 'currigraph-local-data-sync',
    async generateBundle() {
      const payload = await readAllDataFiles();
      this.emitFile({
        type: 'asset',
        fileName: 'data/snapshot.json',
        source: JSON.stringify(payload),
      });
    },
    configureServer(server) {
      server.watcher.add(DATA_DIR);
      server.watcher.on('change', (changedPath) => {
        if (!changedPath.startsWith(DATA_DIR) || !changedPath.endsWith('.json')) return;
        if (Date.now() - lastClientWriteAt < 700) return;

        server.ws.send({
          type: 'custom',
          event: 'currigraph:data-updated',
          data: { file: path.basename(changedPath) },
        });
      });

      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/data')) return next();

        res.setHeader('Content-Type', 'application/json; charset=utf-8');

        try {
          if (req.method === 'GET' && (req.url === '/api/data' || req.url === '/api/data/')) {
            const payload = await readAllDataFiles();
            res.statusCode = 200;
            res.end(JSON.stringify(payload));
            return;
          }

          if (req.method === 'PUT') {
            const name = req.url.replace('/api/data/', '').split('?')[0];
            if (!ALLOWED_FILES.has(name)) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: `허용되지 않은 파일명: ${name}` }));
              return;
            }

            const chunks = [];
            for await (const chunk of req) chunks.push(chunk);
            const bodyText = Buffer.concat(chunks).toString('utf-8');
            const parsed = JSON.parse(bodyText);

            await fs.mkdir(DATA_DIR, { recursive: true });
            lastClientWriteAt = Date.now();
            await fs.writeFile(
              path.join(DATA_DIR, `${name}.json`),
              JSON.stringify(parsed, null, 2) + '\n',
              'utf-8'
            );

            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, savedAt: lastClientWriteAt }));
            return;
          }

          next();
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: err.message }));
        }
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), currigraphLocalDataPlugin()],
});
