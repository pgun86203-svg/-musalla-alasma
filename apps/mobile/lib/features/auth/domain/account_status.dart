enum AccountStatus {
  pending,
  active,
  rejected,
  suspended,
  deactivated;

  static AccountStatus fromString(String value) {
    return AccountStatus.values.firstWhere(
      (s) => s.name == value,
      orElse: () => AccountStatus.pending,
    );
  }

  String get labelAr {
    switch (this) {
      case AccountStatus.pending:
        return 'قيد المراجعة';
      case AccountStatus.active:
        return 'مفعّل';
      case AccountStatus.rejected:
        return 'مرفوض';
      case AccountStatus.suspended:
        return 'موقوف مؤقتاً';
      case AccountStatus.deactivated:
        return 'معطّل';
    }
  }
}
