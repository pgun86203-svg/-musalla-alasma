import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/widgets/brand_logo.dart';
import '../domain/phone_number.dart';
import 'auth_controller.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _phoneController = TextEditingController();
  final _otpController = TextEditingController();

  bool _otpSent = false;
  bool _loading = false;
  int _cooldown = 0;
  int _attempts = 0;
  String? _error;
  Timer? _timer;

  @override
  void dispose() {
    _timer?.cancel();
    _phoneController.dispose();
    _otpController.dispose();
    super.dispose();
  }

  void _startCooldown() {
    _timer?.cancel();
    setState(() => _cooldown = PhoneNumberUtils.resendCooldownSeconds);
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) return;
      if (_cooldown <= 1) {
        timer.cancel();
        setState(() => _cooldown = 0);
      } else {
        setState(() => _cooldown -= 1);
      }
    });
  }

  Future<void> _sendOtp() async {
    final normalized = PhoneNumberUtils.normalizeE164(_phoneController.text);
    if (normalized == null) {
      setState(() {
        _error = 'يرجى إدخال رقم جوال دولي صحيح (مثال: +9665XXXXXXXX).';
      });
      return;
    }

    setState(() {
      _loading = true;
      _error = null;
    });

    try {
      await ref.read(authRepositoryProvider).sendLoginOtp(normalized);
      if (!mounted) return;
      setState(() {
        _otpSent = true;
        _attempts = 0;
      });
      _startCooldown();
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'تعذّر إرسال رمز التحقق. تأكد من صحة الرقم أو تهيئة مزود SMS.';
      });
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _verifyOtp() async {
    if (_attempts >= PhoneNumberUtils.maxVerificationAttempts) {
      setState(() {
        _error = 'تم استنفاد الحد الأقصى لمحاولات التحقق. يرجى طلب رمز جديد.';
      });
      return;
    }

    setState(() {
      _loading = true;
      _error = null;
    });

    try {
      final profile = await ref.read(authRepositoryProvider).verifySmsOtp(
            rawPhone: _phoneController.text,
            otpCode: _otpController.text,
          );
      ref.invalidate(currentProfileProvider);
      if (!mounted) return;
      if (profile != null && profile.canAccessProtectedApp) {
        context.go('/home');
      } else {
        context.go('/account-status');
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _attempts += 1;
        _error = 'رمز التحقق غير صحيح أو منتهي الصلاحية.';
      });
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const BrandLogo(),
                      const SizedBox(height: 24),
                      Text(
                        'تسجيل الدخول برقم الجوال',
                        style: Theme.of(context).textTheme.titleMedium?.copyWith(
                              fontWeight: FontWeight.w700,
                            ),
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 8),
                      Text(
                        _otpSent
                            ? 'أدخل رمز التحقق المكون من 6 أرقام المرسل عبر SMS.'
                            : 'أدخل رقم جوالك بالصيغة الدولية لاستلام رمز التحقق النصي.',
                        style: Theme.of(context).textTheme.bodySmall,
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 20),
                      if (_error != null) ...[
                        Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: const Color(0xFFFFF1F2),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: const Color(0xFFFECDD3)),
                          ),
                          child: Text(
                            _error!,
                            style: const TextStyle(
                              color: Color(0xFF9F1239),
                              fontSize: 13,
                            ),
                          ),
                        ),
                        const SizedBox(height: 16),
                      ],
                      Directionality(
                        textDirection: TextDirection.ltr,
                        child: TextField(
                          controller: _phoneController,
                          enabled: !_otpSent && !_loading,
                          keyboardType: TextInputType.phone,
                          decoration: const InputDecoration(
                            labelText: 'رقم الجوال (E.164)',
                            hintText: '+9665XXXXXXXX',
                          ),
                        ),
                      ),
                      if (_otpSent) ...[
                        const SizedBox(height: 14),
                        Directionality(
                          textDirection: TextDirection.ltr,
                          child: TextField(
                            controller: _otpController,
                            enabled: !_loading,
                            keyboardType: TextInputType.number,
                            maxLength: 6,
                            textAlign: TextAlign.center,
                            decoration: const InputDecoration(
                              labelText: 'رمز التحقق (SMS OTP)',
                              hintText: '000000',
                              counterText: '',
                            ),
                          ),
                        ),
                      ],
                      const SizedBox(height: 20),
                      FilledButton(
                        onPressed: _loading ? null : (_otpSent ? _verifyOtp : _sendOtp),
                        child: Text(
                          _loading
                              ? 'جارٍ المعالجة...'
                              : (_otpSent ? 'تأكيد الدخول' : 'إرسال رمز التحقق'),
                        ),
                      ),
                      if (_otpSent) ...[
                        const SizedBox(height: 12),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            TextButton(
                              onPressed: (_cooldown > 0 || _loading) ? null : _sendOtp,
                              child: Text(
                                _cooldown > 0
                                    ? 'إعادة الإرسال بعد $_cooldown ث'
                                    : 'إعادة إرسال الرمز',
                              ),
                            ),
                            TextButton(
                              onPressed: _loading
                                  ? null
                                  : () => setState(() {
                                        _otpSent = false;
                                        _otpController.clear();
                                        _error = null;
                                      }),
                              child: const Text('تغيير الرقم'),
                            ),
                          ],
                        ),
                      ],
                      const Divider(height: 32),
                      TextButton(
                        onPressed: () => context.go('/register'),
                        child: const Text('ليس لديك حساب؟ تقديم طلب تسجيل جديد'),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
