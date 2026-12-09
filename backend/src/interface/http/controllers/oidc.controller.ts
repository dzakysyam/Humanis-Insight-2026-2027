import { SESSION_COOKIE_NAME } from '../../../application/authorization/ports/session-port';
import { OidcProviderError } from '../../../infrastructure/oidc/oidc-provider-service';
import { readSessionCookie } from '../guards/require-session';
import { buildClearedSessionCookie } from '../responses/session-cookie';
import type { AppServices } from '../composition-root';

function oidcErrorResponse(error: unknown): Response {
  if (error instanceof OidcProviderError) {
    return new Response(
      JSON.stringify({ error: error.oidcError, error_description: error.description }),
      {
        status: error.status,
        headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
      },
    );
  }
  return new Response(
    JSON.stringify({ error: 'server_error', error_description: 'Kesalahan server OIDC.' }),
    {
      status: 500,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    },
  );
}

export function createOidcController(services: AppServices) {
  const secure = services.env.nodeEnv === 'production';

  return {
    discovery(): Response {
      return new Response(JSON.stringify(services.oidcProvider.getDiscoveryDocument()), {
        status: 200,
        headers: {
          'content-type': 'application/json',
          'cache-control': 'public, max-age=300',
        },
      });
    },

    jwks(): Response {
      return new Response(JSON.stringify(services.oidcProvider.getJwks()), {
        status: 200,
        headers: {
          'content-type': 'application/json',
          'cache-control': 'public, max-age=300',
        },
      });
    },

    async authorize(request: Request): Promise<Response> {
      try {
        const url = new URL(request.url);
        const sessionToken = readSessionCookie(request);
        const authorizePath = `${url.pathname}${url.search}`;
        // Sandi sementara wajib diganti dulu sebelum masuk ke modul mana pun.
        const sesi = await services.sessionProvider.resolve(sessionToken);
        if (sesi && (await services.managePassword.mustChangeFor(sesi.id))) {
          const tujuan = new URL(`/ganti-sandi?wajib=1&returnTo=${encodeURIComponent(authorizePath)}`, services.env.appBaseUrl).toString();
          return new Response(null, { status: 302, headers: { location: tujuan, 'cache-control': 'no-store' } });
        }
        const result = await services.oidcProvider.authorize(
          url.searchParams,
          sessionToken,
          authorizePath,
        );
        const target =
          result.kind === 'login'
            ? new URL(result.loginUrl, services.env.appBaseUrl).toString()
            : result.redirectUrl;

        return new Response(null, {
          status: 302,
          headers: {
            location: target,
            'cache-control': 'no-store',
          },
        });
      } catch (error) {
        return oidcErrorResponse(error);
      }
    },

    async token(request: Request): Promise<Response> {
      try {
        const contentType = request.headers.get('content-type') ?? '';
        let params: URLSearchParams;
        if (contentType.includes('application/x-www-form-urlencoded')) {
          params = new URLSearchParams(await request.text());
        } else if (contentType.includes('application/json')) {
          const json = (await request.json()) as Record<string, string>;
          params = new URLSearchParams(json);
        } else {
          params = new URLSearchParams(await request.text());
        }

        let basicClientId: string | undefined;
        const auth = request.headers.get('authorization');
        if (auth?.startsWith('Basic ')) {
          const decoded = Buffer.from(auth.slice(6), 'base64').toString('utf8');
          const [cid] = decoded.split(':');
          if (cid) basicClientId = decodeURIComponent(cid);
        }

        const tokens = await services.oidcProvider.exchangeCode(params, basicClientId);
        return new Response(JSON.stringify(tokens), {
          status: 200,
          headers: {
            'content-type': 'application/json',
            'cache-control': 'no-store',
            pragma: 'no-cache',
          },
        });
      } catch (error) {
        return oidcErrorResponse(error);
      }
    },

    async userinfo(request: Request): Promise<Response> {
      try {
        const auth = request.headers.get('authorization');
        const bearer = auth?.startsWith('Bearer ') ? auth.slice(7).trim() : null;
        const claims = await services.oidcProvider.userinfo(bearer);
        return new Response(JSON.stringify(claims), {
          status: 200,
          headers: {
            'content-type': 'application/json',
            'cache-control': 'no-store',
          },
        });
      } catch (error) {
        return oidcErrorResponse(error);
      }
    },

    async logout(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const sessionToken = readSessionCookie(request);
      services.revokeSessionToken(sessionToken);

      const postLogout = url.searchParams.get('post_logout_redirect_uri');
      const destination = await services.oidcProvider.resolvePostLogoutRedirect(postLogout);
      const location = destination.startsWith('http')
        ? destination
        : new URL(destination, services.env.appBaseUrl).toString();

      return new Response(null, {
        status: 302,
        headers: {
          location,
          'set-cookie': buildClearedSessionCookie(SESSION_COOKIE_NAME, secure),
          'cache-control': 'no-store',
        },
      });
    },
  };
}
