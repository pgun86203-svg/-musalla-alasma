class AppEnv {
  static const String supabaseUrl = String.fromEnvironment('SUPABASE_URL');
  static const String _publishableKey =
      String.fromEnvironment('SUPABASE_PUBLISHABLE_KEY');
  static const String _legacyAnonKey =
      String.fromEnvironment('SUPABASE_ANON_KEY');

  /// Supports Supabase's modern publishable key with fallback to legacy anon key.
  /// Never store or pass a service-role or secret key in the mobile client.
  static String get supabasePublishableKey =>
      _publishableKey.isNotEmpty ? _publishableKey : _legacyAnonKey;

  static bool get isSupabaseConfigured =>
      supabaseUrl.isNotEmpty && supabasePublishableKey.isNotEmpty;
}
