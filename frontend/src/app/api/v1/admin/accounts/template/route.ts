import ExcelJS from 'exceljs';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/admin/accounts/template?format=xlsx|csv
 * Template resmi impor massal akun Siswa / Pegawai (default Excel .xlsx, mendukung CSV).
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: { message: 'Sesi tidak ditemukan.' } }, { status: 401 });
  }
  if (!user.roles.includes('ADMIN_IT') && !user.roles.includes('KEPALA_SEKOLAH')) {
    return NextResponse.json(
      { error: { message: 'Hanya Admin IT atau Kepala Sekolah yang dapat mengunduh template akun.' } },
      { status: 403 },
    );
  }

  const url = new URL(request.url);
  const format = url.searchParams.get('format')?.toLowerCase() === 'csv' ? 'csv' : 'xlsx';

  if (format === 'csv') {
    const csv = [
      'Nama Lengkap,Jenis Identitas,Nomor NISN/NIP,Role,Kelas,Kata Sandi Awal',
      'Andi Pratama,NISN,0098765432,SISWA,XI TJKT 1,TiaraNusa2026!',
      'Siti Nurhaliza,NISN,0098765433,SISWA,XI MPLB 1,TiaraNusa2026!',
      'Budi Santoso,NIP,198901012020011001,GURU,,TiaraNusa2026!',
    ].join('\r\n');
    return new NextResponse(`\uFEFF${csv}`, {
      status: 200,
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': 'attachment; filename="template-impor-siswa-user-humanis.csv"',
        'cache-control': 'no-store',
      },
    });
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Humanis Insight SMK Tiara Nusa One';
  const ws = wb.addWorksheet('Data_Siswa_User');
  ws.addRow(['Nama Lengkap', 'Jenis Identitas', 'Nomor NISN/NIP', 'Role', 'Kelas', 'Kata Sandi Awal']);
  const head = ws.getRow(1);
  head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  head.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF123568' } };

  ws.addRow(['Andi Pratama', 'NISN', '0098765432', 'SISWA', 'XI TJKT 1', 'TiaraNusa2026!']);
  ws.addRow(['Siti Nurhaliza', 'NISN', '0098765433', 'SISWA', 'XI MPLB 1', 'TiaraNusa2026!']);
  ws.addRow(['Budi Santoso', 'NIP', '198901012020011001', 'GURU', '', 'TiaraNusa2026!']);
  ws.columns = [{ width: 26 }, { width: 16 }, { width: 22 }, { width: 18 }, { width: 16 }, { width: 20 }];
  ws.getColumn(3).numFmt = '@';

  const guide = wb.addWorksheet('Panduan');
  guide.addRow(['Kolom', 'Wajib', 'Keterangan']);
  guide.getRow(1).font = { bold: true };
  guide.addRow(['Nama Lengkap', 'Ya', 'Nama lengkap siswa atau pegawai.']);
  guide.addRow(['Jenis Identitas', 'Ya', 'Isi NISN (untuk Siswa) atau NIP (untuk Pegawai).']);
  guide.addRow(['Nomor NISN/NIP', 'Ya', 'Nomor unik tanpa spasi (format teks agar angka 0 di depan tidak hilang).']);
  guide.addRow(['Role', 'Ya', 'SISWA untuk NISN; atau GURU, BK, TATA_USAHA, KEPALA_SEKOLAH, ADMIN_IT untuk NIP.']);
  guide.addRow(['Kelas', 'Opsional', 'Wajib/disarankan untuk Siswa (contoh: X TJKT 1, XI MPLB 2).']);
  guide.addRow(['Kata Sandi Awal', 'Ya', 'Minimal 8 karakter.']);
  guide.columns = [{ width: 20 }, { width: 12 }, { width: 64 }];

  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(new Uint8Array(buf as ArrayBuffer), {
    status: 200,
    headers: {
      'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'content-disposition': 'attachment; filename="template-impor-siswa-user-humanis.xlsx"',
      'cache-control': 'no-store',
    },
  });
}
