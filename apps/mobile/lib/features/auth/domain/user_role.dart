enum UserRole {
  participant,
  teacher,
  supervisor,
  departmentManager,
  superAdmin;

  static UserRole fromDb(String value) {
    switch (value) {
      case 'teacher':
        return UserRole.teacher;
      case 'supervisor':
        return UserRole.supervisor;
      case 'department_manager':
        return UserRole.departmentManager;
      case 'super_admin':
        return UserRole.superAdmin;
      case 'participant':
      default:
        return UserRole.participant;
    }
  }

  String get labelAr {
    switch (this) {
      case UserRole.participant:
        return 'مشارك';
      case UserRole.teacher:
        return 'معلم';
      case UserRole.supervisor:
        return 'مشرف';
      case UserRole.departmentManager:
        return 'مدير قسم';
      case UserRole.superAdmin:
        return 'المشرف العام';
    }
  }
}
