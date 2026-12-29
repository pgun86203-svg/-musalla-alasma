import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/theme/app_theme.dart';
import '../domain/activity.dart';
import 'in_person_providers.dart';

class ActivityDetailScreen extends ConsumerWidget {
  const ActivityDetailScreen({super.key, required this.activityId});

  final String activityId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final activityAsync = ref.watch(inPersonActivityDetailProvider(activityId));

    return Scaffold(
      appBar: AppBar(title: const Text('تفاصيل النشاط')),
      body: activityAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (_, __) => Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.error_outline, size: 40, color: Color(0xFF9F1239)),
                const SizedBox(height: 12),
                const Text('تعذّر تحميل تفاصيل النشاط حالياً.'),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: () =>
                      ref.invalidate(inPersonActivityDetailProvider(activityId)),
                  child: const Text('إعادة المحاولة'),
                ),
              ],
            ),
          ),
        ),
        data: (activity) {
          if (activity == null) {
            return const Center(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: Text('النشاط غير متاح أو لم يعد منشوراً.'),
              ),
            );
          }

          return ListView(
            padding: const EdgeInsets.all(20),
            children: [
              if (activity.imageUrl != null) ...[
                ClipRRect(
                  borderRadius: BorderRadius.circular(18),
                  child: Image.network(
                    activity.imageUrl!,
                    height: 200,
                    width: double.infinity,
                    fit: BoxFit.cover,
                    errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                  ),
                ),
                const SizedBox(height: 16),
              ],
              Text(
                activity.title,
                style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                      fontWeight: FontWeight.w700,
                      color: AppTheme.inkPrimary,
                    ),
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  Chip(
                    label: Text(activity.registrationStatus.labelAr),
                    backgroundColor: AppTheme.softBlue,
                  ),
                  if (activity.registrationCapacity != null)
                    Chip(label: Text('السعة: ${activity.registrationCapacity}')),
                ],
              ),
              const SizedBox(height: 16),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _DetailRow(
                        icon: Icons.schedule_outlined,
                        label: 'الموعد',
                        value: activity.startsAt != null
                            ? '${activity.startsAt!.toLocal()}'.substring(0, 16)
                            : 'قريباً — لم يُحدد التاريخ بعد',
                      ),
                      if (activity.location != null &&
                          activity.location!.isNotEmpty) ...[
                        const Divider(height: 20),
                        _DetailRow(
                          icon: Icons.place_outlined,
                          label: 'المكان',
                          value: activity.location!,
                        ),
                      ],
                    ],
                  ),
                ),
              ),
              if (activity.description.isNotEmpty) ...[
                const SizedBox(height: 16),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'عن النشاط',
                          style: Theme.of(context).textTheme.titleSmall?.copyWith(
                                fontWeight: FontWeight.w700,
                              ),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          activity.description,
                          style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                height: 1.6,
                              ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
              if (activity.registrationStatus == ActivityRegistrationStatus.open) ...[
                const SizedBox(height: 16),
                const Card(
                  child: Padding(
                    padding: EdgeInsets.all(16),
                    child: Text(
                      'التسجيل في هذا النشاط مفتوح. ستُفعّل خدمة تقديم طلبات التسجيل المباشر في المرحلة القادمة.',
                      style: TextStyle(fontSize: 13, color: AppTheme.inkSecondary),
                    ),
                  ),
                ),
              ],
            ],
          );
        },
      ),
    );
  }
}

class _DetailRow extends StatelessWidget {
  const _DetailRow({
    required this.icon,
    required this.label,
    required this.value,
  });

  final IconData icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(icon, size: 20, color: AppTheme.primaryBlue),
        const SizedBox(width: 10),
        Text('$label: ', style: const TextStyle(fontWeight: FontWeight.w600)),
        Expanded(child: Text(value)),
      ],
    );
  }
}
