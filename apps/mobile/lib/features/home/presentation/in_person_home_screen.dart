import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../app/theme/app_theme.dart';
import '../../in_person/domain/activity.dart';
import '../../in_person/domain/weekly_program.dart';
import '../../in_person/presentation/in_person_providers.dart';

class InPersonHomeScreen extends ConsumerWidget {
  const InPersonHomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final activitiesAsync = ref.watch(inPersonActivitiesProvider);
    final weeklyAsync = ref.watch(inPersonWeeklyProgramProvider);

    return RefreshIndicator(
      onRefresh: () async {
        ref.invalidate(inPersonActivitiesProvider);
        ref.invalidate(inPersonWeeklyProgramProvider);
      },
      child: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          // Section header
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                begin: Alignment.topRight,
                end: Alignment.bottomLeft,
                colors: [AppTheme.primaryBlue, AppTheme.deepBlue],
              ),
              borderRadius: BorderRadius.circular(20),
            ),
            child: const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'الجانب الحضوري',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 20,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                SizedBox(height: 6),
                Text(
                  'الأنشطة والإعلانات المنشورة والبرنامج الأسبوعي لمصلى الأسماء.',
                  style: TextStyle(color: Color(0xFFDCE9F9), fontSize: 13),
                ),
              ],
            ),
          ),
          const SizedBox(height: 22),

          // Activities section (real database data)
          const _SectionTitle(title: 'الأنشطة والإعلانات'),
          const SizedBox(height: 10),
          activitiesAsync.when(
            loading: () => const _LoadingCard(message: 'جارٍ تحميل الأنشطة...'),
            error: (_, __) => _ErrorCard(
              message: 'تعذّر تحميل الأنشطة من الخادم.',
              onRetry: () => ref.invalidate(inPersonActivitiesProvider),
            ),
            data: (buckets) {
              if (buckets.isEmpty) {
                return const _EmptyCard(
                  message: 'لا توجد أنشطة منشورة حالياً. ترقبوا الإعلانات القادمة.',
                );
              }
              return Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (buckets.upcomingDated.isNotEmpty) ...[
                    const _SubSectionLabel(label: 'أنشطة بمواعيد محددة'),
                    const SizedBox(height: 8),
                    ...buckets.upcomingDated.map(
                      (activity) => _ActivityCard(activity: activity),
                    ),
                  ],
                  if (buckets.undatedFuture.isNotEmpty) ...[
                    const SizedBox(height: 12),
                    const _SubSectionLabel(label: 'أنشطة مرتقبة (قريباً)'),
                    const SizedBox(height: 8),
                    ...buckets.undatedFuture.map(
                      (activity) => _ActivityCard(activity: activity),
                    ),
                  ],
                ],
              );
            },
          ),

          const SizedBox(height: 24),

          // Weekly Program section (real database data — never hardcoded)
          const _SectionTitle(title: 'البرنامج الأسبوعي'),
          const SizedBox(height: 10),
          weeklyAsync.when(
            loading: () => const _LoadingCard(message: 'جارٍ تحميل البرنامج الأسبوعي...'),
            error: (_, __) => _ErrorCard(
              message: 'تعذّر تحميل البرنامج الأسبوعي من الخادم.',
              onRetry: () => ref.invalidate(inPersonWeeklyProgramProvider),
            ),
            data: (program) {
              if (program == null || program.sessionsByDay.isEmpty) {
                return const _EmptyCard(
                  message: 'لم يتم نشر جدول البرنامج الأسبوعي بعد.',
                );
              }
              return _WeeklyProgramSection(program: program);
            },
          ),
        ],
      ),
    );
  }
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle({required this.title});
  final String title;

  @override
  Widget build(BuildContext context) {
    return Text(
      title,
      style: Theme.of(context).textTheme.titleMedium?.copyWith(
            fontWeight: FontWeight.w700,
            color: AppTheme.inkPrimary,
          ),
    );
  }
}

class _SubSectionLabel extends StatelessWidget {
  const _SubSectionLabel({required this.label});
  final String label;

  @override
  Widget build(BuildContext context) {
    return Text(
      label,
      style: Theme.of(context).textTheme.labelLarge?.copyWith(
            color: AppTheme.inkSecondary,
            fontWeight: FontWeight.w600,
          ),
    );
  }
}

class _ActivityCard extends StatelessWidget {
  const _ActivityCard({required this.activity});
  final InPersonActivity activity;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Card(
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => context.push('/home/activity/${activity.id}'),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (activity.imageUrl != null)
                Image.network(
                  activity.imageUrl!,
                  height: 140,
                  width: double.infinity,
                  fit: BoxFit.cover,
                  errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                ),
              Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            activity.title,
                            style: Theme.of(context).textTheme.titleSmall?.copyWith(
                                  fontWeight: FontWeight.w700,
                                ),
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: AppTheme.softBlue,
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: Text(
                            activity.registrationStatus.labelAr,
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                              color: AppTheme.primaryBlue,
                            ),
                          ),
                        ),
                      ],
                    ),
                    if (activity.description.isNotEmpty) ...[
                      const SizedBox(height: 6),
                      Text(
                        activity.description,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                    ],
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        const Icon(
                          Icons.schedule_outlined,
                          size: 15,
                          color: AppTheme.inkSecondary,
                        ),
                        const SizedBox(width: 6),
                        Text(
                          activity.startsAt != null
                              ? '${activity.startsAt!.toLocal()}'.substring(0, 16)
                              : 'قريباً (لم يُحدد التاريخ بعد)',
                          style: const TextStyle(
                            fontSize: 12,
                            color: AppTheme.inkSecondary,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _WeeklyProgramSection extends StatelessWidget {
  const _WeeklyProgramSection({required this.program});
  final WeeklyProgramData program;

  @override
  Widget build(BuildContext context) {
    final grouped = program.sessionsByDay;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(bottom: 10),
          child: Text(
            'التوقيت المعتمد: ${program.timezone}',
            style: const TextStyle(fontSize: 12, color: AppTheme.inkSecondary),
          ),
        ),
        ...grouped.entries.map((entry) {
          final dayName = WeeklyProgramSession.dayNamesAr[entry.key] ?? '';
          return Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      dayName,
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        color: AppTheme.primaryBlue,
                      ),
                    ),
                    const Divider(height: 16),
                    ...entry.value.map(
                      (session) => Padding(
                        padding: const EdgeInsets.symmetric(vertical: 6),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Icon(
                              Icons.circle,
                              size: 8,
                              color: AppTheme.primaryBlue,
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    session.title,
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w600,
                                      fontSize: 14,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    session.formattedTimeAr,
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: AppTheme.inkSecondary,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        }),
      ],
    );
  }
}

class _LoadingCard extends StatelessWidget {
  const _LoadingCard({required this.message});
  final String message;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Row(
          children: [
            const SizedBox(
              width: 20,
              height: 20,
              child: CircularProgressIndicator(strokeWidth: 2),
            ),
            const SizedBox(width: 12),
            Text(message),
          ],
        ),
      ),
    );
  }
}

class _EmptyCard extends StatelessWidget {
  const _EmptyCard({required this.message});
  final String message;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Text(
          message,
          style: const TextStyle(color: AppTheme.inkSecondary),
          textAlign: TextAlign.center,
        ),
      ),
    );
  }
}

class _ErrorCard extends StatelessWidget {
  const _ErrorCard({required this.message, required this.onRetry});
  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          children: [
            const Icon(Icons.error_outline, color: Color(0xFF9F1239)),
            const SizedBox(width: 10),
            Expanded(child: Text(message)),
            TextButton(onPressed: onRetry, child: const Text('إعادة المحاولة')),
          ],
        ),
      ),
    );
  }
}
