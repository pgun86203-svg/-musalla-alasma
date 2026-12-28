import 'account_status.dart';
import 'user_profile.dart';

enum AppRouteGate {
  login,
  accountStatus,
  home,
}

class AuthPolicy {
  static const Set<String> authRoutes = {'/login', '/register'};
  static const String statusRoute = '/account-status';
  static const String homeRoute = '/home';

  /// Determines the target gate based on session and profile state.
  /// Phone verification NEVER activates an account automatically;
  /// only `AccountStatus.active` grants access to the protected application.
  static AppRouteGate evaluateGate({
    required bool isAuthenticated,
    required UserProfile? profile,
  }) {
    if (!isAuthenticated || profile == null) {
      return AppRouteGate.login;
    }
    if (profile.accountStatus != AccountStatus.active) {
      return AppRouteGate.accountStatus;
    }
    return AppRouteGate.home;
  }

  /// Central GoRouter redirect resolver built strictly on `evaluateGate`.
  /// - Avoids redirect loops during initial cold-start session loading (`isLoading == true`).
  /// - Enforces auth & approval status on cold starts and deep links (e.g. `/home/activity/:id`).
  /// - Prevents active authenticated users from remaining on `/login`, `/register`, or `/account-status`.
  static String? resolveRedirect({
    required String location,
    required bool isLoading,
    required bool isAuthenticated,
    required UserProfile? profile,
  }) {
    if (isLoading) {
      return null;
    }

    final gate = evaluateGate(
      isAuthenticated: isAuthenticated,
      profile: profile,
    );

    switch (gate) {
      case AppRouteGate.login:
        return authRoutes.contains(location) ? null : '/login';
      case AppRouteGate.accountStatus:
        return location == statusRoute ? null : statusRoute;
      case AppRouteGate.home:
        if (authRoutes.contains(location) || location == statusRoute) {
          return homeRoute;
        }
        return null;
    }
  }
}
