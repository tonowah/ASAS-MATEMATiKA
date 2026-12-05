import {
  findStudentEncrypted,
  getPublicVaultSummary,
  listAllDecryptedStudents,
  sealPayloadForClient,
} from './cryptoVault.ts';

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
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

export function extractClientIp(headers: Record<string, string | string[] | undefined>, fallback?: string): string {
  const forwarded = headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return forwarded[0].split(',')[0].trim();
  }
  return fallback || 'unknown';
}

function computePredikat(nilai: number, kkm: number): string {
  if (nilai >= 92) return 'Sangat Baik (A)';
  if (nilai >= 85) return 'Baik (B+)';
  if (nilai >= kkm) return 'Tuntas (B)';
  if (nilai >= kkm - 8) return 'Perlu Bimbingan (C)';
  return 'Remidi Intensif (D)';
}

export function getConfigPayload() {
  const summary = getPublicVaultSummary();
  return {
    schoolName: summary.settings.schoolName,
    assessmentTitle: summary.settings.assessmentTitle,
    subjectName: summary.settings.subjectName,
    kkm: summary.settings.kkm,
    availableClasses: summary.availableClasses,
    totalEncryptedRecords: summary.totalEncryptedRecords,
    encryptionAlgorithm: 'AES-256-GCM + ECDH P-256',
  };
}

export function processGradeLookup(
  rawBody: unknown,
  clientIp: string,
): { status: number; body: Record<string, unknown> } {
  if (!checkRateLimit(`lookup:${clientIp}`, 60, 60_000)) {
    return {
      status: 429,
      body: { error: 'Terlalu banyak percobaan pencarian. Tunggu satu menit lalu coba lagi.' },
    };
  }

  const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as {
    kelas?: unknown;
    absen?: unknown;
    clientPublicKey?: unknown;
  };

  if (typeof body.kelas !== 'string' || (typeof body.absen !== 'string' && typeof body.absen !== 'number')) {
    return {
      status: 400,
      body: { error: 'Kelas dan nomor absen wajib dipilih.' },
    };
  }
  if (typeof body.clientPublicKey !== 'string' || body.clientPublicKey.length < 32) {
    return {
      status: 400,
      body: { error: 'Kunci enkripsi sesi klien diperlukan untuk akses privat.' },
    };
  }

  try {
    const match = findStudentEncrypted(body.kelas, body.absen);
    if (!match) {
      return {
        status: 404,
        body: {
          error: `Data nilai untuk Kelas ${body.kelas.trim().toUpperCase()} No. Absen ${body.absen} tidak ditemukan.`,
        },
      };
    }

    const { matches, settings } = match;
    const { students } = listAllDecryptedStudents();
    const gradePrefix = matches[0]?.record.kelas.charAt(0) ?? '';
    const sameGradeStudents = students.filter((s) => s.kelas.charAt(0) === gradePrefix);
    const sortedScores = sameGradeStudents.map((s) => s.nilai).sort((a, b) => b - a);
    const rankByScore = new Map<number, number>();
    sortedScores.forEach((score, idx) => {
      if (!rankByScore.has(score)) {
        rankByScore.set(score, idx + 1);
      }
    });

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
        rank: rankByScore.get(record.nilai) ?? 1,
        totalStudents: sameGradeStudents.length,
      };
    });

    const sealed = sealPayloadForClient({ results }, body.clientPublicKey);
    return {
      status: 200,
      body: sealed as unknown as Record<string, unknown>,
    };
  } catch (error) {
    return {
      status: 400,
      body: {
        error: error instanceof Error ? error.message : 'Gagal memproses permintaan enkripsi.',
      },
    };
  }
}
