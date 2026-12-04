import { useState } from 'react';
import { motion } from 'motion/react';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  EyeOff,
  Printer,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import type { StudentGradeResult } from '../lib/e2eCrypto';

interface StudentResultCardProps {
  result: StudentGradeResult;
  keyFingerprint: string;
  algorithm: string;
  onClear: () => void;
}

const SCHOOL_LOGO_SRC = '/assets/aistudio/27683205smp-removebg-preview-500x500_f8460a06.png';

export function StudentResultCard({ result, keyFingerprint, algorithm, onClear }: StudentResultCardProps) {
  const [showCryptoDetails, setShowCryptoDetails] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  const isPassed = result.status === 'LULUS_KKM';
  const statusText = isPassed ? 'Tuntas' : 'Remidi';
  const absGap = Math.abs(result.selisihKkm);
  const scorePercent = Math.max(0, Math.min(100, result.nilai));
  const kkmPercent = Math.max(0, Math.min(100, result.kkm));

  const formattedDate = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(result.updatedAt));

  return (
    <motion.section
      aria-live="polite"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="print-card overflow-hidden rounded-xl border border-sky-200/80 bg-white shadow-sm"
    >
      {/* Official Print Kop */}
      <div className="border-b border-sky-100 bg-gradient-to-r from-sky-900 via-sky-800 to-teal-800 px-6 py-3.5 text-white sm:px-8 print:px-6 print:py-3">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            {!logoFailed && (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-white/95 p-0.5">
                <img
                  src={SCHOOL_LOGO_SRC}
                  alt="Logo SMP Negeri 4 Jember"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="h-full w-full object-contain"
                />
              </div>
            )}
            <span className="font-display text-sm font-bold tracking-wide">{result.schoolName}</span>
          </div>
          <span className="text-sky-100 tabular-nums">
            ASAS MATEMATIKA 2026 · KKM {result.kkm}
          </span>
        </div>
      </div>

      {/* Top Banner Area (Kolom Hasil) */}
      <div
        className={`border-b px-6 py-6 sm:px-8 print:px-6 print:py-5 ${
          isPassed ? 'border-emerald-200/70 bg-emerald-50/45' : 'border-amber-200/80 bg-amber-50/45'
        }`}
      >
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between print:flex-row print:items-center print:justify-between print:gap-5">
          <div className="flex items-start gap-5">
            {/* School Logo inside Result Column */}
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-sky-200/80 bg-white p-1.5 shadow-sm">
              {!logoFailed ? (
                <img
                  src={SCHOOL_LOGO_SRC}
                  alt="Logo SMP Negeri 4 Jember"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="h-full w-full object-contain"
                />
              ) : (
                <Award className="h-10 w-10 text-sky-800" aria-hidden="true" />
              )}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600">
                <span
                  className={`inline-flex items-center gap-1.5 font-semibold ${
                    isPassed ? 'text-emerald-700' : 'text-amber-800'
                  }`}
                >
                  {isPassed ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <TrendingUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{isPassed ? 'TUNTAS' : 'REMIDI'}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>ASAS Matematika 2026</span>
              </div>

              {isPassed ? (
                <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance">
                  <span className="block text-lg font-semibold text-emerald-800 sm:text-xl">Selamat Kepada</span>
                  <span className="mt-0.5 block">{result.nama}</span>
                </h2>
              ) : (
                <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance">
                  Tetap Semangat, {result.nama}
                </h2>
              )}

              <p className="max-w-2xl text-sm leading-relaxed text-slate-700 sm:text-base">
                {isPassed
                  ? `Telah memenuhi Kriteria Ketuntasan Minimal (KKM ${result.kkm}) pada ASAS Matematika 2026.`
                  : `Nilai kamu saat ini masih kurang ${absGap} poin dari batas KKM ${result.kkm}. Segera ikuti program perbaikan (remidi) agar kompetensi Matematika semester ini tuntas sepenuhnya.`}
              </p>
            </div>
          </div>

          {/* Score Focal Block */}
          <div className="shrink-0 border-t border-slate-200/80 pt-4 md:border-t-0 md:border-l md:pl-8 md:pt-0 print:border-t-0 print:border-l print:pl-6 print:pt-0">
            <div className="text-xs font-medium text-slate-500">Nilai Akhir ASAS Matematika</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span
                className={`font-mono-tabular text-5xl font-semibold tracking-tight ${
                  isPassed ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {result.nilai}
              </span>
              <span className="font-mono-tabular text-base text-slate-400">/ 100</span>
            </div>
            <div className="mt-1.5 text-xs font-medium text-slate-600 tabular-nums">
              {isPassed
                ? `+${absGap} poin di atas KKM ${result.kkm}`
                : `-${absGap} poin dari KKM ${result.kkm}`}
            </div>
          </div>
        </div>
      </div>

      {/* Progress & Metadata Section */}
      <div className="space-y-8 px-6 py-6 sm:px-8 sm:py-8 print:space-y-5 print:px-6 print:py-5">
        {/* KKM 78 Comparative Progress Gauge */}
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-medium text-slate-800">Posisi Nilai Terhadap KKM ({result.kkm})</span>
            <span className="font-mono-tabular text-xs font-medium text-slate-600">
              Nilai Anda: {result.nilai} · Batas Tuntas (KKM): {result.kkm}
            </span>
          </div>
          <div className="relative h-3.5 w-full overflow-hidden rounded-md bg-sky-100/70">
            <div
              className={`h-full transition-all duration-500 ${
                isPassed ? 'bg-gradient-to-r from-sky-700 to-emerald-600' : 'bg-amber-500'
              }`}
              style={{ width: `${scorePercent}%` }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-y-0 w-0.5 bg-slate-900"
              style={{ left: `${kkmPercent}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500 tabular-nums">
            <span>0</span>
            <span className="font-medium text-slate-700">Garis Batas KKM: {result.kkm}</span>
            <span>100</span>
          </div>
        </div>

        {/* Clean Hairline Details Grid (Tanpa Kelas dan Tanpa Absen) */}
        <div className="grid grid-cols-1 gap-x-8 gap-y-5 border-t border-slate-200 pt-6 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4 print:gap-x-4 print:pt-4">
          <div>
            <div className="text-xs font-medium text-slate-500">Nama Lengkap Siswa</div>
            <div className="mt-1 text-base font-semibold text-slate-900 print:text-sm">{result.nama}</div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Status</div>
            <div
              className={`mt-1 inline-flex items-center gap-1.5 text-base font-semibold print:text-sm ${
                isPassed ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {isPassed ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <TrendingUp className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{statusText}</span>
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Peringkat Siswa</div>
            <div className="mt-1 inline-flex items-center gap-1.5 text-base font-semibold text-sky-900 tabular-nums print:text-sm">
              <Award className="h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
              <span>
                #{result.rank}{' '}
                <span className="text-sm font-normal text-slate-500 print:text-xs">dari {result.totalStudents} siswa</span>
              </span>
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Tanggal Pembaruan</div>
            <div className="mt-1 text-base font-semibold text-slate-900 print:text-sm">{formattedDate}</div>
          </div>
        </div>

        {/* Teacher Feedback Note & Guidance */}
        <div className="grid grid-cols-1 gap-6 border-t border-slate-200 pt-6 lg:grid-cols-2 print:grid-cols-2 print:gap-5 print:pt-4">
          <div>
            <div className="text-xs font-medium text-slate-500">Catatan Evaluasi Guru</div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
              {result.catatan ||
                (isPassed
                  ? 'Pertahankan prestasi dan terus tingkatkan ketekunan belajar Matematika.'
                  : 'Segera temui guru Matematika untuk mendapatkan modul pendalaman dan jadwal ujian perbaikan.')}
            </p>
          </div>

          {!isPassed ? (
            <div>
              <div className="text-xs font-medium text-slate-500">Panduan Langkah Remidi</div>
              <ul className="mt-1.5 space-y-1.5 text-sm text-slate-700">
                <li>1. Tinjau kembali materi pokok ASAS Matematika 2026 bersama guru pengampu.</li>
                <li>2. Selesaikan latihan pengayaan minimal mencapai nilai target {result.kkm}.</li>
                <li>3. Ikuti jadwal evaluasi remidi resmi sesuai pengumuman sekolah.</li>
              </ul>
            </div>
          ) : (
            <div>
              <div className="text-xs font-medium text-slate-500">Informasi Sekolah &amp; Mata Pelajaran</div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                {result.schoolName} · {result.assessmentTitle}.
              </p>
            </div>
          )}
        </div>

        {/* Bottom Row: Encryption Toggle + Actions */}
        <div className="flex flex-col gap-4 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between no-print">
          <div>
            <button
              type="button"
              onClick={() => setShowCryptoDetails((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              <span>Enkripsi Privat ({algorithm})</span>
              {showCryptoDetails ? (
                <ChevronUp className="h-3 w-3" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3 w-3" aria-hidden="true" />
              )}
            </button>

            {showCryptoDetails && (
              <div className="mt-2 space-y-1 text-xs text-slate-500 font-mono-tabular">
                <div>Sidik Kunci Sesi ECDH: {keyFingerprint}</div>
                <div>Digest Integritas Vault: {result.vaultIntegrityDigest}</div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 whitespace-nowrap shrink-0"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Cetak Slip Nilai</span>
            </button>
            <button
              type="button"
              onClick={onClear}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-sky-800 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-sky-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-800 whitespace-nowrap shrink-0"
            >
              <EyeOff className="h-4 w-4" aria-hidden="true" />
              <span>Tutup &amp; Bersihkan Layar</span>
            </button>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
