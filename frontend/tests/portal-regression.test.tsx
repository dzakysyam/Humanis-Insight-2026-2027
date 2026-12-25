import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { CommandPalette } from '../src/components/layout/command-palette';
import { FieldCompliancePanel } from '../src/components/humanis/field-compliance-panel';
import { visibleNavGroups } from '../src/lib/navigation';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('Ctrl+K menyisakan satu tujuan per URL dan benar-benar menghapus hasil lama', () => {
  const items = visibleNavGroups(['KEPALA_SEKOLAH']).flatMap((g) =>
    g.items.map((item) => ({ ...item, group: g.key })),
  );
  const modules = items.filter((i) => i.href.startsWith('/modul/')).map((i) => ({
    ...i, label: i.href.split('/').pop()!, description: 'Buka modul', group: 'MODUL',
  }));
  expect(modules.length).toBeGreaterThan(1);
  render(<CommandPalette items={[...items, ...modules]} />);
  fireEvent.keyDown(document, { ctrlKey: true, key: 'k' });
  const dialog = within(screen.getByRole('dialog'));
  const query = (value: string) => fireEvent.change(dialog.getByRole('searchbox'), { target: { value } });
  expect(dialog.getAllByRole('button')).toHaveLength(new Set(items.map(i => i.href)).size);
  query(' RIASEC ');
  expect(dialog.getAllByRole('button')).toHaveLength(1);
  query('ZZQATN999NORESULT');
  expect(dialog.queryAllByRole('button')).toHaveLength(0);
  expect(dialog.getByText('Tidak ada tujuan navigasi yang cocok.')).toBeVisible();
  query('alumni');
  expect(dialog.getAllByRole('button')).toHaveLength(1);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('menampilkan nama aplikasi untuk dua kewajiban BK dengan judul dan tenggat yang sama', async () => {
  const items = ['Tracer Study', 'RIASEC'].map(sourceLabel => ({
    sourceLabel, sourceSystem: sourceLabel, kind: 'LAPORAN_BULANAN_BELUM',
    title: 'Laporan Desember 2026 belum dikirim', detail: '31 Desember', feedback: null,
  }));
  const fields = [{ fieldCode: 'BK', fieldName: 'BK', items, status: 'BELUM', feedback: [], reminderEnabled: true }];
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ data: { fields, generatedAt: '2026-12-21T00:00:00Z' } })));
  render(<FieldCompliancePanel />);
  expect(await screen.findByText('RIASEC')).toBeVisible();
  expect(screen.getByText('Tracer Study')).toBeVisible();
  expect(screen.getAllByText('Laporan Desember 2026 belum dikirim')).toHaveLength(2);
});
