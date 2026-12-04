import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { loadVault } from './server/cryptoVault.ts';
import { extractClientIp, getConfigPayload, processGradeLookup } from './server/handlers.ts';

const PORT = 3000;

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  // Initialize encrypted vault immediately on startup
  loadVault();

  app.get('/api/config', (_req: Request, res: Response) => {
    try {
      res.json(getConfigPayload());
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Gagal memuat konfigurasi.' });
    }
  });

  app.post('/api/nilai/cek', (req: Request, res: Response) => {
    const clientIp = extractClientIp(req.headers, req.socket.remoteAddress);
    const result = processGradeLookup(req.body, clientIp);
    res.status(result.status).json(result.body);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Portal ASAS 2026 SMP Negeri 4 Jember running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
