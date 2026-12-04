import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import {
  findStudentEncrypted,
  getPublicVaultSummary,
  loadVault,
  sealPayloadForClient,
} from './server/cryptoVault.ts';

const PORT = 3000;

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= maxRequests) {
    return false;
  }
  existing.count += 1;
  return true;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function computePredikat(nilai: number, kkm: number): string {
  if (nilai >= 92) return 'Sangat Baik (A)';
  if (nilai >= 85) return 'Baik (B+)';
  if (nilai >= kkm) return 'Tuntas (B)';
  if (nilai >= kkm - 8) return 'Perlu Bimbingan (C)';
  return 'Remidi Intensif (D)';
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  // Initialize encrypted vault immediately on startup
  loadVault();

  app.get('/api/config', (_req: Request, res: Response) => {
    try {
      const summary = getPublicVaultSummary();
      res.json({
        schoolName: summary.settings.schoolName,
        assessmentTitle: summary.settings.assessmentTitle,
        subjectName: summary.settings.subjectName,
        kkm: summary.settings.kkm,
        availableClasses: summary.availableClasses,
        totalEncryptedRecords: summary.totalEncryptedRecords,
        encryptionAlgorithm: 'AES-256-GCM + ECDH P-256',
      });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Gagal memuat konfigurasi.' });
    }
  });

  app.post('/api/nilai/cek', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`lookup:${ip}`, 60, 60_000)) {
      res.status(429).json({ error: 'Terlalu banyak percobaan pencarian. Tunggu satu menit lalu coba lagi.' });
      return;
    }

    const body = req.body as {
      kelas?: unknown;
      absen?: unknown;
      clientPublicKey?: unknown;
    };

    if (typeof body.kelas !== 'string' || (typeof body.absen !== 'string' && typeof body.absen !== 'number')) {
      res.status(400).json({ error: 'Kelas dan nomor absen wajib dipilih.' });
      return;
    }
    if (typeof body.clientPublicKey !== 'string' || body.clientPublicKey.length < 32) {
      res.status(400).json({ error: 'Kunci enkripsi sesi klien diperlukan untuk akses privat.' });
      return;
    }

    try {
      const match = findStudentEncrypted(body.kelas, body.absen);
      if (!match) {
        res.status(404).json({
          error: `Data nilai untuk Kelas ${body.kelas.trim().toUpperCase()} No. Absen ${body.absen} tidak ditemukan.`,
        });
        return;
      }

      const { matches, settings } = match;
      const results = matches.map(({ record, entry }) => {
        const isPassed = record.nilai >= settings.kkm;
        const selisihKkm = Math.round((record.nilai - settings.kkm) * 100) / 100;
        return {
          kelas: record.kelas,
          absen: record.absen,
          nama: record.nama,
          nilai: record.nilai,
          kkm: settings.kkm,
          status: isPassed ? ('LULUS_KKM' as const) : ('REMIDI' as const),
          selisihKkm,
          predikat: computePredikat(record.nilai, settings.kkm),
          catatan: record.catatan,
          schoolName: settings.schoolName,
          assessmentTitle: settings.assessmentTitle,
          subjectName: settings.subjectName,
          updatedAt: record.updatedAt,
          vaultIntegrityDigest: entry.blindIndex.slice(0, 16).toUpperCase(),
        };
      });

      const sealed = sealPayloadForClient({ results }, body.clientPublicKey);
      res.json(sealed);
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Gagal memproses permintaan enkripsi.',
      });
    }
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
