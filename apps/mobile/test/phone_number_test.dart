import 'package:flutter_test/flutter_test.dart';
import 'package:musalla_alasma_mobile/features/auth/domain/phone_number.dart';

void main() {
  group('PhoneNumberUtils', () {
    test('normalizes valid international numbers to E.164', () {
      expect(PhoneNumberUtils.normalizeE164('+966 50 123 4567'), '+966501234567');
      expect(PhoneNumberUtils.normalizeE164('00966501234567'), '+966501234567');
      expect(PhoneNumberUtils.normalizeE164('+٩٦٦٥٠١٢٣٤٥٦٧'), '+966501234567');
    });

    test('rejects invalid phone numbers', () {
      expect(PhoneNumberUtils.normalizeE164('1234'), isNull);
      expect(PhoneNumberUtils.normalizeE164('+0123456789'), isNull);
      expect(PhoneNumberUtils.normalizeE164('user@example.com'), isNull);
    });

    test('validates 6-digit OTP codes including Arabic numerals', () {
      expect(PhoneNumberUtils.isValidOtpCode('123456'), isTrue);
      expect(PhoneNumberUtils.isValidOtpCode('١٢٣٤٥٦'), isTrue);
      expect(PhoneNumberUtils.isValidOtpCode('12345'), isFalse);
      expect(PhoneNumberUtils.isValidOtpCode('12345a'), isFalse);
    });
  });
}
