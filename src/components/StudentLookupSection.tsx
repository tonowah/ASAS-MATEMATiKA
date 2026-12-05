import { useEffect, useRef, useState } from 'react';
import { Lock, Search, ArrowRight, RotateCcw, AlertCircle, ChevronDown, CheckCircle2, TrendingUp } from 'lucide-react';
import { lookupEncryptedGrade, type DecryptedLookupResponse, type PublicConfig } from '../lib/e2eCrypto';
import { CelebrationCanvas } from './CelebrationCanvas';
import { StudentResultCard } from './StudentResultCard';

interface StudentLookupSectionProps {
  config: PublicConfig;
}

const CLASS_OPTIONS = ['8A', '9A', '9B', '9C', '9D', '9E', '9F', '9G', '9H'] as const;
const ABSEN_OPTIONS = Array.from({ length: 33 }, (_, i) => i + 1);

export function StudentLookupSection({ config }: StudentLookupSectionProps) {
  const [kelas, setKelas] = useState('');
  const [absen, setAbsen] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lookupData, setLookupData] = useState<DecryptedLookupResponse | null>(null);
  const [celebrationKey, setCelebrationKey] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const performLookup = async (selectedKelas: string, selectedAbsen: string) => {
    const normalizedKelas = selectedKelas.trim().toUpperCase();
    const parsedAbsen = Number.parseInt(selectedAbsen.trim(), 10);

    if (!/^(8A|9[A-H])$/.test(normalizedKelas)) {
      return;
    }
    if (!Number.isInteger(parsedAbsen) || parsedAbsen < 1 || parsedAbsen > 33) {
      return;
    }

    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const response = await lookupEncryptedGrade(normalizedKelas, parsedAbsen, controller.signal);
      setLookupData(response);
      const anyPassed = response.results.some((r) => r.status === 'LULUS_KKM');
      if (anyPassed && response.results[0]) {
        setCelebrationKey(`${response.results[0].kelas}-${response.results[0].absen}-${Date.now()}`);
      } else {
        setCelebrationKey(null);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setLookupData(null);
      setCelebrationKey(null);
      setError(err instanceof Error ? err.message : 'Gagal memeriksa nilai.');
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  };

  // Automatically fetch & decrypt as soon as both dropdowns (Kelas 9A-9H & Absen 1-33) are selected
  useEffect(() => {
    if (!kelas || !absen) {
      setError(null);
      return;
    }
    void performLookup(kelas, absen);
  }, [kelas, absen]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!kelas) {
      setError('Silakan pilih kelas terlebih dahulu (8A, 9A – 9H).');
      return;
    }
    if (!absen) {
      setError('Silakan pilih nomor absen terlebih dahulu (1 – 33).');
      return;
    }
    void performLookup(kelas, absen);
  };

  const handleClear = () => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    setKelas('');
    setAbsen('');
    setError(null);
    setLookupData(null);
    setCelebrationKey(null);
  };

  return (
    <>
      <CelebrationCanvas triggerKey={celebrationKey} />

      <div className="space-y-10 print:space-y-0">
        {/* Hero Split Grid (Without desk/book illustration) */}
        <section className="no-print grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
          {/* Left Column: Student Dropdown Lookup Card */}
          <div className="flex flex-col justify-between rounded-xl border border-sky-200/80 bg-white p-6 shadow-sm sm:p-8 lg:col-span-8">
            <div className="space-y-6">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-teal-800">
                  <span>{config.schoolName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{config.assessmentTitle}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">KKM {config.kkm}</span>
                </div>

                <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl text-balance">
                  Pengumuman Nilai ASAS MATEMATIKA 2026 Kelas 9
                </h1>
              </div>

              <form onSubmit={handleManualSubmit} className="space-y-5 pt-2">
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  {/* Dropdown Kelas 9A - 9H */}
                  <div className="space-y-2">
                    <label htmlFor="select-kelas" className="block text-sm font-semibold text-slate-800">
                      Kelas
                    </label>
                    <div className="relative">
                      <select
                        id="select-kelas"
                        value={kelas}
                        onChange={(e) => setKelas(e.target.value)}
                        className="block w-full appearance-none rounded-lg border border-sky-200 bg-sky-50/40 px-4 py-3 pr-10 text-base font-medium text-slate-900 transition-colors focus:border-sky-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                      >
                        <option value="">Pilih Kelas</option>
                        {CLASS_OPTIONS.map((cls) => (
                          <option key={cls} value={cls}>
                            {cls}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sky-800"
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  {/* Dropdown Nomor Absen 1 - 33 */}
                  <div className="space-y-2">
                    <label htmlFor="select-absen" className="block text-sm font-semibold text-slate-800">
                      Nomor Absen
                    </label>
                    <div className="relative">
                      <select
                        id="select-absen"
                        value={absen}
                        onChange={(e) => setAbsen(e.target.value)}
                        className="block w-full appearance-none rounded-lg border border-sky-200 bg-sky-50/40 px-4 py-3 pr-10 font-mono-tabular text-base font-medium text-slate-900 transition-colors focus:border-sky-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                      >
                        <option value="">Pilih Absen</option>
                        {ABSEN_OPTIONS.map((num) => (
                          <option key={num} value={String(num)}>
                            {num}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sky-800"
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                </div>

                {/* Error Feedback */}
                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-900"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Form Actions */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-sky-800 to-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:from-sky-900 hover:to-teal-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-800 whitespace-nowrap shrink-0"
                  >
                    <Search className="h-4 w-4" aria-hidden="true" />
                    <span>{loading ? 'Mendekripsi Nilai...' : 'Lihat Hasil Nilai'}</span>
                    {!loading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                  </button>

                  {(kelas || absen || lookupData || error) && (
                    <button
                      type="button"
                      onClick={handleClear}
                      className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="mt-6 flex items-center gap-2 border-t border-slate-200 pt-4 text-xs text-slate-500">
              <Lock className="h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
              <span>
                Data nilai disimpan terenkripsi ({config.encryptionAlgorithm}) untuk menjaga privasi setiap siswa.
              </span>
            </div>
          </div>

          {/* Right Column: Clean KKM 78 Information Panel (No Book/Desk Image) */}
          <div className="flex flex-col justify-between rounded-xl border border-sky-200/80 bg-gradient-to-br from-sky-50/80 via-white to-emerald-50/70 p-6 shadow-sm sm:p-8 lg:col-span-4">
            <div className="space-y-5">
              <div>
                <div className="text-xs font-semibold text-teal-800">Standar Ketuntasan Minimal</div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-mono-tabular text-4xl font-bold text-sky-900">{config.kkm}</span>
                  <span className="text-sm font-medium text-slate-600">/ 100</span>
                </div>
              </div>

              <div className="space-y-4 border-t border-sky-200/70 pt-5">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900">Nilai ≥ {config.kkm} · Tuntas</div>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                      Siswa dinyatakan tuntas dan tidak perlu mengikuti evaluasi perbaikan.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <TrendingUp className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900">Nilai &lt; {config.kkm} · Remidi</div>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                      Siswa akan mendapatkan panduan remidi pribadi untuk mencapai batas KKM {config.kkm}.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 border-t border-sky-200/70 pt-4 text-xs leading-relaxed text-slate-500">
              Setiap hasil hanya dibuka di perangkat siswa bersangkutan setelah memilih kelas dan nomor absen.
            </div>
          </div>
        </section>

        {/* Decrypted Result Stage */}
        {lookupData && lookupData.results.length > 0 && (
          <div className="space-y-6 print:space-y-4">
            {lookupData.results.map((item) => (
              <StudentResultCard
                key={`${item.kelas}-${item.absen}-${item.nama}`}
                result={item}
                keyFingerprint={lookupData.keyFingerprint}
                algorithm={lookupData.algorithm}
                onClear={handleClear}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
