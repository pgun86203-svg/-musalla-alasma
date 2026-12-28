import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/supabase/supabase_provider.dart';
import '../data/in_person_repository.dart';
import '../domain/activity.dart';
import '../domain/weekly_program.dart';

final inPersonRepositoryProvider = Provider<InPersonRepository>((ref) {
  final client = ref.watch(supabaseClientProvider);
  return InPersonRepository(client);
});

final inPersonActivitiesProvider =
    FutureProvider<InPersonActivityBuckets>((ref) async {
  return ref.watch(inPersonRepositoryProvider).fetchPublishedActivities();
});

final inPersonActivityDetailProvider =
    FutureProvider.family<InPersonActivity?, String>((ref, activityId) async {
  return ref.watch(inPersonRepositoryProvider).fetchActivityById(activityId);
});

final inPersonWeeklyProgramProvider =
    FutureProvider<WeeklyProgramData?>((ref) async {
  return ref.watch(inPersonRepositoryProvider).fetchWeeklyProgram();
});
