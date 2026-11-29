import type {
  AuthenticatedUser,
  SessionProvider,
} from '../../application/authorization/ports/session-port';
import type { IdentityRepository } from '../../application/identity/ports/identity-repository-port';

/**
 * Memastikan sesi aktif selalu mencerminkan status aktif dan role terkini
 * pada repositori identitas. Akun yang dinonaktifkan atau dicabut rolenya
 * langsung berlaku tanpa menunggu cookie kedaluwarsa.
 */
export class LiveIdentitySessionProvider implements SessionProvider {
  constructor(
    private readonly baseProvider: SessionProvider,
    private readonly identityRepository: IdentityRepository,
  ) {}

  async resolve(sessionToken: string | undefined): Promise<AuthenticatedUser | null> {
    const resolved = await this.baseProvider.resolve(sessionToken);
    if (!resolved) return null;

    const live = await this.identityRepository.findById(resolved.id);
    if (!live) {
      // Tetap izinkan identitas dev-harness yang tidak terdaftar di repositori akun
      if (resolved.ssoProvider === 'DEV_HARNESS') {
        return resolved;
      }
      return null;
    }

    if (!live.isActive) {
      return null;
    }

    return {
      ...resolved,
      displayName: live.displayName,
      roles: live.roles,
      studentId: live.studentId,
    };
  }
}
