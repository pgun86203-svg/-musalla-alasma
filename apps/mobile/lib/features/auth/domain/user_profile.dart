import 'account_status.dart';
import 'user_role.dart';

class UserProfile {
  const UserProfile({
    required this.id,
    required this.fullName,
    required this.phone,
    required this.role,
    required this.accountStatus,
    this.phoneVerifiedAt,
    this.rejectionReason,
  });

  final String id;
  final String fullName;
  final String phone;
  final UserRole role;
  final AccountStatus accountStatus;
  final DateTime? phoneVerifiedAt;
  final String? rejectionReason;

  bool get isPhoneVerified => phoneVerifiedAt != null;
  bool get canAccessProtectedApp => accountStatus == AccountStatus.active;

  factory UserProfile.fromMap(Map<String, dynamic> map) {
    return UserProfile(
      id: map['id'] as String,
      fullName: (map['full_name'] as String?) ?? '',
      phone: (map['phone'] as String?) ?? '',
      role: UserRole.fromDb((map['role'] as String?) ?? 'participant'),
      accountStatus:
          AccountStatus.fromString((map['account_status'] as String?) ?? 'pending'),
      phoneVerifiedAt: map['phone_verified_at'] != null
          ? DateTime.tryParse(map['phone_verified_at'] as String)
          : null,
      rejectionReason: map['rejection_reason'] as String?,
    );
  }
}
