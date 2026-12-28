import 'package:flutter_test/flutter_test.dart';
import 'package:musalla_alasma_mobile/features/auth/domain/account_status.dart';
import 'package:musalla_alasma_mobile/features/auth/domain/auth_policy.dart';
import 'package:musalla_alasma_mobile/features/auth/domain/user_profile.dart';
import 'package:musalla_alasma_mobile/features/auth/domain/user_role.dart';

void main() {
  UserProfile makeProfile(AccountStatus status, {bool verified = true}) {
    return UserProfile(
      id: 'u1',
      fullName: 'أحمد محمد',
      phone: '+966501234567',
      role: UserRole.participant,
      accountStatus: status,
      phoneVerifiedAt: verified ? DateTime.utc(2026, 12, 28) : null,
    );
  }

  group('AuthPolicy.evaluateGate', () {
    test('routes unauthenticated user to login', () {
      expect(
        AuthPolicy.evaluateGate(isAuthenticated: false, profile: null),
        AppRouteGate.login,
      );
    });

    test('keeps phone-verified pending account blocked at accountStatus gate', () {
      final pendingVerified = makeProfile(AccountStatus.pending);
      expect(pendingVerified.isPhoneVerified, isTrue);
      expect(pendingVerified.canAccessProtectedApp, isFalse);
      expect(
        AuthPolicy.evaluateGate(isAuthenticated: true, profile: pendingVerified),
        AppRouteGate.accountStatus,
      );
    });

    test('blocks rejected, suspended, and deactivated accounts', () {
      for (final status in [
        AccountStatus.rejected,
        AccountStatus.suspended,
        AccountStatus.deactivated,
      ]) {
        expect(
          AuthPolicy.evaluateGate(
            isAuthenticated: true,
            profile: makeProfile(status),
          ),
          AppRouteGate.accountStatus,
        );
      }
    });

    test('allows active approved account to enter home shell', () {
      expect(
        AuthPolicy.evaluateGate(
          isAuthenticated: true,
          profile: makeProfile(AccountStatus.active),
        ),
        AppRouteGate.home,
      );
    });
  });

  group('AuthPolicy.resolveRedirect (GoRouter guard)', () {
    test('avoids redirect loops while initial session/profile is loading', () {
      expect(
        AuthPolicy.resolveRedirect(
          location: '/login',
          isLoading: true,
          isAuthenticated: true,
          profile: null,
        ),
        isNull,
      );
    });

    test('redirects unauthenticated deep links to /login and preserves /register', () {
      expect(
        AuthPolicy.resolveRedirect(
          location: '/home/activity/act-1',
          isLoading: false,
          isAuthenticated: false,
          profile: null,
        ),
        '/login',
      );
      expect(
        AuthPolicy.resolveRedirect(
          location: '/register',
          isLoading: false,
          isAuthenticated: false,
          profile: null,
        ),
        isNull,
      );
    });

    test('redirects pending, rejected, suspended, deactivated users away from protected routes', () {
      for (final status in [
        AccountStatus.pending,
        AccountStatus.rejected,
        AccountStatus.suspended,
        AccountStatus.deactivated,
      ]) {
        expect(
          AuthPolicy.resolveRedirect(
            location: '/home/activity/act-1',
            isLoading: false,
            isAuthenticated: true,
            profile: makeProfile(status),
          ),
          '/account-status',
        );
        expect(
          AuthPolicy.resolveRedirect(
            location: '/account-status',
            isLoading: false,
            isAuthenticated: true,
            profile: makeProfile(status),
          ),
          isNull,
        );
      }
    });

    test('redirects active users from /login or /register to /home and preserves deep links', () {
      final active = makeProfile(AccountStatus.active);
      expect(
        AuthPolicy.resolveRedirect(
          location: '/login',
          isLoading: false,
          isAuthenticated: true,
          profile: active,
        ),
        '/home',
      );
      expect(
        AuthPolicy.resolveRedirect(
          location: '/register',
          isLoading: false,
          isAuthenticated: true,
          profile: active,
        ),
        '/home',
      );
      expect(
        AuthPolicy.resolveRedirect(
          location: '/home/activity/act-1',
          isLoading: false,
          isAuthenticated: true,
          profile: active,
        ),
        isNull,
      );
    });
  });
}
