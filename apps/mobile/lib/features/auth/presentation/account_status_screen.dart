import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/widgets/brand_logo.dart';
import '../domain/account_status.dart';
import 'auth_controller.dart';

class AccountStatusScreen extends ConsumerWidget {
  const AccountStatusScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final profileAsync = ref.watch(currentProfileProvider);

    return Scaffold(
      body: SafeArea(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: profileAsync.when(
                    loading: () => const Center(child: CircularProgressIndicator()),
                    error: (_, __) => Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Text(
                          'تعذّر تحميل حالة الحساب. تحقق من الاتصال ثم أعد المحاولة.',
                          textAlign: TextAlign.center,
                        ),
                        const SizedBox(height: 16),
                        FilledButton(
                          onPressed: () => ref.invalidate(currentProfileProvider),
                          child: const Text('إعادة المحاولة'),
                        ),
                        const SizedBox(height: 10),
                        OutlinedButton(
                          onPressed: () async {
                            await ref.read(authRepositoryProvider).signOut();
                            if (context.mounted) context.go('/login');
                          },
                          child: const Text('تسجيل الخروج'),
                        ),
                      ],
                    ),
                    data: (profile) {
                      final status = profile?.accountStatus ?? AccountStatus.pending;
                      return Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          const BrandLogo(showTitle: false),
                          const SizedBox(height: 20),
                          Text(
                            'حالة الحساب: ${status.labelAr}',
                            style: Theme.of(context).textTheme.titleLarge?.copyWith(
                                  fontWeight: FontWeight.w700,
                                ),
                            textAlign: TextAlign.center,
                          ),
                          const SizedBox(height: 12),
                          Text(
                            _statusDescription(status, profile?.rejectionReason),
                            style: Theme.of(context).textTheme.bodyMedium,
                            textAlign: TextAlign.center,
                          ),
                          const SizedBox(height: 24),
                          FilledButton(
                            onPressed: () {
                              ref.invalidate(currentProfileProvider);
                            },
                            child: const Text('تحديث الحالة'),
                          ),
                          const SizedBox(height: 10),
                          OutlinedButton(
                            onPressed: () async {
                              await ref.read(authRepositoryProvider).signOut();
                              if (context.mounted) context.go('/login');
                            },
                            child: const Text('تسجيل الخروج'),
                          ),
                        ],
                      );
                    },
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  String _statusDescription(AccountStatus status, String? reason) {
    switch (status) {
      case AccountStatus.pending:
        return 'تم استلام طلبك بنجاح. التحقق من رقم الجوال لا يفعّل الحساب تلقائياً؛ ستصلك الموافقة فور مراجعة الإدارة المختصة.';
      case AccountStatus.rejected:
        return reason != null && reason.isNotEmpty
            ? 'تعذّر قبول طلب التسجيل حالياً. السبب: $reason'
            : 'تعذّر قبول طلب التسجيل حالياً. يرجى التواصل مع إدارة مصلى الأسماء.';
      case AccountStatus.suspended:
        return 'تم إيقاف الحساب مؤقتاً من قبل الإدارة. يرجى التواصل مع المشرف المختص.';
      case AccountStatus.deactivated:
        return 'هذا الحساب معطّل حالياً ولا يمكن استخدامه للوصول إلى خدمات المنصة.';
      case AccountStatus.active:
        return 'حسابك مفعّل ويمكنك الدخول إلى التطبيق.';
    }
  }
}
