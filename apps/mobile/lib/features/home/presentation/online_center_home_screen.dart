import 'package:material_ui/material_ui.dart';

class OnlineCenterHomeScreen extends StatelessWidget {
  const OnlineCenterHomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            gradient: const LinearGradient(
              begin: Alignment.topRight,
              end: Alignment.bottomLeft,
              colors: [Color(0xFF1B5DA8), Color(0xFF123E73)],
            ),
            borderRadius: BorderRadius.circular(20),
          ),
          child: const Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'مقرأة آل أسماء',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 20,
                  fontWeight: FontWeight.w700,
                ),
              ),
              SizedBox(height: 6),
              Text(
                'حلقات التحفيظ والتجويد وتصحيح التلاوة والدورات والمعسكرات القرآنية عن بُعد.',
                style: TextStyle(color: Color(0xFFDCE9F9), fontSize: 13),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        Card(
          child: ListTile(
            leading: const Icon(Icons.auto_stories_outlined, color: Color(0xFF164B8A)),
            title: Text('حلقات التحفيظ والتجويد', style: theme.textTheme.titleSmall),
            subtitle: const Text('إمكانية الالتحاق بأكثر من حلقة أو دورة في وقت واحد.'),
          ),
        ),
        const SizedBox(height: 10),
        Card(
          child: ListTile(
            leading: const Icon(Icons.school_outlined, color: Color(0xFF164B8A)),
            title: Text('الدورات والمعسكرات', style: theme.textTheme.titleSmall),
            subtitle: const Text('تحفة الأطفال والدورات العلمية والمعسكرات الإلكترونية.'),
          ),
        ),
        const SizedBox(height: 10),
        Card(
          child: ListTile(
            leading: const Icon(Icons.headset_mic_outlined, color: Color(0xFF164B8A)),
            title: Text('الجلسات الصوتية', style: theme.textTheme.titleSmall),
            subtitle: const Text('ستُدمج لاحقاً عبر LiveKit (جلسات جماعية وفردية آمنة).'),
          ),
        ),
      ],
    );
  }
}
