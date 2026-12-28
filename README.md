# مصلى الأسماء (Musalla Al-Asma)

منصة متكاملة لإدارة أنشطة **مصلى الأسماء** بفرعيه:
- **الجانب الحضوري**: الأنشطة الحضورية، البرنامج الأسبوعي، نظام السرد والمراجعة، اليوم القرآني، والمكتبة.
- **مقرأة آل أسماء**: حلقات التحفيظ والتجويد وتصحيح التلاوة والدورات والمعسكرات عن بُعد، مع بنية جاهزة للجلسات الصوتية عبر LiveKit.

## هيكل المستودع (Monorepo Structure)

```text
musalla-alasma/
├── docs/              # التوثيق المعماري والأمني وخطط التنفيذ والقرارات المفتوحة
├── supabase/          # ترحيلات قاعدة البيانات، سياسات RLS، الدوال، والبذور التطويرية
├── apps/
│   ├── admin/         # لوحة التحكم الإدارية (Next.js + TypeScript + Tailwind CSS - Arabic RTL)
│   └── mobile/        # تطبيق الهاتف (Flutter + Riverpod + GoRouter + Supabase - Arabic RTL)
```

## البدء السريع — المرحلة الأولى (Phase 1: Foundation)

### 1. قاعدة البيانات (Supabase)
1. انسخ `supabase/.env.example` إلى `supabase/.env` وأدخل بيانات مشروعك.
2. طبّق الترحيلات بالترتيب عبر Supabase CLI:
   ```bash
   npx supabase db reset
   ```

### 2. لوحة التحكم الإدارية (`apps/admin`)
```bash
cd apps/admin
cp .env.example .env.local
npm install
npm run dev
```

### 3. تطبيق الهاتف (`apps/mobile`)
> يتطلب تثبيت Flutter SDK (3.24+ / Dart 3.5+).
```bash
cd apps/mobile
cp .env.example .env
flutter pub get
flutter analyze
flutter test
flutter run --dart-define-from-file=.env
```

## التوثيق
- [نظرة عامة على المشروع](docs/PROJECT_OVERVIEW.md)
- [المعمارية التقنية](docs/ARCHITECTURE.md)
- [تصميم قاعدة البيانات](docs/DATABASE_DESIGN.md)
- [الأمن والصلاحيات](docs/SECURITY.md)
- [خطة التنفيذ المرحلية](docs/IMPLEMENTATION_PLAN.md)
- [القرارات المفتوحة](docs/OPEN_DECISIONS.md)
