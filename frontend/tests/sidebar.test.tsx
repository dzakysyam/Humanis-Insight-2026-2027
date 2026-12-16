import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AppSidebar } from '../src/components/layout/app-sidebar';
import { SidebarProvider, SidebarToggle } from '../src/components/layout/sidebar-context';
import { visibleNavGroups } from '../src/lib/navigation';

vi.mock('next/navigation', () => ({
  usePathname: () => '/humanis/monitoring',
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('next/image', () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: (props: { src: string; alt: string }) => <img src={props.src} alt={props.alt} />,
}));

type Listener = () => void;
let desktop = true;
const listeners = new Set<Listener>();

function setViewport(isDesktop: boolean) {
  desktop = isDesktop;
  act(() => {
    listeners.forEach((listener) => listener());
  });
}

beforeEach(() => {
  desktop = true;
  listeners.clear();
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query.includes('min-width: 1024px') ? desktop : false;
    },
    media: query,
    addEventListener: (_: string, cb: Listener) => listeners.add(cb),
    removeEventListener: (_: string, cb: Listener) => listeners.delete(cb),
  }));
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0);
    return 0;
  });
  document.documentElement.style.overflow = '';
  document.body.style.overflow = '';
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderShell(roles: Parameters<typeof visibleNavGroups>[0] = ['KEPALA_SEKOLAH']) {
  return render(
    <SidebarProvider>
      <SidebarToggle />
      <AppSidebar
        groups={visibleNavGroups(roles)}
        displayName="Demo Kepala"
        roleLabels={['Kepala Sekolah']}
      />
    </SidebarProvider>,
  );
}

function nav() {
  return document.getElementById('sidebar-navigation')!;
}

describe('sidebar responsif', () => {
  it('desktop terbuka secara default, bisa diringkas menjadi kolom ikon dengan tooltip, lalu diperluas kembali', () => {
    renderShell();
    const collapseBtn = screen.getByRole('button', { name: 'Ringkas sidebar' });
    expect(collapseBtn).toHaveAttribute('aria-expanded', 'true');
    expect(collapseBtn.className).toContain('bg-transparent');
    expect(collapseBtn.className).toContain('h-11');
    expect(collapseBtn.className).toContain('w-11');
    expect(nav()).toHaveAttribute('data-state', 'open');
    expect(nav().className).toContain('lg:w-72');
    expect(screen.queryByRole('button', { name: 'Tutup' })).toBeNull();

    // Klik chevron ganda kiri meringkas sidebar menjadi kolom ikon
    fireEvent.click(collapseBtn);
    expect(nav()).toHaveAttribute('data-state', 'collapsed');
    expect(nav().className).toContain('lg:w-20');
    expect(nav().className).not.toContain('lg:hidden');

    const expandBtn = screen.getByRole('button', { name: 'Perluas sidebar' });
    expect(expandBtn).toHaveAttribute('aria-expanded', 'false');
    expect(expandBtn.className).toContain('bg-transparent');
    expect(expandBtn.className).toContain('h-11');
    expect(expandBtn.className).toContain('w-11');
    expect(document.activeElement).toBe(expandBtn);

    // Tooltip tampil saat ikon menu di-hover dan hilang saat mouse keluar
    const monitoringLink = screen.getByRole('link', { name: /Monitoring/ });
    fireEvent.mouseEnter(monitoringLink);
    expect(screen.getByRole('tooltip')).toHaveTextContent(/Monitoring/);
    fireEvent.mouseLeave(monitoringLink);
    expect(screen.queryByRole('tooltip')).toBeNull();

    // Tooltip tampil saat ikon menu menerima fokus keyboard dan bisa ditutup lewat Escape
    fireEvent.focus(monitoringLink);
    expect(screen.getByRole('tooltip')).toHaveTextContent(/Monitoring/);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).toBeNull();

    // Klik chevron ganda kanan memperluas kembali sidebar
    fireEvent.click(expandBtn);
    expect(nav()).toHaveAttribute('data-state', 'open');
    expect(nav().className).toContain('lg:w-72');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Ringkas sidebar' }));
    expect(document.body.style.overflow).toBe('');
  });

  it('mobile tertutup secara default, dibuka sebagai drawer dengan backdrop dan kunci scroll', () => {
    desktop = false;
    renderShell();
    expect(nav()).toHaveAttribute('data-state', 'closed');
    expect(screen.queryByTestId('sidebar-backdrop')).toBeNull();

    const opener = screen.getByRole('button', { name: 'Buka menu navigasi' });
    expect(opener.className).toContain('lg:hidden');
    expect(opener.className).toContain('h-11');
    expect(opener.className).toContain('w-11');

    fireEvent.click(opener);
    expect(nav()).toHaveAttribute('data-state', 'open');
    expect(nav()).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByTestId('sidebar-backdrop')).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.documentElement.style.overflow).toBe('hidden');

    const closeBtn = screen.getByRole('button', { name: 'Tutup menu navigasi' });
    expect(closeBtn.className).toContain('bg-transparent');
    expect(closeBtn.className).toContain('h-11');
    expect(closeBtn.className).toContain('w-11');
  });

  it.each([
    [
      'tombol tutup',
      () => fireEvent.click(screen.getByRole('button', { name: 'Tutup menu navigasi' })),
    ],
    ['backdrop', () => fireEvent.click(screen.getByTestId('sidebar-backdrop'))],
    ['Escape', () => fireEvent.keyDown(document, { key: 'Escape' })],
    ['pilihan menu', () => fireEvent.click(screen.getByRole('link', { name: /Monitoring/ }))],
  ])(
    'drawer mobile tertutup lewat %s, membuka scroll lock, dan fokus kembali ke pembuka',
    (_, close) => {
      desktop = false;
      renderShell();
      const opener = screen.getByRole('button', { name: 'Buka menu navigasi' });
      fireEvent.click(opener);
      expect(document.body.style.overflow).toBe('hidden');

      close();
      expect(nav()).toHaveAttribute('data-state', 'closed');
      expect(screen.queryByTestId('sidebar-backdrop')).toBeNull();
      expect(document.body.style.overflow).toBe('');
      expect(document.activeElement).toBe(opener);
    },
  );

  it('perpindahan breakpoint membersihkan backdrop dan scroll lock', () => {
    desktop = false;
    renderShell();
    fireEvent.click(screen.getByRole('button', { name: 'Buka menu navigasi' }));
    expect(document.body.style.overflow).toBe('hidden');

    setViewport(true);
    expect(screen.queryByTestId('sidebar-backdrop')).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(nav()).toHaveAttribute('data-state', 'open');

    setViewport(false);
    expect(nav()).toHaveAttribute('data-state', 'closed');
    expect(screen.queryByTestId('sidebar-backdrop')).toBeNull();
  });

  it('daftar menu bisa difokus untuk digulir keyboard, logo dan tombol Keluar di luar area gulir', () => {
    renderShell();
    const scroller = screen.getByTestId('sidebar-scroll');
    expect(scroller).toHaveAttribute('tabindex', '0');
    expect(scroller.className).toContain('overflow-y-auto');
    expect(scroller.className).toContain('sidebar-scroll');
    const accountTrigger = document.querySelector('.sidebar-account');
    expect(accountTrigger).not.toBeNull();
    expect(scroller.contains(accountTrigger)).toBe(false);
    expect(scroller.contains(screen.getByAltText('Logo SMK Tiara Nusa'))).toBe(false);
  });

  it('menu aktif dan visibilitas sesuai role tetap dipertahankan', () => {
    renderShell(['KEPALA_SEKOLAH']);
    const active = screen.getByRole('link', { name: /Monitoring/ });
    expect(active).toHaveAttribute('aria-current', 'page');
    cleanup();

    renderShell(['GURU']);
    expect(screen.queryByRole('link', { name: /Monitoring/ })).toBeNull();
  });
});
