'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  BAKAT_QUESTIONS,
  RIASEC_META,
  RIASEC_QUESTIONS,
  type RiasecCode,
} from '@/lib/riasec-data';
import type { RiasecAssessmentRecord } from '@/app/api/v1/riasec/assessments/route';

type Step = 'landing' | 'form' | 'result';

const SCALE = [
  { val: 1, label: 'Sangat Tidak Sesuai' },
  { val: 2, label: 'Tidak Sesuai' },
  { val: 3, label: 'Netral' },
  { val: 4, label: 'Sesuai' },
  { val: 5, label: 'Sangat Sesuai' },
];

export type RiasecStudentAppProps = {
  /** NIS dari sesi siswa. Bila ada, kolom NIS dikunci karena server memakai NIS sesi. */
  readonly lockedNis?: string | null;
  readonly defaultNama?: string;
};

export function RiasecStudentApp({ lockedNis = null, defaultNama = '' }: RiasecStudentAppProps = {}) {
  const [step, setStep] = useState<Step>('landing');
  const [nama, setNama] = useState(defaultNama);
  const [nis, setNis] = useState(lockedNis ?? '');
  const [kelas, setKelas] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState<'L' | 'P'>('L');
  const [riasecAnswers, setRiasecAnswers] = useState<Record<number, number>>({});
  const [bakatAnswers, setBakatAnswers] = useState<Record<number, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RiasecAssessmentRecord | null>(null);

  const totalQuestions = RIASEC_QUESTIONS.length + BAKAT_QUESTIONS.length;
  const answeredCount =
    Object.keys(riasecAnswers).length + Object.keys(bakatAnswers).length;
  const progressPct = Math.round((answeredCount / totalQuestions) * 100);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!nama.trim() || !nis.trim() || !kelas.trim()) {
      setError('Mohon lengkapi Nama, NIS, dan Kelas terlebih dahulu.');
      return;
    }
    if (answeredCount < totalQuestions) {
      setError(`Masih ada ${totalQuestions - answeredCount} pernyataan yang belum dijawab.`);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/riasec/assessments', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          nama: nama.trim(),
          nis: nis.trim(),
          kelas: kelas.trim(),
          jenisKelamin,
          riasecAnswers,
          bakatAnswers,
        }),
      });
      const body = (await res.json().catch(() => null)) as {
        data?: { record?: RiasecAssessmentRecord };
        error?: { message?: string };
      } | null;
      if (res.status === 401) {
        setError('Sesi berakhir. Silakan masuk lagi melalui Humanis Insight.');
        return;
      }
      if (!res.ok || !body?.data?.record) {
        setError(body?.error?.message ?? 'Gagal menyimpan hasil asesmen.');
        return;
      }
      setResult(body.data.record);
      setStep('result');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setError('Koneksi bermasalah saat menyimpan asesmen.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="min-h-screen overflow-x-clip text-black"
      style={{
        backgroundColor: '#0099ff',
        fontFamily: "var(--font-fredoka), 'Fredoka', var(--font-plus-jakarta-sans), sans-serif",
      }}
    >
      {/* Navbar neo-brutalisme sesuai desain asli RIASEC SMK Tiara Nusa */}
      <nav className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6 lg:px-12">
        <button
          type="button"
          onClick={() => setStep('landing')}
          className="flex items-center gap-3 rounded-full border-4 border-black bg-white px-4 py-2 text-left shadow-[6px_6px_0_0_#000] transition-transform hover:-translate-y-0.5 sm:px-5"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icon.jpg"
            alt="Logo SMK Tiara Nusa"
            className="h-9 w-9 rounded-full object-contain"
          />
          <span className="text-lg font-bold tracking-wide text-[#ff007f] sm:text-2xl">
            SMK Tiara Nusa
          </span>
        </button>

        <div className="flex items-center gap-3">
          <Link
            href="/modul/riasec"
            className="inline-flex items-center gap-2 rounded-full border-4 border-black bg-white px-5 py-2 text-sm font-bold shadow-[6px_6px_0_0_#000] transition-all hover:bg-[#ffde00] active:translate-x-1 active:translate-y-1 active:shadow-none sm:text-base"
          >
            Login BK / SSO
          </Link>
        </div>
      </nav>

      {step === 'landing' ? (
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-12 lg:py-16">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-12">
            <div className="z-10 space-y-6">
              <div className="inline-block -rotate-2 rounded-full border-4 border-black bg-[#ffde00] px-4 py-1.5 text-base font-bold shadow-[6px_6px_0_0_#000] sm:text-lg">
                Kenali Potensimu!
              </div>
              <h1
                className="text-4xl font-extrabold leading-tight text-white drop-shadow-[4px_4px_0_#000] sm:text-5xl lg:text-6xl"
                style={{ WebkitTextStroke: '1.5px black' }}
              >
                TEMUKAN MINAT &amp; BAKATMU HARI INI!
              </h1>
              <p className="inline-block rounded-2xl border-4 border-black bg-white p-4 text-base font-semibold shadow-[6px_6px_0_0_#000] sm:text-xl">
                Isi data dirimu dan jawab pernyataan RIASEC &amp; Bakat dengan jujur untuk merancang arah jurusan dan kariermu.
              </p>
              <div>
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  className="mt-2 inline-block cursor-pointer rounded-full border-4 border-black bg-[#ff007f] px-8 py-4 text-lg font-bold text-white shadow-[8px_8px_0_0_#000] transition-all hover:brightness-105 active:translate-x-1.5 active:translate-y-1.5 active:shadow-none sm:px-10 sm:py-5 sm:text-2xl"
                >
                  MULAI ASESMEN SEKARANG!
                </button>
              </div>
            </div>

            <div className="relative mt-6 flex justify-center lg:mt-0">
              <div
                aria-hidden="true"
                className="absolute h-64 w-64 rounded-full border-8 border-black bg-[#ffde00] shadow-[10px_10px_0_0_#000] sm:h-80 sm:w-80 lg:h-96 lg:w-96"
              />
              <div className="relative w-full max-w-sm rotate-2 rounded-3xl border-8 border-black bg-white p-6 text-center shadow-[10px_10px_0_0_#000] sm:p-8">
                <h2 className="mb-3 text-3xl font-extrabold text-[#0099ff] sm:text-4xl">RIASEC</h2>
                <div className="mx-auto mb-4 grid grid-cols-3 gap-2">
                  {(['R', 'I', 'A', 'S', 'E', 'C'] as RiasecCode[]).map((code) => (
                    <span
                      key={code}
                      className="rounded-xl border-2 border-black py-1.5 text-sm font-extrabold text-white"
                      style={{ backgroundColor: RIASEC_META[code].color }}
                    >
                      {code} · {RIASEC_META[code].short.slice(0, 4)}
                    </span>
                  ))}
                </div>
                <p className="text-base font-bold sm:text-lg">
                  Rancang masa depan kariermu berdasarkan kepribadian dan bakat utamamu!
                </p>
              </div>
            </div>
          </div>
        </main>
      ) : step === 'form' ? (
        <main className="mx-auto max-w-4xl px-4 pb-16 pt-4 sm:px-6">
          <div className="mb-6 rounded-3xl border-4 border-black bg-white p-5 shadow-[8px_8px_0_0_#000] sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-xl font-extrabold sm:text-2xl">Asesmen Minat &amp; Bakat RIASEC</h1>
              <span className="rounded-full border-2 border-black bg-[#ffde00] px-3 py-1 text-xs font-bold sm:text-sm">
                {answeredCount}/{totalQuestions} terjawab ({progressPct}%)
              </span>
            </div>
            <div className="mt-3 h-3 w-full overflow-hidden rounded-full border-2 border-black bg-zinc-100">
              <div
                className="h-full bg-[#ff007f] transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Identitas Siswa */}
            <section className="rounded-3xl border-4 border-black bg-white p-5 shadow-[8px_8px_0_0_#000] sm:p-6">
              <h2 className="mb-4 text-lg font-extrabold text-[#0099ff]">1. Data Diri Siswa</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="grid gap-1 text-sm font-bold">
                  Nama Lengkap
                  <input
                    type="text"
                    required
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder="Masukkan nama lengkap"
                    className="rounded-xl border-2 border-black px-3 py-2.5 text-sm font-medium outline-none focus:bg-[#fffdf0]"
                  />
                </label>
                <label className="grid gap-1 text-sm font-bold">
                  NIS
                  <input
                    type="text"
                    required
                    value={nis}
                    readOnly={Boolean(lockedNis)}
                    aria-readonly={Boolean(lockedNis)}
                    onChange={(e) => setNis(e.target.value)}
                    placeholder="Contoh: 20260001"
                    className="rounded-xl border-2 border-black px-3 py-2.5 text-sm font-medium outline-none focus:bg-[#fffdf0]"
                  />
                </label>
                <label className="grid gap-1 text-sm font-bold">
                  Kelas
                  <input
                    type="text"
                    required
                    value={kelas}
                    onChange={(e) => setKelas(e.target.value)}
                    placeholder="Contoh: X TJKT 1"
                    className="rounded-xl border-2 border-black px-3 py-2.5 text-sm font-medium outline-none focus:bg-[#fffdf0]"
                  />
                </label>
                <label className="grid gap-1 text-sm font-bold">
                  Jenis Kelamin
                  <select
                    value={jenisKelamin}
                    onChange={(e) => setJenisKelamin(e.target.value as 'L' | 'P')}
                    className="rounded-xl border-2 border-black bg-white px-3 py-2.5 text-sm font-medium outline-none"
                  >
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </label>
              </div>
            </section>

            {/* 36 Pertanyaan RIASEC */}
            <section className="rounded-3xl border-4 border-black bg-white p-5 shadow-[8px_8px_0_0_#000] sm:p-6">
              <h2 className="mb-1 text-lg font-extrabold text-[#ff007f]">
                2. Pernyataan Minat Karier RIASEC (36 Soal)
              </h2>
              <p className="mb-4 text-xs font-semibold text-zinc-600">
                Pilih 1 (Sangat Tidak Sesuai) hingga 5 (Sangat Sesuai).
              </p>
              <div className="space-y-4">
                {RIASEC_QUESTIONS.map((q) => (
                  <div key={q.id} className="rounded-2xl border-2 border-black bg-zinc-50 p-3.5">
                    <p className="mb-2.5 text-sm font-bold">
                      {q.id}. {q.text}
                    </p>
                    <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                      {SCALE.map((s) => {
                        const selected = riasecAnswers[q.id] === s.val;
                        return (
                          <button
                            key={s.val}
                            type="button"
                            onClick={() =>
                              setRiasecAnswers((prev) => ({ ...prev, [q.id]: s.val }))
                            }
                            title={s.label}
                            className={`cursor-pointer rounded-xl border-2 border-black py-2 text-xs font-extrabold transition-all sm:text-sm ${
                              selected
                                ? 'bg-[#ffde00] shadow-[3px_3px_0_0_#000]'
                                : 'bg-white hover:bg-zinc-100'
                            }`}
                          >
                            {s.val}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* 8 Pertanyaan Bakat */}
            <section className="rounded-3xl border-4 border-black bg-white p-5 shadow-[8px_8px_0_0_#000] sm:p-6">
              <h2 className="mb-1 text-lg font-extrabold text-[#0099ff]">
                3. Aspek Bakat Utama (8 Soal)
              </h2>
              <p className="mb-4 text-xs font-semibold text-zinc-600">
                Pilih 1 (Sangat Tidak Sesuai) hingga 5 (Sangat Sesuai).
              </p>
              <div className="space-y-4">
                {BAKAT_QUESTIONS.map((q) => (
                  <div key={q.id} className="rounded-2xl border-2 border-black bg-zinc-50 p-3.5">
                    <p className="mb-2.5 text-sm font-bold">
                      {q.id}. [{q.aspect}] {q.text}
                    </p>
                    <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                      {SCALE.map((s) => {
                        const selected = bakatAnswers[q.id] === s.val;
                        return (
                          <button
                            key={s.val}
                            type="button"
                            onClick={() =>
                              setBakatAnswers((prev) => ({ ...prev, [q.id]: s.val }))
                            }
                            title={s.label}
                            className={`cursor-pointer rounded-xl border-2 border-black py-2 text-xs font-extrabold transition-all sm:text-sm ${
                              selected
                                ? 'bg-[#ffde00] shadow-[3px_3px_0_0_#000]'
                                : 'bg-white hover:bg-zinc-100'
                            }`}
                          >
                            {s.val}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {error ? (
              <div className="rounded-2xl border-4 border-black bg-[#ffde00] p-4 text-sm font-extrabold">
                {error}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setStep('landing')}
                className="cursor-pointer rounded-full border-4 border-black bg-white px-6 py-3 text-sm font-extrabold shadow-[5px_5px_0_0_#000]"
              >
                Kembali
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="cursor-pointer rounded-full border-4 border-black bg-[#ff007f] px-8 py-3.5 text-base font-extrabold text-white shadow-[6px_6px_0_0_#000] disabled:opacity-60"
              >
                {submitting ? 'Menyimpan Hasil...' : 'LIHAT HASIL ASESMEN'}
              </button>
            </div>
          </form>
        </main>
      ) : result ? (
        <main className="mx-auto max-w-4xl px-4 pb-16 pt-4 sm:px-6">
          <section className="rounded-3xl border-4 border-black bg-white p-6 shadow-[10px_10px_0_0_#000] sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b-4 border-black pb-5">
              <div>
                <span className="inline-block rounded-full border-2 border-black bg-[#ffde00] px-3 py-1 text-xs font-extrabold">
                  HASIL ASESMEN RIASEC
                </span>
                <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">{result.nama}</h1>
                <p className="text-sm font-bold text-zinc-600">
                  NIS {result.nis} · {result.kelas}
                </p>
              </div>
              <div className="rounded-2xl border-4 border-black bg-[#ff007f] px-6 py-3 text-center text-white shadow-[5px_5px_0_0_#000]">
                <div className="text-xs font-bold uppercase tracking-wider">Kode Holland</div>
                <div className="text-3xl font-extrabold tracking-widest">{result.hollandCode}</div>
              </div>
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <div className="space-y-3">
                <h2 className="text-lg font-extrabold">Skor 6 Dimensi RIASEC</h2>
                {(['R', 'I', 'A', 'S', 'E', 'C'] as RiasecCode[]).map((code) => {
                  const val = result.scores[code] ?? 0;
                  const pct = Math.round((val / 30) * 100);
                  return (
                    <div key={code} className="space-y-1">
                      <div className="flex justify-between text-xs font-extrabold">
                        <span>{RIASEC_META[code].name}</span>
                        <span>{val} / 30</span>
                      </div>
                      <div className="h-4 w-full overflow-hidden rounded-full border-2 border-black bg-zinc-100">
                        <div
                          className="h-full"
                          style={{ width: `${pct}%`, backgroundColor: RIASEC_META[code].color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-4">
                <div className="rounded-2xl border-4 border-black bg-[#fffdf0] p-4">
                  <h2 className="text-base font-extrabold text-[#0099ff]">
                    Tipe Dominan: {RIASEC_META[result.dominant].name}
                  </h2>
                  <p className="mt-1.5 text-sm font-semibold text-zinc-700">
                    {RIASEC_META[result.dominant].description}
                  </p>
                </div>

                <div className="rounded-2xl border-4 border-black bg-zinc-50 p-4">
                  <h3 className="text-sm font-extrabold">Rekomendasi Arah Karier &amp; Jurusan</h3>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm font-semibold">
                    {RIASEC_META[result.dominant].careers.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl border-4 border-black bg-zinc-50 p-4">
                  <h3 className="text-sm font-extrabold">3 Bakat Menonjol</h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {result.topTalents.map((t) => (
                      <span
                        key={t}
                        className="rounded-full border-2 border-black bg-[#ffde00] px-3 py-1 text-xs font-extrabold"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="cursor-pointer rounded-full border-4 border-black bg-[#ffde00] px-6 py-2.5 text-sm font-extrabold shadow-[5px_5px_0_0_#000]"
              >
                Cetak Hasil
              </button>
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setRiasecAnswers({});
                  setBakatAnswers({});
                  setStep('landing');
                }}
                className="cursor-pointer rounded-full border-4 border-black bg-white px-6 py-2.5 text-sm font-extrabold shadow-[5px_5px_0_0_#000]"
              >
                Selesai
              </button>
            </div>
          </section>
        </main>
      ) : null}
    </div>
  );
}
