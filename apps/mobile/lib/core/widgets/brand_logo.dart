import 'package:material_ui/material_ui.dart';

/// Replaceable brand logo placeholder until the official logo asset is supplied
/// (see docs/OPEN_DECISIONS.md OD-003).
class BrandLogo extends StatelessWidget {
  const BrandLogo({super.key, this.size = 56, this.showTitle = true});

  final double size;
  final bool showTitle;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: size,
          height: size,
          decoration: BoxDecoration(
            gradient: const LinearGradient(
              begin: Alignment.topRight,
              end: Alignment.bottomLeft,
              colors: [Color(0xFF164B8A), Color(0xFF0F3564)],
            ),
            borderRadius: BorderRadius.circular(size * 0.28),
            boxShadow: [
              BoxShadow(
                color: const Color(0xFF164B8A).withValues(alpha: 0.2),
                blurRadius: 12,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          alignment: Alignment.center,
          child: Text(
            'أ',
            style: TextStyle(
              color: Colors.white,
              fontSize: size * 0.48,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
        if (showTitle) ...[
          const SizedBox(height: 12),
          Text(
            'مصلى الأسماء',
            style: theme.textTheme.titleLarge?.copyWith(
              fontWeight: FontWeight.w700,
              color: const Color(0xFF0F294A),
            ),
          ),
          const SizedBox(height: 4),
          Text(
            'الجانب الحضوري • مقرأة آل أسماء',
            style: theme.textTheme.bodySmall?.copyWith(
              color: const Color(0xFF4E6785),
            ),
          ),
        ],
      ],
    );
  }
}
