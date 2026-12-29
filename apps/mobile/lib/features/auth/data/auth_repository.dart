import 'package:supabase_flutter/supabase_flutter.dart';

import '../domain/phone_number.dart';
import '../domain/user_profile.dart';

/// Data access repository for Phone-Only SMS OTP authentication via Supabase.
/// Email registration and login are intentionally unsupported.
class AuthRepository {
  AuthRepository(this._client);

  final SupabaseClient? _client;

  SupabaseClient _requireClient() {
    final client = _client;
    if (client == null) {
      throw StateError(
        'لم يتم تهيئة اتصال Supabase بعد. تأكد من تمرير SUPABASE_URL و SUPABASE_PUBLISHABLE_KEY.',
      );
    }
    return client;
  }

  User? get currentAuthUser => _client?.auth.currentUser;

  Stream<AuthState> get authStateChanges =>
      _client?.auth.onAuthStateChange ?? const Stream.empty();

  Future<void> sendLoginOtp(String rawPhone) async {
    final phoneE164 = PhoneNumberUtils.normalizeE164(rawPhone);
    if (phoneE164 == null) {
      throw ArgumentError('يرجى إدخال رقم جوال دولي صحيح بصيغة E.164.');
    }

    final client = _requireClient();
    await client.auth.signInWithOtp(
      phone: phoneE164,
      channel: OtpChannel.sms,
      shouldCreateUser: false,
    );
  }

  Future<void> sendRegistrationOtp({
    required String fullName,
    required String rawPhone,
    String? preferredDepartmentId,
  }) async {
    final trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      throw ArgumentError('يرجى إدخال الاسم الكامل.');
    }

    final phoneE164 = PhoneNumberUtils.normalizeE164(rawPhone);
    if (phoneE164 == null) {
      throw ArgumentError('يرجى إدخال رقم جوال دولي صحيح بصيغة E.164.');
    }

    final client = _requireClient();
    await client.auth.signInWithOtp(
      phone: phoneE164,
      channel: OtpChannel.sms,
      shouldCreateUser: true,
      data: {
        'full_name': trimmedName,
        'phone': phoneE164,
        if (preferredDepartmentId != null && preferredDepartmentId.isNotEmpty)
          'preferred_department_id': preferredDepartmentId,
      },
    );
  }

  Future<UserProfile?> verifySmsOtp({
    required String rawPhone,
    required String otpCode,
  }) async {
    final phoneE164 = PhoneNumberUtils.normalizeE164(rawPhone);
    if (phoneE164 == null) {
      throw ArgumentError('رقم الجوال غير صالح.');
    }

    final normalizedOtp = PhoneNumberUtils.toAsciiDigits(otpCode).trim();
    if (!PhoneNumberUtils.isValidOtpCode(normalizedOtp)) {
      throw ArgumentError('رمز التحقق يجب أن يتكون من 6 أرقام.');
    }

    final client = _requireClient();
    final response = await client.auth.verifyOTP(
      phone: phoneE164,
      token: normalizedOtp,
      type: OtpType.sms,
    );

    final userId = response.user?.id;
    if (userId == null) return null;
    return fetchProfile(userId);
  }

  Future<UserProfile?> fetchCurrentProfile() async {
    final userId = _client?.auth.currentUser?.id;
    if (userId == null) return null;
    return fetchProfile(userId);
  }

  Future<UserProfile?> fetchProfile(String userId) async {
    final client = _client;
    if (client == null) return null;

    final data = await client
        .from('profiles')
        .select()
        .eq('id', userId)
        .maybeSingle();

    if (data == null) return null;
    return UserProfile.fromMap(data);
  }

  Future<void> signOut() async {
    await _client?.auth.signOut();
  }
}
