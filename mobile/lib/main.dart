import 'package:flutter/material.dart';
import 'package:thanzi_gym/api/api_client.dart';
import 'package:thanzi_gym/services/auth_service.dart';
import 'package:thanzi_gym/ui/login_page.dart';
import 'package:thanzi_gym/ui/member_dashboard_page.dart';
import 'package:thanzi_gym/ui/staff_attendance_page.dart';

void main() {
  runApp(const ThanziGymApp());
}

class ThanziGymApp extends StatelessWidget {
  const ThanziGymApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Thanzi Gym',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: Colors.teal),
        useMaterial3: true,
      ),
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

  @override
  void initState() {
    super.initState();
    _sessionFuture = _authService.restoreSession();
  }

  void _onLoggedIn(UserSession session) {
    setState(() {
      _sessionFuture = Future.value(session);
    });
  }

  Future<void> _logout() async {
    await _authService.logout();
    if (!mounted) return;
    setState(() {
      _sessionFuture = Future.value(null);
    });
  }

  @override
  Widget build(BuildContext context) {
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

        return HomeShell(
          session: session,
          apiClient: _authService.apiClient,
          onLogout: _logout,
        );
      },
    );
  }
}

class HomeShell extends StatelessWidget {
  const HomeShell({
    super.key,
    required this.session,
    required this.apiClient,
    required this.onLogout,
  });

  final UserSession session;
  final ApiClient apiClient;
  final Future<void> Function() onLogout;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Thanzi Gym'),
        actions: [
          IconButton(
            tooltip: 'Log out',
            onPressed: onLogout,
            icon: const Icon(Icons.logout),
          ),
        ],
      ),
      body: session.isMember
          ? MemberDashboardPage(apiClient: apiClient)
          : StaffAttendancePage(apiClient: apiClient),
    );
  }
}
