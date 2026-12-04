export interface PublicConfig {
  schoolName: string;
  assessmentTitle: string;
  subjectName: string;
  kkm: number;
  availableClasses: string[];
  totalEncryptedRecords: number;
  encryptionAlgorithm: string;
}

export interface StudentGradeResult {
  kelas: string;
  absen: number;
  nama: string;
  nilai: number;
  kkm: number;
  status: 'LULUS_KKM' | 'REMIDI';
  selisihKkm: number;
  predikat: string;
  catatan: string;
  schoolName: string;
  assessmentTitle: string;
  subjectName: string;
  updatedAt: string;
  vaultIntegrityDigest: string;
  rank: number;
  totalStudents: number;
}

export interface DecryptedLookupResponse {
  results: StudentGradeResult[];
  keyFingerprint: string;
  algorithm: string;
}

interface SealedEnvelopeResponse {
  encrypted: true;
  algorithm: string;
  serverPublicKey: string;
  salt: string;
  iv: string;
  ciphertextWithTag: string;
  keyFingerprint: string;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function lookupEncryptedGrade(
  kelas: string,
  absen: number,
  signal?: AbortSignal,
): Promise<DecryptedLookupResponse> {
  if (!window.crypto?.subtle) {
    throw new Error('Browser ini tidak mendukung Web Crypto API untuk dekripsi aman.');
  }

  // 1. Generate ephemeral ECDH P-256 keypair in browser memory
  const clientKeyPair = await window.crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveBits'],
  );

  const clientPublicKeyRaw = await window.crypto.subtle.exportKey('raw', clientKeyPair.publicKey);
  const clientPublicKey = arrayBufferToBase64(clientPublicKeyRaw);

  // 2. Request encrypted grade envelope from server
  const response = await fetch('/api/nilai/cek', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kelas, absen, clientPublicKey }),
    signal,
  });

  if (!response.ok) {
    const errBody = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'Gagal mengambil data nilai terenkripsi.');
  }

  const envelope = (await response.json()) as SealedEnvelopeResponse;

  // 3. Import server's ephemeral P-256 public key
  const serverPublicKeyBytes = base64ToUint8Array(envelope.serverPublicKey);
  const serverPublicKey = await window.crypto.subtle.importKey(
    'raw',
    serverPublicKeyBytes,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );

  // 4. Derive ECDH shared secret bits & HKDF-SHA256 AES-256-GCM key
  const sharedBits = await window.crypto.subtle.deriveBits(
    { name: 'ECDH', public: serverPublicKey },
    clientKeyPair.privateKey,
    256,
  );

  const hkdfBaseKey = await window.crypto.subtle.importKey('raw', sharedBits, 'HKDF', false, ['deriveKey']);
  const saltBytes = base64ToUint8Array(envelope.salt);
  const infoBytes = new TextEncoder().encode('asas2026-e2e-transport-v1');

  const aesKey = await window.crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: saltBytes,
      info: infoBytes,
    },
    hkdfBaseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );

  // 5. Decrypt AES-256-GCM payload locally in browser
  const ivBytes = base64ToUint8Array(envelope.iv);
  const cipherBytes = base64ToUint8Array(envelope.ciphertextWithTag);

  const decryptedBuffer = await window.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivBytes },
    aesKey,
    cipherBytes,
  );

  const jsonText = new TextDecoder().decode(decryptedBuffer);
  const parsed = JSON.parse(jsonText) as { results?: StudentGradeResult[] } & Partial<StudentGradeResult>;
  const results = Array.isArray(parsed.results)
    ? parsed.results
    : parsed.nama
      ? [parsed as StudentGradeResult]
      : [];

  return {
    results,
    keyFingerprint: envelope.keyFingerprint,
    algorithm: envelope.algorithm,
  };
}
