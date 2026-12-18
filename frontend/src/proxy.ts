import { NextResponse, type NextRequest } from "next/server";

const BLOCKED_UA_RE =
  /\b(sqlmap|nikto|gobuster|dirbuster|nuclei|wfuzz|ffuf|nmap|masscan|scrapy|httrack|wget|python-requests|python-urllib|aiohttp|httpx|phantomjs|headlesschrome|puppeteer|playwright|selenium|bytespider|gptbot|ccbot|ahrefsbot|semrushbot|mj12bot|petalbot|libwww-perl)\b|^curl\//i;

const SQLI_PROBE_RE =
  /(?:\bunion\s+(?:all\s+)?select\b|\bselect\s+.+?\s+from\s+information_schema\b|(?:['"]|%27|%22)\s*(?:or|and)\s+(?:['"]?\d+['"]?\s*=\s*['"]?\d+['"]?|true)\b|;\s*(?:drop|truncate|alter|delete|insert|update)\s+(?:table|from|into)\b|\b(?:pg_sleep|sleep|benchmark|waitfor\s+delay)\s*\(|\bxp_cmdshell\b)/i;

const INTERNAL_OR_AUTH_PREFIXES = [
  "/api/oidc/",
  "/.well-known/",
  "/api/auth/",
  "/api/v1/auth/",
  "/api/v1/health",
  "/api/health",
  "/api/v1/integrations/",
  "/api/integration/",
  "/api/v1/integrasi/",
];

function safeDecodeQuery(raw: string): string {
  const plusAsSpace = raw.replace(/\+/g, " ");
  try {
    return decodeURIComponent(plusAsSpace);
  } catch {
    return plusAsSpace;
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon\.png|icon\.jpg|.*\.(?:webp|png|jpg|jpeg|svg|css|js|woff2|ico|txt)$).*)"],
};

export function proxy(request: NextRequest) {
  const { pathname, search, searchParams } = request.nextUrl;

  // Izinkan komunikasi internal RS256 service+jwt & alur autentikasi OIDC resmi.
  const hasBearer = Boolean(request.headers.get("authorization")?.startsWith("Bearer "));
  const isInternalPath = INTERNAL_OR_AUTH_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  // 1. Blokir bot scraper & scanner otomatis berbasis User-Agent.
  if (!hasBearer && !isInternalPath) {
    const ua = request.headers.get("user-agent") ?? "";
    if (ua && BLOCKED_UA_RE.test(ua)) {
      return NextResponse.json(
        { error: "Akses otomatis/scraping tidak diizinkan." },
        { status: 403, headers: { "cache-control": "no-store" } },
      );
    }
  }

  // 2. Filter pola SQL Injection eksplisit pada query string, parameter URLSearchParams, dan segmen path.
  const decodedPath = safeDecodeQuery(pathname);
  let hasSqliProbe = SQLI_PROBE_RE.test(decodedPath);

  if (!hasSqliProbe && search) {
    const decodedSearch = safeDecodeQuery(search);
    if (SQLI_PROBE_RE.test(decodedSearch) || SQLI_PROBE_RE.test(search)) {
      hasSqliProbe = true;
    }
  }

  if (!hasSqliProbe) {
    for (const val of searchParams.values()) {
      if (SQLI_PROBE_RE.test(val) || SQLI_PROBE_RE.test(safeDecodeQuery(val))) {
        hasSqliProbe = true;
        break;
      }
    }
  }

  if (hasSqliProbe) {
    return NextResponse.json(
      { error: "Permintaan ditolak oleh filter keamanan." },
      { status: 400, headers: { "cache-control": "no-store" } },
    );
  }

  // 3. Terapkan header anti-indexing & keamanan berlapis.
  const response = NextResponse.next();
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), geolocation=(), microphone=(), payment=(), usb=()");
  return response;
}
