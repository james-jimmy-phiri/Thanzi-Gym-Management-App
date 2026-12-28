import 'package:flutter/material.dart';
import 'package:thanzi_gym/api/api_client.dart';
import 'package:thanzi_gym/services/auth_service.dart';
import 'package:thanzi_gym/ui/bookings_page.dart';
import 'package:thanzi_gym/ui/change_password_page.dart';
import 'package:thanzi_gym/ui/classes_page.dart';
import 'package:thanzi_gym/ui/exercises_page.dart';
import 'package:thanzi_gym/ui/floating_nav_bar.dart';
import 'package:thanzi_gym/ui/glass_ui.dart';
import 'package:thanzi_gym/ui/login_page.dart';
import 'package:thanzi_gym/ui/member_dashboard_page.dart';
import 'package:thanzi_gym/ui/member_profile_page.dart';
import 'package:thanzi_gym/ui/members_page.dart';
import 'package:thanzi_gym/onboarding/onboarding_store.dart';
import 'package:thanzi_gym/ui/onboarding_details_screen.dart';
import 'package:thanzi_gym/ui/onboarding_page.dart';
import 'package:thanzi_gym/ui/plan_setup_screen.dart';
import 'package:thanzi_gym/ui/more_page.dart';
import 'package:thanzi_gym/ui/notifications_page.dart';
import 'package:thanzi_gym/ui/staff_attendance_page.dart';
import 'package:thanzi_gym/ui/staff_dashboard_page.dart';
import 'package:thanzi_gym/ui/splash_screen.dart';
import 'package:thanzi_gym/ui/staff_profile_page.dart';
import 'package:thanzi_gym/ui/trainers_page.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await ApiClient.loadSavedBaseUrl();
  runApp(const ThanziGymApp());
}

class ThanziGymApp extends StatelessWidget {
  const ThanziGymApp({super.key});

  // Lime-green seed keeps accents consistent with the liquid-glass palette.
  static const _brandSeed = Color(0xFF65A30D);

  static const _limeDark = Color(0xFFD7FA1E);
  static const _limeLight = Color(0xFFB5EE1A);
  static const _onLime = Color(0xFF111317);

  static ThemeData _appTheme(Brightness brightness) {
    final isDark = brightness == Brightness.dark;
    final lime = isDark ? _limeDark : _limeLight;
    final fieldFill = isDark
        ? const Color(0xFF15171C).withValues(alpha: 0.6)
        : Colors.white.withValues(alpha: 0.65);
    final fieldBorder = isDark
        ? Colors.white.withValues(alpha: 0.14)
        : Colors.white.withValues(alpha: 0.92);
    final textPrimary = isDark ? Colors.white : const Color(0xFF171A1F);
    final textSecondary =
        isDark ? const Color(0xFF9AA3AE) : const Color(0xFF636B75);
    final surface =
        isDark ? const Color(0xFF15171C) : Colors.white;

    final fieldBorderShape = OutlineInputBorder(
      borderRadius: BorderRadius.circular(26),
      borderSide: BorderSide(color: fieldBorder),
    );

    return ThemeData(
      colorScheme: ColorScheme.fromSeed(
        seedColor: _brandSeed,
        brightness: brightness,
      ),
      useMaterial3: true,
      scaffoldBackgroundColor:
          isDark ? const Color(0xFF0A0D10) : const Color(0xFFF3F6F4),
      canvasColor:
          isDark ? const Color(0xFF0A0D10) : const Color(0xFFF3F6F4),
      cardTheme: CardThemeData(
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: BorderSide(color: Colors.grey.shade200),
        ),
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: Colors.transparent,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0,
        foregroundColor: textPrimary,
        titleTextStyle: TextStyle(
          color: textPrimary,
          fontSize: 18,
          fontWeight: FontWeight.w700,
        ),
      ),
      // ---- Liquid-glass form controls ----
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: fieldFill,
        isDense: true,
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 18, vertical: 15),
        labelStyle: TextStyle(color: textSecondary, fontSize: 14),
        hintStyle: TextStyle(color: textSecondary, fontSize: 14),
        floatingLabelStyle: TextStyle(color: lime, fontSize: 12),
        border: fieldBorderShape,
        enabledBorder: fieldBorderShape,
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(26),
          borderSide: BorderSide(color: lime, width: 1.6),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(26),
          borderSide: const BorderSide(color: Color(0xFFEF4444)),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(26),
          borderSide: const BorderSide(color: Color(0xFFEF4444), width: 1.6),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: fieldFill,
        selectedColor: lime,
        disabledColor: fieldFill.withValues(alpha: 0.4),
        labelStyle: TextStyle(
          color: textPrimary,
          fontSize: 12.5,
          fontWeight: FontWeight.w600,
        ),
        secondaryLabelStyle: const TextStyle(
          color: _onLime,
          fontSize: 12.5,
          fontWeight: FontWeight.w700,
        ),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        shape: StadiumBorder(side: BorderSide(color: fieldBorder)),
        showCheckmark: false,
        side: BorderSide(color: fieldBorder),
      ),
      segmentedButtonTheme: SegmentedButtonThemeData(
        style: ButtonStyle(
          backgroundColor: WidgetStateProperty.resolveWith((states) =>
              states.contains(WidgetState.selected)
                  ? lime
                  : Colors.transparent),
          foregroundColor: WidgetStateProperty.resolveWith((states) =>
              states.contains(WidgetState.selected)
                  ? _onLime
                  : textSecondary),
          textStyle: WidgetStateProperty.all(const TextStyle(
              fontSize: 12.5, fontWeight: FontWeight.w700)),
          side: WidgetStateProperty.all(
              BorderSide(color: fieldBorder)),
          shape: WidgetStateProperty.all(const StadiumBorder()),
          padding: WidgetStateProperty.all(
              const EdgeInsets.symmetric(horizontal: 14, vertical: 8)),
        ),
      ),
      floatingActionButtonTheme: FloatingActionButtonThemeData(
        backgroundColor: lime,
        foregroundColor: _onLime,
        shape: const StadiumBorder(),
        extendedTextStyle: const TextStyle(
            fontWeight: FontWeight.w800, fontSize: 14),
      ),
      progressIndicatorTheme:
          ProgressIndicatorThemeData(color: lime),
      switchTheme: SwitchThemeData(
        thumbColor: WidgetStateProperty.resolveWith((states) =>
            states.contains(WidgetState.selected) ? lime : null),
        trackColor: WidgetStateProperty.resolveWith((states) =>
            states.contains(WidgetState.selected)
                ? lime.withValues(alpha: 0.4)
                : null),
      ),
      tabBarTheme: TabBarThemeData(
        labelColor: lime,
        unselectedLabelColor: textSecondary,
        indicatorColor: lime,
        dividerColor: fieldBorder,
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14)),
      ),
      // ---- Glass surfaces for dialogs, sheets & pickers ----
      dialogTheme: DialogThemeData(
        backgroundColor: surface,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(26)),
        titleTextStyle: TextStyle(
            color: textPrimary,
            fontSize: 18,
            fontWeight: FontWeight.w800),
        contentTextStyle:
            TextStyle(color: textSecondary, fontSize: 14),
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: surface,
        surfaceTintColor: Colors.transparent,
        shape: const RoundedRectangleBorder(
          borderRadius:
              BorderRadius.vertical(top: Radius.circular(32)),
        ),
      ),
      datePickerTheme: DatePickerThemeData(
        backgroundColor: surface,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(26)),
        headerForegroundColor: lime,
      ),
      timePickerTheme: TimePickerThemeData(
        backgroundColor: surface,
        shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(26)),
        hourMinuteShape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14)),
      ),
      popupMenuTheme: PopupMenuThemeData(
        color: surface,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(18)),
      ),
      dropdownMenuTheme: DropdownMenuThemeData(
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: fieldFill,
          border: fieldBorderShape,
          enabledBorder: fieldBorderShape,
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(26),
            borderSide: BorderSide(color: lime, width: 1.6),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Aerobics & Fitness Center',
      debugShowCheckedModeBanner: false,
      themeMode: ThemeMode.system,
      theme: _appTheme(Brightness.light),
      darkTheme: _appTheme(Brightness.dark),
      home: const AuthGate(),
    );
  }
}

class AuthGate extends StatefulWidget {
  const AuthGate({super.key});

  @override
  State<AuthGate> createState() => _AuthGateState();
}

class _AuthGateState extends State<AuthGate> {
  final AuthService _authService = AuthService(ApiClient());
  late Future<UserSession?> _sessionFuture;
  bool _splashDone = false;
  int _onboardingStep = -1; // 0 carousel, 1 plan setup, 2 details, 3 done

  @override
  void initState() {
    super.initState();
    _sessionFuture = _authService.restoreSession().then((session) {
      if (session != null && session.isMember) _syncOnboarding();
      return session;
    });
    _refreshOnboardingStep();
  }

  Future<void> _refreshOnboardingStep() async {
    final carousel = await OnboardingStore.isDone(OnboardingStore.carouselDoneKey);
    final plan = await OnboardingStore.isDone(OnboardingStore.planDoneKey);
    final details = await OnboardingStore.isDone(OnboardingStore.detailsDoneKey);
    if (!mounted) return;
    setState(() {
      _onboardingStep = !carousel ? 0 : !plan ? 1 : !details ? 2 : 3;
    });
  }

  Future<void> _finishOnboarding() => _refreshOnboardingStep();

  Future<void> _syncOnboarding() async {
    await OnboardingStore.syncIfPending(_authService.apiClient);
  }

  void _onLoggedIn(UserSession session) {
    if (session.isMember) _syncOnboarding();
    setState(() {
      _sessionFuture = Future.value(session);
    });
  }

  Future<void> _refreshSession() async {
    final session = await _authService.restoreSession();
    if (!mounted) return;
    setState(() {
      _sessionFuture = Future.value(session);
    });
  }

  Future<void> _logout() async {
    await _authService.logout();
    if (!mounted) return;
    // Pushed pages (profile, notifications, etc.) sit above the root route —
    // pop them so the login screen is actually visible after sign-out.
    Navigator.of(context).popUntil((route) => route.isFirst);
    setState(() {
      _sessionFuture = Future.value(null);
    });
  }

  @override
  Widget build(BuildContext context) {
    if (!_splashDone) {
      return SplashScreen(onFinished: () {
        if (mounted) setState(() => _splashDone = true);
      });
    }

    if (_onboardingStep < 0) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }

    switch (_onboardingStep) {
      case 0:
        return OnboardingScreen(onFinished: () async {
          await OnboardingStore.markDone(OnboardingStore.carouselDoneKey);
          await _finishOnboarding();
        });
      case 1:
        return PlanSetupScreen(onFinished: _finishOnboarding);
      case 2:
        return OnboardingDetailsScreen(onFinished: _finishOnboarding);
    }

    return FutureBuilder<UserSession?>(
      future: _sessionFuture,
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done) {
          return const Scaffold(body: Center(child: CircularProgressIndicator()));
        }

        final session = snapshot.data;
        if (session == null) {
          return LoginPage(authService: _authService, onLoggedIn: _onLoggedIn);
        }

        if (session.mustChangePassword) {
          return ChangePasswordPage(
            authService: _authService,
            onDone: _refreshSession,
          );
        }

        return HomeShell(
          session: session,
          apiClient: _authService.apiClient,
          onLogout: _logout,
          onSessionChanged: _refreshSession,
        );
      },
    );
  }
}

class HomeShell extends StatefulWidget {
  const HomeShell({
    super.key,
    required this.session,
    required this.apiClient,
    required this.onLogout,
    this.onSessionChanged,
  });

  final UserSession session;
  final ApiClient apiClient;
  final Future<void> Function() onLogout;
  final Future<void> Function()? onSessionChanged;

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _tabIndex = 0;

  void _openProfile() {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => MemberProfilePage(apiClient: widget.apiClient),
      ),
    );
  }

  void _openStaffProfile() {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => StaffProfilePage(
          apiClient: widget.apiClient,
          session: widget.session,
          onLogout: widget.onLogout,
          onChanged: widget.onSessionChanged,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isMember = widget.session.isMember;
    final canMarkAttendance = widget.session.canMarkAttendance;
    final canViewMembers = widget.session.hasRole(const [
      'admin', 'owner', 'manager', 'reception', 'trainer', 'auditor',
    ]);

    if (isMember) {
      final memberPages = <Widget>[
        MemberDashboardPage(
          apiClient: widget.apiClient,
          onOpenProfile: _openProfile,
        ),
        ExercisesPage(apiClient: widget.apiClient, embedded: true),
        BookingsPage(apiClient: widget.apiClient, isMember: true, canManage: false, embedded: true),
        ClassesPage(apiClient: widget.apiClient, isMember: true, embedded: true),
        TrainersPage(apiClient: widget.apiClient, isMember: true, embedded: true),
      ];
      final memberIndex = _tabIndex.clamp(0, memberPages.length - 1);
      const memberNavItems = [
        SplitNavItem(
          icon: Icons.home_outlined,
          activeIcon: Icons.home,
          label: 'Home',
        ),
        SplitNavItem(
          icon: Icons.fitness_center_outlined,
          activeIcon: Icons.fitness_center,
          label: 'Exercises',
        ),
        SplitNavItem(
          icon: Icons.event_note_outlined,
          activeIcon: Icons.event_note,
          label: 'Bookings',
        ),
        SplitNavItem(
          icon: Icons.fitness_center_outlined,
          activeIcon: Icons.fitness_center,
          label: 'Classes',
        ),
        SplitNavItem(
          icon: Icons.sports_martial_arts_outlined,
          activeIcon: Icons.sports_martial_arts,
          label: 'Trainers',
        ),
      ];

      final glassTheme = LiquidGlassTheme.of(context);
      return Scaffold(
        extendBody: true,
        backgroundColor: glassTheme.pageBg,
        appBar: AppBar(
          title: const Text('Aerobics & Fitness Center'),
          actions: [
            NotificationBell(apiClient: widget.apiClient),
            IconButton(
              tooltip: 'My profile',
              onPressed: _openProfile,
              icon: const Icon(Icons.person_outline),
            ),
            IconButton(
              tooltip: 'Log out',
              onPressed: widget.onLogout,
              icon: const Icon(Icons.logout),
            ),
          ],
        ),
        body: AmbientBackground(
          theme: glassTheme,
          child: IndexedStack(index: memberIndex, children: memberPages),
        ),
        bottomNavigationBar: FloatingSplitGlassNavBar(
          currentIndex: memberIndex,
          primaryItems: memberNavItems,
          moreItem: const SplitNavItem(
            icon: Icons.person_outline,
            activeIcon: Icons.person,
            label: 'Profile',
          ),
          onTap: (i) {
            if (i >= memberPages.length) {
              _openProfile();
            } else {
              setState(() => _tabIndex = i);
            }
          },
        ),
      );
    }

    final hasAttendance = canMarkAttendance;
    final hasMembers = canViewMembers;
    final attendanceIndex = hasAttendance ? 1 : -1;
    final membersIndex = 1 + (hasAttendance ? 1 : 0);
    final classesIndex = membersIndex + (hasMembers ? 1 : 0);

    final pages = <Widget>[
      StaffDashboardPage(
        apiClient: widget.apiClient,
        session: widget.session,
        onLogout: widget.onLogout,
        onOpenProfile: _openStaffProfile,
        onNavigate: (dest) {
          final target = switch (dest) {
            'attendance' => hasAttendance ? attendanceIndex : null,
            'members' => hasMembers ? membersIndex : null,
            'classes' => classesIndex,
            _ => null,
          };
          if (target != null) setState(() => _tabIndex = target);
        },
        onOpenAttendance:
            canMarkAttendance ? () => setState(() => _tabIndex = 1) : null,
      ),
      if (canMarkAttendance) StaffAttendancePage(apiClient: widget.apiClient),
      if (canViewMembers) MembersPage(apiClient: widget.apiClient, embedded: true),
      ClassesPage(apiClient: widget.apiClient, isMember: false, embedded: true),
      MorePage(apiClient: widget.apiClient, session: widget.session, embedded: true),
    ];

    final staffNavItems = <SplitNavItem>[
      const SplitNavItem(
        icon: Icons.dashboard_outlined,
        activeIcon: Icons.dashboard,
        label: 'Dashboard',
      ),
      if (canMarkAttendance)
        const SplitNavItem(
          icon: Icons.how_to_reg_outlined,
          activeIcon: Icons.how_to_reg,
          label: 'Attendance',
        ),
      if (canViewMembers)
        const SplitNavItem(
          icon: Icons.people_outline,
          activeIcon: Icons.people,
          label: 'Members',
        ),
      const SplitNavItem(
        icon: Icons.fitness_center_outlined,
        activeIcon: Icons.fitness_center,
        label: 'Classes',
      ),
    ];

    final titles = <String>[
      'Dashboard',
      if (canMarkAttendance) 'Attendance',
      if (canViewMembers) 'Members',
      'Classes',
      'More',
    ];

    final safeIndex = _tabIndex.clamp(0, pages.length - 1);
    final glassTheme = LiquidGlassTheme.of(context);

    return Scaffold(
      extendBody: true,
      backgroundColor: glassTheme.pageBg,
      // Dashboard renders its own liquid-glass header; other tabs keep titles.
      appBar: safeIndex == 0
          ? null
          : AppBar(
              title: Text(titles[safeIndex]),
              actions: [
                IconButton(
                  tooltip: 'Log out',
                  onPressed: widget.onLogout,
                  icon: const Icon(Icons.logout),
                ),
              ],
            ),
      body: AmbientBackground(
        theme: glassTheme,
        child: IndexedStack(index: safeIndex, children: pages),
      ),
      bottomNavigationBar: FloatingSplitGlassNavBar(
        currentIndex: safeIndex,
        primaryItems: staffNavItems,
        moreItem: const SplitNavItem(
          icon: Icons.more_horiz_outlined,
          activeIcon: Icons.more_horiz,
          label: 'More',
        ),
        onTap: (i) => setState(() => _tabIndex = i),
      ),
    );
  }
}
