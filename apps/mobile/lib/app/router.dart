import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../features/auth/domain/auth_policy.dart';
import '../features/auth/presentation/account_status_screen.dart';
import '../features/auth/presentation/auth_controller.dart';
import '../features/auth/presentation/login_screen.dart';
import '../features/auth/presentation/register_screen.dart';
import '../features/home/presentation/main_shell_screen.dart';
import '../features/in_person/presentation/activity_detail_screen.dart';

class _RouterRefreshNotifier extends ChangeNotifier {
  _RouterRefreshNotifier(this._ref) {
    final repo = _ref.read(authRepositoryProvider);
    _authSub = repo.authStateChanges.listen((_) {
      _ref.invalidate(currentProfileProvider);
      notifyListeners();
    });

    _ref.listen(currentProfileProvider, (_, __) {
      notifyListeners();
    });
  }

  final Ref _ref;
  StreamSubscription<dynamic>? _authSub;

  @override
  void dispose() {
    _authSub?.cancel();
    super.dispose();
  }
}

final appRouterProvider = Provider<GoRouter>((ref) {
  final refreshNotifier = _RouterRefreshNotifier(ref);
  ref.onDispose(refreshNotifier.dispose);

  return GoRouter(
    initialLocation: '/login',
    refreshListenable: refreshNotifier,
    redirect: (context, state) {
      final repo = ref.read(authRepositoryProvider);
      final isAuthenticated = repo.currentAuthUser != null;
      final profileAsync = ref.read(currentProfileProvider);

      return AuthPolicy.resolveRedirect(
        location: state.matchedLocation,
        isLoading: isAuthenticated && profileAsync.isLoading,
        isAuthenticated: isAuthenticated,
        profile: profileAsync.valueOrNull,
      );
    },
    routes: [
      GoRoute(
        path: '/login',
        builder: (context, state) => const LoginScreen(),
      ),
      GoRoute(
        path: '/register',
        builder: (context, state) => const RegisterScreen(),
      ),
      GoRoute(
        path: '/account-status',
        builder: (context, state) => const AccountStatusScreen(),
      ),
      GoRoute(
        path: '/home',
        builder: (context, state) => const MainShellScreen(),
        routes: [
          GoRoute(
            path: 'activity/:id',
            builder: (context, state) => ActivityDetailScreen(
              activityId: state.pathParameters['id']!,
            ),
          ),
        ],
      ),
    ],
  );
});
