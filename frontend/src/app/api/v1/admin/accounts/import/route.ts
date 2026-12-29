import ExcelJS from 'exceljs';
import { NextResponse } from 'next/server';
import { ROLE_KEYS, type PublicAccount, type RoleKey } from '@humanis/backend';
import { getServices } from '@/lib/server/services';
import { getCurrentUser, getSessionToken } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

type ImportUserRow = {
  rowNum: number;
  displayName: string;
  identifierKind: 'NIP' | 'NISN';
  identifier: string;
  role: RoleKey;
  className: string | null;
  password: string;
};

type RowError = { row: number; message: string };

function cellToString(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object' && 'text' in val && typeof (val as { text: unknown }).text === 'string') {
    return (val as { text: string }).text.trim();
  }
  if (typeof val === 'object' && 'result' in val) {
    return String((val as { result: unknown }).result ?? '').trim();
  }
  return String(val).trim();
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function isHeaderRow(cols: string[]): boolean {
  const first = (cols[0] ?? '').toLowerCase();
  const third = (cols[2] ?? '').toLowerCase();
  return first.includes('nama') || third.includes('nisn') || third.includes('nip');
}

function validateRows(rawRows: Array<{ rowNum: number; cols: string[] }>): {
  valid: ImportUserRow[];
  errors: RowError[];
} {
  const valid: ImportUserRow[] = [];
  const errors: RowError[] = [];
  const seen = new Set<string>();
  const validRoles = new Set<string>(ROLE_KEYS);

  for (const { rowNum, cols } of rawRows) {
    if (cols.every((c) => !c)) continue;
    if (rowNum === 1 && isHeaderRow(cols)) continue;

    const displayName = (cols[0] ?? '').trim();
    const rawKind = (cols[1] ?? '').trim().toUpperCase();
    const identifier = (cols[2] ?? '').trim();
    const rawRole = (cols[3] ?? '').trim().toUpperCase();
    const className = (cols[4] ?? '').trim() || null;
    const password = (cols[5] ?? '').trim();

    if (displayName.length < 2) {
      errors.push({ row: rowNum, message: 'Nama lengkap minimal 2 karakter.' });
      continue;
    }
    const identifierKind: 'NIP' | 'NISN' | null =
      rawKind === 'NISN' || rawKind === 'SISWA'
        ? 'NISN'
        : rawKind === 'NIP' || rawKind === 'PEGAWAI'
          ? 'NIP'
          : null;
    if (!identifierKind) {
      errors.push({ row: rowNum, message: 'Jenis identitas harus NISN atau NIP.' });
      continue;
    }
    if (identifier.length < 4) {
      errors.push({ row: rowNum, message: 'Nomor NISN/NIP minimal 4 karakter.' });
      continue;
    }
    const role: RoleKey =
      identifierKind === 'NISN'
        ? 'SISWA'
        : validRoles.has(rawRole) && rawRole !== 'SISWA'
          ? (rawRole as RoleKey)
          : 'GURU';
    if (identifierKind === 'NIP' && rawRole && !validRoles.has(rawRole)) {
      errors.push({ row: rowNum, message: `Role tidak dikenal: ${rawRole}.` });
      continue;
    }
    if (password.length < 8) {
      errors.push({ row: rowNum, message: 'Kata sandi awal minimal 8 karakter.' });
      continue;
    }
    if (seen.has(identifier)) {
      errors.push({ row: rowNum, message: `Nomor NISN/NIP duplikat dalam file: ${identifier}.` });
      continue;
    }
    seen.add(identifier);
    valid.push({ rowNum, displayName, identifierKind, identifier, role, className, password });
  }

  return { valid, errors };
}

/**
 * POST /api/v1/admin/accounts/import
 * Impor massal akun Siswa / Pegawai dari file Excel (.xlsx) atau CSV.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: { message: 'Sesi tidak ditemukan.' } }, { status: 401 });
  }
  if (!user.roles.includes('ADMIN_IT') && !user.roles.includes('KEPALA_SEKOLAH')) {
    return NextResponse.json(
      { error: { message: 'Hanya Admin IT atau Kepala Sekolah yang dapat mengimpor akun.' } },
      { status: 403 },
    );
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json(
      { error: { message: 'Kirim file menggunakan multipart/form-data.' } },
      { status: 400 },
    );
  }

  const file = formData.get('file');
  const mode = formData.get('mode') === 'commit' ? 'commit' : 'preview';
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json(
      { error: { message: 'Pilih file Excel (.xlsx) atau CSV terlebih dahulu.' } },
      { status: 400 },
    );
  }

  const lower = file.name.toLowerCase();
  const rawRows: Array<{ rowNum: number; cols: string[] }> = [];

  if (lower.endsWith('.xlsx')) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await file.arrayBuffer());
    const ws = wb.getWorksheet('Data_Siswa_User') ?? wb.worksheets[0];
    if (!ws) {
      return NextResponse.json({ error: { message: 'Workbook Excel tidak memiliki sheet.' } }, { status: 400 });
    }
    ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      rawRows.push({
        rowNum: rowNumber,
        cols: [
          cellToString(row.getCell(1).value),
          cellToString(row.getCell(2).value),
          cellToString(row.getCell(3).value),
          cellToString(row.getCell(4).value),
          cellToString(row.getCell(5).value),
          cellToString(row.getCell(6).value),
        ],
      });
    });
  } else if (lower.endsWith('.csv') || lower.endsWith('.txt')) {
    const text = (await file.text()).replace(/^\uFEFF/, '');
    const lines = text.split(/\r?\n/);
    const first = lines.find((l) => l.trim().length > 0) ?? '';
    const delimiter = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : ',';
    lines.forEach((line, idx) => {
      if (!line.trim()) return;
      rawRows.push({ rowNum: idx + 1, cols: parseCsvLine(line, delimiter) });
    });
  } else {
    return NextResponse.json({ error: { message: 'Format file harus .xlsx atau .csv.' } }, { status: 400 });
  }

  const { valid, errors } = validateRows(rawRows);
  if (valid.length > 1000) {
    return NextResponse.json(
      { error: { message: 'Maksimal 1.000 akun per sekali impor.' } },
      { status: 400 },
    );
  }

  if (mode === 'preview') {
    return NextResponse.json({
      data: {
        mode: 'preview',
        fileName: file.name,
        totalValid: valid.length,
        totalErrors: errors.length,
        preview: valid.slice(0, 30).map(({ password: _pw, ...rest }) => {
          void _pw;
          return rest;
        }),
        errors: errors.slice(0, 50),
      },
    });
  }

  if (valid.length === 0) {
    return NextResponse.json(
      { error: { message: 'Tidak ada baris valid untuk disimpan.' } },
      { status: 400 },
    );
  }

  const token = await getSessionToken();
  const services = getServices();
  const createdAccounts: PublicAccount[] = [];
  const skipped: RowError[] = [];

  for (const item of valid) {
    try {
      const created = await services.manageRbac.createAccount({
        sessionToken: token,
        displayName: item.displayName,
        identifierKind: item.identifierKind,
        identifier: item.identifier,
        roles: [item.role],
        className: item.className,
        password: item.password,
      });
      createdAccounts.push(created);
    } catch (err) {
      skipped.push({
        row: item.rowNum,
        message: `${item.identifier}: ${err instanceof Error ? err.message : 'Gagal membuat akun.'}`,
      });
    }
  }

  return NextResponse.json(
    {
      data: {
        mode: 'commit',
        createdCount: createdAccounts.length,
        skippedCount: skipped.length,
        accounts: createdAccounts,
        errors: [...errors, ...skipped].slice(0, 50),
      },
    },
    { status: 201 },
  );
}
