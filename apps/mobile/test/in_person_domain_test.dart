import 'package:flutter_test/flutter_test.dart';
import 'package:musalla_alasma_mobile/features/in_person/domain/activity.dart';
import 'package:musalla_alasma_mobile/features/in_person/domain/weekly_program.dart';

void main() {
  group('InPersonActivityBuckets', () {
    test('excludes draft and archived activities and splits dated vs undated', () {
      final activities = [
        const InPersonActivity(
          id: 'draft-1',
          departmentId: 'd1',
          title: 'مسودة مخفية',
          description: '',
          publicationStatus: ActivityPublicationStatus.draft,
          registrationStatus: ActivityRegistrationStatus.open,
          isArchived: false,
        ),
        const InPersonActivity(
          id: 'arch-1',
          departmentId: 'd1',
          title: 'نشاط مؤرشف',
          description: '',
          publicationStatus: ActivityPublicationStatus.archived,
          registrationStatus: ActivityRegistrationStatus.closed,
          isArchived: true,
        ),
        InPersonActivity(
          id: 'pub-dated',
          departmentId: 'd1',
          title: 'نشاط بتاريخ مؤكد',
          description: 'وصف',
          publicationStatus: ActivityPublicationStatus.published,
          registrationStatus: ActivityRegistrationStatus.closed,
          isArchived: false,
          startsAt: DateTime.utc(2027, 1, 20, 18, 0),
        ),
        const InPersonActivity(
          id: 'pub-undated',
          departmentId: 'd1',
          title: 'نشاط مرتقب دون تاريخ',
          description: 'قريباً',
          publicationStatus: ActivityPublicationStatus.published,
          registrationStatus: ActivityRegistrationStatus.open,
          isArchived: false,
        ),
      ];

      final buckets = InPersonActivityBuckets.fromList(activities);
      expect(buckets.isEmpty, isFalse);
      expect(buckets.upcomingDated.map((a) => a.id).toList(), ['pub-dated']);
      expect(buckets.undatedFuture.map((a) => a.id).toList(), ['pub-undated']);
    });

    test('reports empty state when only draft/archived activities exist', () {
      final buckets = InPersonActivityBuckets.fromList(const [
        InPersonActivity(
          id: 'd1',
          departmentId: 'dept',
          title: 'مسودة',
          description: '',
          publicationStatus: ActivityPublicationStatus.draft,
          registrationStatus: ActivityRegistrationStatus.notApplicable,
          isArchived: false,
        ),
      ]);
      expect(buckets.isEmpty, isTrue);
    });
  });

  group('WeeklyProgramData', () {
    test('groups active sessions by day and orders by displayOrder', () {
      const program = WeeklyProgramData(
        title: 'البرنامج الأسبوعي',
        timezone: 'Africa/Algiers',
        sessions: [
          WeeklyProgramSession(
            id: 's-inactive',
            programId: 'p1',
            title: 'جلسة معطلة',
            dayOfWeek: 0,
            isActive: false,
            displayOrder: 1,
            timeLabelAr: '20:15',
          ),
          WeeklyProgramSession(
            id: 's-2',
            programId: 'p1',
            title: 'حلقات التحفيظ',
            dayOfWeek: 2,
            isActive: true,
            displayOrder: 2,
            startTime: '20:00:00',
          ),
          WeeklyProgramSession(
            id: 's-1',
            programId: 'p1',
            title: 'حلقة تحفيظ الفجر',
            dayOfWeek: 2,
            isActive: true,
            displayOrder: 1,
            timeLabelAr: 'بعد الفجر',
          ),
        ],
      );

      final byDay = program.sessionsByDay;
      expect(byDay.keys.toList(), [2]);
      expect(byDay[2]!.map((s) => s.id).toList(), ['s-1', 's-2']);
      expect(byDay[2]!.first.formattedTimeAr, 'بعد الفجر');
      expect(byDay[2]!.last.formattedTimeAr, '20:00');
    });
  });
}
