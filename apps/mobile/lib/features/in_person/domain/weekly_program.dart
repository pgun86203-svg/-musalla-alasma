class WeeklyProgramSession {
  const WeeklyProgramSession({
    required this.id,
    required this.programId,
    required this.title,
    required this.dayOfWeek,
    required this.isActive,
    required this.displayOrder,
    this.description,
    this.startTime,
    this.endTime,
    this.timeLabelAr,
    this.location,
  });

  final String id;
  final String programId;
  final String title;
  final String? description;
  final int dayOfWeek;
  final String? startTime;
  final String? endTime;
  final String? timeLabelAr;
  final String? location;
  final bool isActive;
  final int displayOrder;

  static const Map<int, String> dayNamesAr = {
    0: 'الأحد',
    1: 'الاثنين',
    2: 'الثلاثاء',
    3: 'الأربعاء',
    4: 'الخميس',
    5: 'الجمعة',
    6: 'السبت',
  };

  String get dayNameAr => dayNamesAr[dayOfWeek] ?? '';

  String get formattedTimeAr {
    if (timeLabelAr != null && timeLabelAr!.trim().isNotEmpty) {
      return timeLabelAr!.trim();
    }
    final start = startTime != null && startTime!.length >= 5
        ? startTime!.substring(0, 5)
        : '';
    final end = endTime != null && endTime!.length >= 5
        ? endTime!.substring(0, 5)
        : '';
    if (start.isNotEmpty && end.isNotEmpty) return '$start – $end';
    return start.isNotEmpty ? start : 'يُحدد لاحقاً';
  }

  factory WeeklyProgramSession.fromMap(Map<String, dynamic> map) {
    return WeeklyProgramSession(
      id: map['id'] as String,
      programId: map['program_id'] as String,
      title: (map['title'] as String?) ?? '',
      description: map['description'] as String?,
      dayOfWeek: (map['day_of_week'] as int?) ?? 0,
      startTime: map['start_time'] as String?,
      endTime: map['end_time'] as String?,
      timeLabelAr: map['time_label_ar'] as String?,
      location: map['location'] as String?,
      isActive: (map['is_active'] as bool?) ?? true,
      displayOrder: (map['display_order'] as int?) ?? 0,
    );
  }
}

class WeeklyProgramData {
  const WeeklyProgramData({
    required this.title,
    required this.timezone,
    required this.sessions,
    this.description,
  });

  final String title;
  final String? description;
  final String timezone;
  final List<WeeklyProgramSession> sessions;

  Map<int, List<WeeklyProgramSession>> get sessionsByDay {
    final grouped = <int, List<WeeklyProgramSession>>{};
    for (final s in sessions.where((s) => s.isActive)) {
      grouped.putIfAbsent(s.dayOfWeek, () => []).add(s);
    }
    for (final entry in grouped.entries) {
      entry.value.sort((a, b) => a.displayOrder.compareTo(b.displayOrder));
    }
    return Map.fromEntries(
      grouped.entries.toList()..sort((a, b) => a.key.compareTo(b.key)),
    );
  }
}
