import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { INITIAL_SEED_STUDENTS } from './seedData.ts';

export interface StudentRecord {
  kelas: string;
  absen: number;
  nama: string;
  nilai: number;
  catatan: string;
  updatedAt: string;
}

export interface EncryptedVaultEntry {
  blindIndex: string;
  iv: string;
  authTag: string;
  ciphertext: string;
}

export interface VaultSettings {
  schoolName: string;
  assessmentTitle: string;
  subjectName: string;
  kkm: number;
}

export interface EncryptedVaultFile {
  version: number;
  settings: VaultSettings;
  teacherAuthHash: string | null;
  records: Record<string, EncryptedVaultEntry[]>;
}

function resolveWritableDataDir(): string | null {
  const candidates = process.env.VERCEL
    ? ['/tmp/asas2026-data']
    : [path.resolve(process.cwd(), 'data'), '/tmp/asas2026-data'];

  for (const dir of candidates) {
    try {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      }
      fs.accessSync(dir, fs.constants.W_OK);
      return dir;
    } catch {
      // Try next writable directory
    }
  }
  return null;
}

const ACTIVE_DATA_DIR = resolveWritableDataDir();
const VAULT_FILE = ACTIVE_DATA_DIR
  ? path.join(ACTIVE_DATA_DIR, 'asas2026-vault.enc.json')
  : path.resolve(process.cwd(), 'data', 'asas2026-vault.enc.json');
const KEY_FILE = ACTIVE_DATA_DIR
  ? path.join(ACTIVE_DATA_DIR, '.vault.key')
  : path.resolve(process.cwd(), 'data', '.vault.key');

const DEFAULT_SETTINGS: VaultSettings = {
  schoolName: 'SMP Negeri 4 Jember',
  assessmentTitle: 'Asesmen Sumatif Akhir Semester (ASAS) Matematika 2026',
  subjectName: 'Matematika',
  kkm: 78,
};

export function normalizeKelas(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^(8A|9[A-H])$/.test(cleaned)) {
    throw new Error('Pilih kelas yang tersedia antara 8A atau 9A sampai 9H.');
  }
  return cleaned;
}

export function normalizeAbsen(raw: string | number): number {
  const num = typeof raw === 'number' ? raw : Number.parseInt(String(raw).trim(), 10);
  if (!Number.isInteger(num) || num < 1 || num > 33) {
    throw new Error('Nomor absen harus antara 1 sampai 33.');
  }
  return num;
}

export function validateNilai(raw: string | number): number {
  const num = typeof raw === 'number' ? raw : Number(String(raw).trim().replace(',', '.'));
  if (!Number.isFinite(num) || num < 0 || num > 100) {
    throw new Error('Nilai harus berupa angka antara 0 sampai 100.');
  }
  return Math.round(num * 100) / 100;
}

let cachedRandomSecret: Buffer | null = null;

function ensureDataDir(): boolean {
  if (!ACTIVE_DATA_DIR) return false;
  try {
    if (!fs.existsSync(ACTIVE_DATA_DIR)) {
      fs.mkdirSync(ACTIVE_DATA_DIR, { recursive: true, mode: 0o700 });
    }
    return true;
  } catch {
    return false;
  }
}

function getMasterSecretMaterial(): Buffer {
  const envSecret = process.env.ENCRYPTION_SECRET?.trim();
  if (envSecret && envSecret.length >= 8) {
    return Buffer.from(envSecret, 'utf8');
  }

  if (cachedRandomSecret) {
    return cachedRandomSecret;
  }

  if (ensureDataDir()) {
    try {
      if (fs.existsSync(KEY_FILE)) {
        const hex = fs.readFileSync(KEY_FILE, 'utf8').trim();
        if (/^[0-9a-f]{64}$/i.test(hex)) {
          cachedRandomSecret = Buffer.from(hex, 'hex');
          return cachedRandomSecret;
        }
      }
      const generated = crypto.randomBytes(32);
      fs.writeFileSync(KEY_FILE, generated.toString('hex'), { mode: 0o600 });
      cachedRandomSecret = generated;
      return generated;
    } catch {
      // Fall back to in-memory ephemeral key on read-only filesystems
    }
  }

  cachedRandomSecret = crypto.randomBytes(32);
  return cachedRandomSecret;
}

function deriveVaultKeys(): { vaultKey: Buffer; hmacKey: Buffer } {
  const master = getMasterSecretMaterial();
  const salt = Buffer.from('asas2026-kelas9-vault-salt-v1', 'utf8');
  const vaultKey = Buffer.from(
    crypto.hkdfSync('sha256', master, salt, Buffer.from('aes-256-gcm-record-key', 'utf8'), 32),
  );
  const hmacKey = Buffer.from(
    crypto.hkdfSync('sha256', master, salt, Buffer.from('hmac-sha256-blind-index', 'utf8'), 32),
  );
  return { vaultKey, hmacKey };
}

export function computeBlindIndex(kelas: string, absen: number | string, hmacKey: Buffer): string {
  const canonical = `${normalizeKelas(kelas)}:${String(normalizeAbsen(absen)).padStart(2, '0')}`;
  return crypto.createHmac('sha256', hmacKey).update(canonical).digest('hex');
}

export function encryptStudentRecord(
  record: StudentRecord,
  vaultKey: Buffer,
  hmacKey: Buffer,
): EncryptedVaultEntry {
  const blindIndex = computeBlindIndex(record.kelas, record.absen, hmacKey);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', vaultKey, iv);
  cipher.setAAD(Buffer.from(blindIndex, 'utf8'));
  const plaintext = JSON.stringify(record);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    blindIndex,
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    ciphertext: encrypted.toString('base64'),
  };
}

export function decryptStudentRecord(entry: EncryptedVaultEntry, vaultKey: Buffer): StudentRecord {
  const iv = Buffer.from(entry.iv, 'base64');
  const authTag = Buffer.from(entry.authTag, 'base64');
  const ciphertext = Buffer.from(entry.ciphertext, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', vaultKey, iv);
  decipher.setAAD(Buffer.from(entry.blindIndex, 'utf8'));
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  return JSON.parse(decrypted) as StudentRecord;
}

function writeVaultAtomically(vault: EncryptedVaultFile): void {
  if (!ensureDataDir()) return;
  try {
    const tmpFile = `${VAULT_FILE}.tmp.${process.pid}`;
    fs.writeFileSync(tmpFile, JSON.stringify(vault, null, 2), { mode: 0o600 });
    fs.renameSync(tmpFile, VAULT_FILE);
  } catch {
    // Keep encrypted vault in memory when disk is read-only
  }
}

function buildSeedVault(vaultKey: Buffer, hmacKey: Buffer): EncryptedVaultFile {
  const now = new Date().toISOString();
  const records: Record<string, EncryptedVaultEntry[]> = {};

  for (const item of INITIAL_SEED_STUDENTS) {
    const rec: StudentRecord = {
      kelas: normalizeKelas(item.kelas),
      absen: normalizeAbsen(item.absen),
      nama: item.nama.trim(),
      nilai: validateNilai(item.nilai),
      catatan: item.catatan.trim(),
      updatedAt: now,
    };
    const encrypted = encryptStudentRecord(rec, vaultKey, hmacKey);
    if (!records[encrypted.blindIndex]) {
      records[encrypted.blindIndex] = [];
    }
    records[encrypted.blindIndex].push(encrypted);
  }

  return {
    version: 5,
    settings: { ...DEFAULT_SETTINGS },
    teacherAuthHash: null,
    records,
  };
}

let cachedVault: EncryptedVaultFile | null = null;

export function loadVault(): { vault: EncryptedVaultFile; vaultKey: Buffer; hmacKey: Buffer } {
  const { vaultKey, hmacKey } = deriveVaultKeys();

  if (cachedVault) {
    return { vault: cachedVault, vaultKey, hmacKey };
  }

  ensureDataDir();
  if (fs.existsSync(VAULT_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(VAULT_FILE, 'utf8')) as EncryptedVaultFile;
      if (parsed.version !== 5) {
        const upgraded = buildSeedVault(vaultKey, hmacKey);
        writeVaultAtomically(upgraded);
        cachedVault = upgraded;
        return { vault: cachedVault, vaultKey, hmacKey };
      }
      // Verify at least one record decrypts cleanly with current key
      const firstBucket = Object.values(parsed.records ?? {})[0];
      if (firstBucket && firstBucket[0]) {
        decryptStudentRecord(firstBucket[0], vaultKey);
      }
      cachedVault = parsed;
      return { vault: cachedVault, vaultKey, hmacKey };
    } catch {
      // If key changed, re-seed cleanly
      const fresh = buildSeedVault(vaultKey, hmacKey);
      writeVaultAtomically(fresh);
      cachedVault = fresh;
      return { vault: cachedVault, vaultKey, hmacKey };
    }
  }

  const seeded = buildSeedVault(vaultKey, hmacKey);
  writeVaultAtomically(seeded);
  cachedVault = seeded;
  return { vault: cachedVault, vaultKey, hmacKey };
}

export function saveVault(vault: EncryptedVaultFile): void {
  cachedVault = vault;
  writeVaultAtomically(vault);
}

export function findStudentEncrypted(kelasRaw: string, absenRaw: string | number): {
  matches: Array<{ record: StudentRecord; entry: EncryptedVaultEntry }>;
  settings: VaultSettings;
} | null {
  const kelas = normalizeKelas(kelasRaw);
  const absen = normalizeAbsen(absenRaw);
  const { vault, vaultKey, hmacKey } = loadVault();
  const blindIndex = computeBlindIndex(kelas, absen, hmacKey);
  const entries = vault.records[blindIndex];
  if (!entries || entries.length === 0) {
    return null;
  }
  const matches = entries.map((entry) => ({
    record: decryptStudentRecord(entry, vaultKey),
    entry,
  }));
  return { matches, settings: vault.settings };
}

export function listAllDecryptedStudents(): {
  students: StudentRecord[];
  settings: VaultSettings;
} {
  const { vault, vaultKey } = loadVault();
  const students: StudentRecord[] = [];
  for (const bucket of Object.values(vault.records)) {
    for (const entry of bucket) {
      students.push(decryptStudentRecord(entry, vaultKey));
    }
  }
  students.sort((a, b) => {
    if (a.kelas !== b.kelas) {
      return a.kelas.localeCompare(b.kelas, 'id');
    }
    return a.absen - b.absen;
  });
  return { students, settings: vault.settings };
}

export function getPublicVaultSummary(): {
  settings: VaultSettings;
  availableClasses: string[];
  totalEncryptedRecords: number;
} {
  const { students, settings } = listAllDecryptedStudents();
  const classSet = new Set<string>(['8A', ...students.map((s) => s.kelas)]);
  const availableClasses = Array.from(classSet).sort((a, b) => a.localeCompare(b, 'id'));
  return {
    settings,
    availableClasses,
    totalEncryptedRecords: students.length,
  };
}

export function upsertStudentRecord(input: {
  kelas: string;
  absen: number | string;
  nama: string;
  nilai: number | string;
  catatan?: string;
}): StudentRecord {
  const { vault, vaultKey, hmacKey } = loadVault();
  const nama = input.nama.trim();
  if (nama.length < 2 || nama.length > 100) {
    throw new Error('Nama siswa harus antara 2 sampai 100 karakter.');
  }
  const record: StudentRecord = {
    kelas: normalizeKelas(input.kelas),
    absen: normalizeAbsen(input.absen),
    nama,
    nilai: validateNilai(input.nilai),
    catatan: (input.catatan ?? '').trim().slice(0, 300),
    updatedAt: new Date().toISOString(),
  };

  const encrypted = encryptStudentRecord(record, vaultKey, hmacKey);
  vault.records[encrypted.blindIndex] = [encrypted];
  saveVault(vault);
  return record;
}

export function bulkImportStudents(
  rows: Array<{ kelas: string; absen: number | string; nama: string; nilai: number | string; catatan?: string }>,
  mode: 'merge' | 'replace',
): number {
  const { vault, vaultKey, hmacKey } = loadVault();
  const nextRecords: Record<string, EncryptedVaultEntry[]> = mode === 'replace' ? {} : { ...vault.records };
  const now = new Date().toISOString();
  let count = 0;

  for (const row of rows) {
    const nama = String(row.nama ?? '').trim();
    if (nama.length < 2 || nama.length > 100) {
      throw new Error(`Nama siswa tidak valid pada baris "${nama || '(kosong)'}".`);
    }
    const record: StudentRecord = {
      kelas: normalizeKelas(String(row.kelas ?? '')),
      absen: normalizeAbsen(row.absen),
      nama,
      nilai: validateNilai(row.nilai),
      catatan: String(row.catatan ?? '').trim().slice(0, 300),
      updatedAt: now,
    };
    const encrypted = encryptStudentRecord(record, vaultKey, hmacKey);
    if (!nextRecords[encrypted.blindIndex]) {
      nextRecords[encrypted.blindIndex] = [];
    }
    nextRecords[encrypted.blindIndex].push(encrypted);
    count += 1;
  }

  vault.records = nextRecords;
  saveVault(vault);
  return count;
}

export function deleteStudentRecord(kelasRaw: string, absenRaw: string | number): boolean {
  const { vault, hmacKey } = loadVault();
  const blindIndex = computeBlindIndex(kelasRaw, absenRaw, hmacKey);
  if (!vault.records[blindIndex]) {
    return false;
  }
  delete vault.records[blindIndex];
  saveVault(vault);
  return true;
}

export function updateVaultSettings(partial: Partial<VaultSettings>): VaultSettings {
  const { vault } = loadVault();
  const next: VaultSettings = {
    schoolName: partial.schoolName ? partial.schoolName.trim().slice(0, 100) : vault.settings.schoolName,
    assessmentTitle: partial.assessmentTitle
      ? partial.assessmentTitle.trim().slice(0, 120)
      : vault.settings.assessmentTitle,
    subjectName: partial.subjectName ? partial.subjectName.trim().slice(0, 100) : vault.settings.subjectName,
    kkm: partial.kkm !== undefined ? validateNilai(partial.kkm) : vault.settings.kkm,
  };
  vault.settings = next;
  saveVault(vault);
  return next;
}

export interface SealedEnvelope {
  encrypted: true;
  algorithm: 'ECDH-P256-HKDF-AES-256-GCM';
  serverPublicKey: string;
  salt: string;
  iv: string;
  ciphertextWithTag: string;
  keyFingerprint: string;
}

export function sealPayloadForClient(payload: unknown, clientPublicKeyBase64: string): SealedEnvelope {
  const clientPublicKeyBuf = Buffer.from(clientPublicKeyBase64, 'base64');
  if (clientPublicKeyBuf.length !== 65 || clientPublicKeyBuf[0] !== 0x04) {
    throw new Error('Kunci publik enkripsi klien tidak valid.');
  }

  const serverEcdh = crypto.createECDH('prime256v1');
  serverEcdh.generateKeys();
  const sharedSecret = serverEcdh.computeSecret(clientPublicKeyBuf);

  const salt = crypto.randomBytes(16);
  const sessionKey = Buffer.from(
    crypto.hkdfSync('sha256', sharedSecret, salt, Buffer.from('asas2026-e2e-transport-v1', 'utf8'), 32),
  );
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', sessionKey, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const ciphertextWithTag = Buffer.concat([encrypted, authTag]);

  const keyFingerprint = crypto
    .createHash('sha256')
    .update(sessionKey)
    .digest('hex')
    .slice(0, 16)
    .toUpperCase();

  return {
    encrypted: true,
    algorithm: 'ECDH-P256-HKDF-AES-256-GCM',
    serverPublicKey: serverEcdh.getPublicKey().toString('base64'),
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    ciphertextWithTag: ciphertextWithTag.toString('base64'),
    keyFingerprint,
  };
}

export function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasscodeHash(passcode: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(passcode, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}
