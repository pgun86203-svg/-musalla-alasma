import 'package:supabase_flutter/supabase_flutter.dart';

import '../domain/activity.dart';
import '../domain/weekly_program.dart';

/// Fetches live In-Person activities and configurable weekly program data from Supabase.
/// All queries are constrained by PostgreSQL RLS (ordinary participants only receive
/// published, non-archived activities and active weekly sessions).
class InPersonRepository {
  InPersonRepository(this._client);

  final SupabaseClient? _client;

  static const String _activityMediaBucket = 'activity-media';

  SupabaseClient _requireClient() {
    final client = _client;
    if (client == null) {
      throw StateError(
        'لم يتم تهيئة اتصال Supabase بعد. يرجى إعداد SUPABASE_URL و SUPABASE_PUBLISHABLE_KEY.',
      );
    }
    return client;
  }

  Future<String?> _resolveImageUrl(SupabaseClient client, String? imagePath) async {
    if (imagePath == null || imagePath.isEmpty) return null;
    try {
      return await client.storage
          .from(_activityMediaBucket)
          .createSignedUrl(imagePath, 3600);
    } catch (_) {
      return null;
    }
  }

  Future<InPersonActivityBuckets> fetchPublishedActivities() async {
    final client = _requireClient();

    final dept = await client
        .from('departments')
        .select('id')
        .eq('code', 'in_person')
        .maybeSingle();

    if (dept == null) {
      return const InPersonActivityBuckets(upcomingDated: [], undatedFuture: []);
    }

    final rows = await client
        .from('activities')
        .select()
        .eq('department_id', dept['id'] as String)
        .eq('publication_status', 'published')
        .eq('is_archived', false)
        .order('starts_at', ascending: true, nullsFirst: false);

    final activities = <InPersonActivity>[];
    for (final row in rows) {
      final activity = InPersonActivity.fromMap(row);
      final signedUrl = await _resolveImageUrl(client, activity.imagePath);
      activities.add(activity.copyWith(imageUrl: signedUrl));
    }

    return InPersonActivityBuckets.fromList(activities);
  }

  Future<InPersonActivity?> fetchActivityById(String activityId) async {
    final client = _requireClient();
    final row = await client
        .from('activities')
        .select()
        .eq('id', activityId)
        .eq('publication_status', 'published')
        .eq('is_archived', false)
        .maybeSingle();

    if (row == null) return null;
    final activity = InPersonActivity.fromMap(row);
    final signedUrl = await _resolveImageUrl(client, activity.imagePath);
    return activity.copyWith(imageUrl: signedUrl);
  }

  Future<WeeklyProgramData?> fetchWeeklyProgram() async {
    final client = _requireClient();

    final dept = await client
        .from('departments')
        .select('id')
        .eq('code', 'in_person')
        .maybeSingle();

    if (dept == null) return null;

    final programRow = await client
        .from('weekly_programs')
        .select()
        .eq('department_id', dept['id'] as String)
        .eq('is_active', true)
        .order('created_at', ascending: true)
        .limit(1)
        .maybeSingle();

    if (programRow == null) return null;

    final sessionRows = await client
        .from('weekly_program_sessions')
        .select()
        .eq('program_id', programRow['id'] as String)
        .eq('is_active', true)
        .order('day_of_week', ascending: true)
        .order('display_order', ascending: true);

    final sessions = sessionRows
        .map((row) => WeeklyProgramSession.fromMap(row))
        .toList();

    return WeeklyProgramData(
      title: (programRow['title'] as String?) ?? 'البرنامج الأسبوعي',
      description: programRow['description'] as String?,
      timezone: (programRow['timezone'] as String?) ?? 'Africa/Algiers',
      sessions: sessions,
    );
  }
}
