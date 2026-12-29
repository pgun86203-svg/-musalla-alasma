import 'package:material_ui/material_ui.dart';

import '../../profile/presentation/profile_screen.dart';
import 'in_person_home_screen.dart';
import 'online_center_home_screen.dart';

/// Unified mobile application shell housing both sections of مصلى الأسماء:
/// 1) الجانب الحضوري (In-Person Section)
/// 2) مقرأة آل أسماء (Al-Asma Online Quran Center)
/// plus the user's profile tab.
class MainShellScreen extends StatefulWidget {
  const MainShellScreen({super.key});

  @override
  State<MainShellScreen> createState() => _MainShellScreenState();
}

class _MainShellScreenState extends State<MainShellScreen> {
  int _selectedIndex = 0;

  static const List<String> _titles = [
    'الجانب الحضوري',
    'مقرأة آل أسماء',
    'حسابي',
  ];

  static const List<Widget> _pages = [
    InPersonHomeScreen(),
    OnlineCenterHomeScreen(),
    ProfileScreen(),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(
          _titles[_selectedIndex],
          style: const TextStyle(fontWeight: FontWeight.w700),
        ),
      ),
      body: IndexedStack(
        index: _selectedIndex,
        children: _pages,
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _selectedIndex,
        onDestinationSelected: (index) => setState(() => _selectedIndex = index),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.mosque_outlined),
            selectedIcon: Icon(Icons.mosque),
            label: 'الحضوري',
          ),
          NavigationDestination(
            icon: Icon(Icons.menu_book_outlined),
            selectedIcon: Icon(Icons.menu_book),
            label: 'المقرأة',
          ),
          NavigationDestination(
            icon: Icon(Icons.person_outline),
            selectedIcon: Icon(Icons.person),
            label: 'حسابي',
          ),
        ],
      ),
    );
  }
}
