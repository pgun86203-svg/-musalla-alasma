enum ActivityPublicationStatus {
  draft,
  published,
  archived;

  static ActivityPublicationStatus fromDb(String value) {
    return ActivityPublicationStatus.values.firstWhere(
      (s) => s.name == value,
      orElse: () => ActivityPublicationStatus.draft,
    );
  }
}

enum ActivityRegistrationStatus {
  open,
  closed,
  notApplicable;

  static ActivityRegistrationStatus fromDb(String value) {
    switch (value) {
      case 'open':
        return ActivityRegistrationStatus.open;
      case 'closed':
        return ActivityRegistrationStatus.closed;
      case 'not_applicable':
      default:
        return ActivityRegistrationStatus.notApplicable;
    }
  }

  String get labelAr {
    switch (this) {
      case ActivityRegistrationStatus.open:
        return 'التسجيل مفتوح';
      case ActivityRegistrationStatus.closed:
        return 'التسجيل مغلق';
      case ActivityRegistrationStatus.notApplicable:
        return 'بدون تسجيل';
    }
  }
}

class InPersonActivity {
  const InPersonActivity({
    required this.id,
    required this.departmentId,
    required this.title,
    required this.description,
    required this.publicationStatus,
    required this.registrationStatus,
    required this.isArchived,
    this.imagePath,
    this.imageUrl,
    this.startsAt,
    this.endsAt,
    this.location,
    this.registrationCapacity,
  });

  final String id;
  final String departmentId;
  final String title;
  final String description;
  final ActivityPublicationStatus publicationStatus;
  final ActivityRegistrationStatus registrationStatus;
  final bool isArchived;
  final String? imagePath;
  final String? imageUrl;
  final DateTime? startsAt;
  final DateTime? endsAt;
  final String? location;
  final int? registrationCapacity;

  bool get isVisibleToParticipant =>
      publicationStatus == ActivityPublicationStatus.published && !isArchived;

  bool get hasConfirmedDate => startsAt != null;

  InPersonActivity copyWith({String? imageUrl}) {
    return InPersonActivity(
      id: id,
      departmentId: departmentId,
      title: title,
      description: description,
      publicationStatus: publicationStatus,
      registrationStatus: registrationStatus,
      isArchived: isArchived,
      imagePath: imagePath,
      imageUrl: imageUrl ?? this.imageUrl,
      startsAt: startsAt,
      endsAt: endsAt,
      location: location,
      registrationCapacity: registrationCapacity,
    );
  }

  factory InPersonActivity.fromMap(Map<String, dynamic> map) {
    return InPersonActivity(
      id: map['id'] as String,
      departmentId: map['department_id'] as String,
      title: (map['title'] as String?) ?? '',
      description: (map['description'] as String?) ?? '',
      imagePath: map['image_path'] as String?,
      startsAt: map['starts_at'] != null
          ? DateTime.tryParse(map['starts_at'] as String)
          : null,
      endsAt: map['ends_at'] != null
          ? DateTime.tryParse(map['ends_at'] as String)
          : null,
      location: map['location'] as String?,
      publicationStatus: ActivityPublicationStatus.fromDb(
        (map['publication_status'] as String?) ?? 'draft',
      ),
      registrationStatus: ActivityRegistrationStatus.fromDb(
        (map['registration_status'] as String?) ?? 'not_applicable',
      ),
      registrationCapacity: map['registration_capacity'] as int?,
      isArchived: (map['is_archived'] as bool?) ?? false,
    );
  }
}

class InPersonActivityBuckets {
  const InPersonActivityBuckets({
    required this.upcomingDated,
    required this.undatedFuture,
  });

  final List<InPersonActivity> upcomingDated;
  final List<InPersonActivity> undatedFuture;

  bool get isEmpty => upcomingDated.isEmpty && undatedFuture.isEmpty;

  /// Filters out draft and archived activities and separates dated vs undated activities.
  static InPersonActivityBuckets fromList(List<InPersonActivity> all) {
    final visible = all.where((a) => a.isVisibleToParticipant).toList();
    final dated = visible.where((a) => a.hasConfirmedDate).toList()
      ..sort((a, b) => a.startsAt!.compareTo(b.startsAt!));
    final undated = visible.where((a) => !a.hasConfirmedDate).toList();
    return InPersonActivityBuckets(
      upcomingDated: dated,
      undatedFuture: undated,
    );
  }
}
