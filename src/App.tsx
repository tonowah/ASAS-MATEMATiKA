import { useCallback, useEffect, useState } from 'react';
import { StudentLookupSection } from './components/StudentLookupSection';
import type { PublicConfig } from './lib/e2eCrypto';

const FALLBACK_CONFIG: PublicConfig = {
  schoolName: 'SMP Negeri 4 Jember',
  assessmentTitle: 'Asesmen Sumatif Akhir Semester (ASAS) Matematika 2026',
  subjectName: 'Matematika',
  kkm: 78,
  availableClasses: ['8A', '9A', '9B', '9C', '9D', '9E', '9F', '9G', '9H'],
  totalEncryptedRecords: 282,
  encryptionAlgorithm: 'AES-256-GCM + ECDH P-256',
};

const SCHOOL_LOGO_SRC = '/assets/aistudio/27683205smp-removebg-preview-500x500_f8460a06.png';

export default function App() {
  const [config, setConfig] = useState<PublicConfig>(FALLBACK_CONFIG);
  const [logoFailed, setLogoFailed] = useState(false);

  const loadConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/config');
      if (res.ok) {
        const data = (await res.json()) as PublicConfig;
        setConfig(data);
      }
    } catch {
      // Keep fallback config cleanly
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-sky-50/70 via-slate-50 to-emerald-50/40 text-slate-900 print:min-h-0 print:bg-white">
      {/* Official School Letterhead (Kop SMP Negeri 4 Jember) */}
      <header className="border-b border-sky-900/20 bg-gradient-to-r from-sky-900 via-sky-800 to-teal-800 text-white no-print">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-3.5">
            {!logoFailed && (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-white/95 p-1 shadow-sm sm:h-14 sm:w-14">
                <img
                  src={SCHOOL_LOGO_SRC}
                  alt="Logo Resmi SMP Negeri 4 Jember"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="h-full w-full object-contain"
                />
              </div>
            )}
            <div className="space-y-0.5">
              <div className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
                {config.schoolName}
              </div>
              <p className="text-xs text-sky-100 sm:text-sm">
                Pengumuman Hasil Asesmen Sumatif Akhir Semester (ASAS) Matematika 2026
              </p>
              <p className="text-xs font-medium text-emerald-100 tabular-nums">
                Tahun Ajaran 2026-2027
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Proportional Developer Credit Bar directly below the blue header */}
      <div className="border-b border-sky-200/70 bg-white/85 no-print">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5 text-xs text-slate-600 sm:px-6 lg:px-8">
          <span>Portal Pengumuman Kelas 9</span>
          <span className="font-semibold text-sky-900">App Developer: Wahyudi Hartono</span>
        </div>
      </div>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8 print:max-w-none print:p-0">
        <StudentLookupSection config={config} />
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-sky-200/70 bg-white/80 no-print">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div>
            {config.schoolName} · {config.assessmentTitle} · Kelas 9
          </div>
          <div className="font-medium text-sky-900">
            App Developer: Wahyudi Hartono
          </div>
        </div>
      </footer>
    </div>
  );
}
