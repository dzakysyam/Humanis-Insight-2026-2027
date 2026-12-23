import { describe, expect, it } from 'vitest';
import {
  CONFIRMED_MODULE_GRANT_COUNT,
  MODULE_ACCESS_MATRIX,
  canAccessModule,
  hasIdenticalModuleList,
  listAccessibleModules,
} from '../../src/domain/identity/module-access-matrix';
import { MODULE_KEYS, type ModuleKey } from '../../src/domain/identity/module';
import { ROLE_KEYS, type RoleKey } from '../../src/domain/identity/role';

/**
 * Matriks akses modul sekolah, 20 November 2026.
 *
 * Setiap pasangan role dan modul diuji satu per satu, termasuk pasangan
 * yang harus ditolak.
 */
const EXPECTED: Record<RoleKey, readonly ModuleKey[]> = {
  KEPALA_SEKOLAH: ['HUMANIS', 'TATA_USAHA', 'RIASEC', 'EPOINT', 'ALUMNI', 'PRESTA', 'ERAPORT'],
  ADMIN_IT: ['HUMANIS', 'TATA_USAHA', 'RIASEC', 'EPOINT', 'ALUMNI', 'PRESTA', 'ERAPORT'],
  BK: ['HUMANIS', 'EPOINT', 'ALUMNI', 'RIASEC', 'ERAPORT', 'PRESTA'],
  GURU: ['HUMANIS', 'ERAPORT', 'EPOINT', 'PRESTA'],
  TATA_USAHA: ['TATA_USAHA', 'ALUMNI', 'HUMANIS'],
  SISWA: ['PRESTA'],
};

describe('matriks akses modul', () => {
  it('menguji setiap kombinasi role dan modul', () => {
    for (const role of ROLE_KEYS) {
      for (const module of MODULE_KEYS) {
        const expected = EXPECTED[role].includes(module);
        expect(canAccessModule(role, module), `${role} -> ${module}`).toBe(expected);
      }
    }
  });

  it('memuat seluruh modul yang ada di matriks sekolah', () => {
    for (const role of ROLE_KEYS) {
      expect([...MODULE_ACCESS_MATRIX[role]].sort()).toEqual([...EXPECTED[role]].sort());
    }
  });

  it('memberi Eraport kepada Kepala Sekolah, Admin IT, BK, dan Guru tetapi tidak kepada Siswa', () => {
    expect(canAccessModule('KEPALA_SEKOLAH', 'ERAPORT')).toBe(true);
    expect(canAccessModule('ADMIN_IT', 'ERAPORT')).toBe(true);
    expect(canAccessModule('BK', 'ERAPORT')).toBe(true);
    expect(canAccessModule('GURU', 'ERAPORT')).toBe(true);
    expect(canAccessModule('SISWA', 'ERAPORT')).toBe(false);
    expect(canAccessModule('TATA_USAHA', 'ERAPORT')).toBe(false);
  });

  it('tidak memberi modul di luar daftar sekolah', () => {
    expect(canAccessModule('GURU', 'RIASEC')).toBe(false);
    expect(canAccessModule('GURU', 'ALUMNI')).toBe(false);
    expect(canAccessModule('GURU', 'TATA_USAHA')).toBe(false);
    expect(canAccessModule('TATA_USAHA', 'RIASEC')).toBe(false);
    expect(canAccessModule('TATA_USAHA', 'EPOINT')).toBe(false);
  });

  it('memisahkan daftar modul super admin dari kewenangan operasional role lain', () => {
    expect(hasIdenticalModuleList('KEPALA_SEKOLAH', 'ADMIN_IT')).toBe(true);
    expect(hasIdenticalModuleList('KEPALA_SEKOLAH', 'BK')).toBe(false);
    expect(hasIdenticalModuleList('KEPALA_SEKOLAH', 'GURU')).toBe(false);
  });

  it('menghitung jumlah pasangan yang disahkan', () => {
    expect(CONFIRMED_MODULE_GRANT_COUNT).toBe(28);
    expect(CONFIRMED_MODULE_GRANT_COUNT).toBe(
      Object.values(EXPECTED).reduce((total, modules) => total + modules.length, 0),
    );
  });

  it('menggabungkan modul untuk pengguna dengan beberapa role', () => {
    const combined = listAccessibleModules(['GURU', 'TATA_USAHA']);
    expect(combined).toContain('HUMANIS');
    expect(combined).toContain('ERAPORT');
    expect(combined).toContain('TATA_USAHA');
    expect(combined).toContain('ALUMNI');
    expect(combined).not.toContain('RIASEC');
  });

  it('memastikan daftar modul ADMIN_IT sesuai matriks super admin', () => {
    const adminModules = listAccessibleModules(['ADMIN_IT']);
    expect(adminModules.sort()).toEqual([...EXPECTED.ADMIN_IT].sort());
  });
});
