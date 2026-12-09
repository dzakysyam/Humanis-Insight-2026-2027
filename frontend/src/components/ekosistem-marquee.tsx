/**
 * Marquee ekosistem modul SMK Tiara Nusa One. Diambil dari komponen SENTRA
 * (sentra-tu/src/components/landing/EcosystemMarquee.tsx) dengan daftar, ikon, dan perilaku yang sama:
 * jalur duplikat disembunyikan dari pembaca layar, berhenti saat hover/fokus, statis saat reduced motion.
 * Dibuat portabel (tanpa next/image dan tanpa CSS global SENTRA) supaya bisa dipakai semua website bidang.
 */
import "./ekosistem-marquee.css";

type Modul = { readonly key: string; readonly name: string; readonly role: string; readonly icon: string };

export const MODUL_EKOSISTEM: readonly Modul[] = [
  { key: "humanis", name: "Humanis Insight", role: "SSO & kinerja sekolah", icon: "/images/ecosystem/humanis.webp" },
  { key: "tata-usaha", name: "SENTRA Tata Usaha", role: "Murid, loket & laporan", icon: "/images/ecosystem/tata-usaha.webp" },
  { key: "eraport", name: "E-Raport", role: "Penilaian & rapor siswa", icon: "/images/ecosystem/eraport.webp" },
  { key: "riasec", name: "RIASEC", role: "Asesmen minat & bakat", icon: "/images/ecosystem/riasec.webp" },
  { key: "epoint", name: "E-Point", role: "Pelanggaran & prestasi", icon: "/images/ecosystem/epoint.webp" },
  { key: "alumni", name: "Tracer Study", role: "Data alumni sekolah", icon: "/images/ecosystem/alumni.webp" },
  { key: "presta", name: "Presta", role: "Presensi & kehadiran", icon: "/images/ecosystem/presta.webp" },
];

function Item({ m, aktif }: { m: Modul; aktif: string }) {
  return (
    <li className={`eco-marquee-chip${m.key === aktif ? " is-current" : ""}`}>
      <span className="eco-marquee-thumb">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={m.icon} alt="" width={32} height={32} className="eco-marquee-img" loading="lazy" decoding="async" />
      </span>
      <span className="eco-marquee-meta">
        <strong>{m.name}</strong>
        <span>{m.role}</span>
      </span>
    </li>
  );
}

export function EkosistemMarquee({ aktif }: { readonly aktif: string }) {
  return (
    <section className="eco-marquee-band" aria-label="Ekosistem modul terhubung SMK Tiara Nusa One">
      <div className="eco-marquee-wadah">
        <p className="eco-marquee-label">Terhubung dengan ekosistem SMK Tiara Nusa One</p>
      </div>
      <div className="eco-marquee-viewport">
        <div className="eco-marquee-track">
          <ul className="eco-marquee-group">
            {MODUL_EKOSISTEM.map((m) => <Item key={m.key} m={m} aktif={aktif} />)}
          </ul>
          <ul className="eco-marquee-group eco-marquee-clone" aria-hidden="true">
            {MODUL_EKOSISTEM.map((m) => <Item key={`c-${m.key}`} m={m} aktif={aktif} />)}
          </ul>
        </div>
      </div>
    </section>
  );
}
