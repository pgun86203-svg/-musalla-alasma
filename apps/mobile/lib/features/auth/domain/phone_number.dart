/// E.164 phone number normalization and SMS OTP policy rules.
class PhoneNumberUtils {
  static final RegExp _e164Regex = RegExp(r'^\+[1-9][0-9]{7,14}$');
  static final RegExp _otpRegex = RegExp(r'^[0-9]{6}$');

  static const int otpExpirySeconds = 300;
  static const int resendCooldownSeconds = 60;
  static const int maxVerificationAttempts = 5;

  static String toAsciiDigits(String input) {
    final buffer = StringBuffer();
    for (final codeUnit in input.codeUnits) {
      if (codeUnit >= 0x0660 && codeUnit <= 0x0669) {
        buffer.writeCharCode(0x30 + (codeUnit - 0x0660));
      } else if (codeUnit >= 0x06F0 && codeUnit <= 0x06F9) {
        buffer.writeCharCode(0x30 + (codeUnit - 0x06F0));
      } else {
        buffer.writeCharCode(codeUnit);
      }
    }
    return buffer.toString();
  }

  /// Returns a strict E.164 phone string (e.g. +966501234567) or null if invalid.
  static String? normalizeE164(String raw) {
    if (raw.trim().isEmpty) return null;
    var cleaned = toAsciiDigits(raw).replaceAll(RegExp(r'[\s\-\(\)]+'), '').trim();
    if (cleaned.startsWith('00')) {
      cleaned = '+${cleaned.substring(2)}';
    } else if (!cleaned.startsWith('+')) {
      cleaned = '+$cleaned';
    }
    return _e164Regex.hasMatch(cleaned) ? cleaned : null;
  }

  static bool isValidOtpCode(String raw) {
    return _otpRegex.hasMatch(toAsciiDigits(raw).trim());
  }
}
