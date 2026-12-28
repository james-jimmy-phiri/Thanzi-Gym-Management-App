import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:thanzi_gym/api/api_client.dart';
import 'package:thanzi_gym/services/auth_service.dart';
import 'package:thanzi_gym/ui/glass_ui.dart';

class LoginPage extends StatefulWidget {
  const LoginPage({super.key, required this.authService, required this.onLoggedIn});

  final AuthService authService;
  final ValueChanged<UserSession> onLoggedIn;

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage>
    with SingleTickerProviderStateMixin {
  final TextEditingController _emailController = TextEditingController();
  final TextEditingController _passwordController = TextEditingController();
  final FocusNode _emailFocus = FocusNode();
  final FocusNode _passwordFocus = FocusNode();

  bool _obscurePassword = true;
  bool _rememberMe = true;
  bool _ctaPressed = false;
  bool _loading = false;
  String? _error;

  static const _rememberEmailKey = 'login_remember_email';

  late final AnimationController _sheetController;
  late final Animation<Offset> _sheetSlide;
  late final Animation<double> _sheetFade;

  @override
  void initState() {
    super.initState();
    _emailFocus.addListener(() => setState(() {}));
    _passwordFocus.addListener(() => setState(() {}));

    _sheetController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 620),
    );

    _sheetSlide = Tween<Offset>(
      begin: const Offset(0, 0.16),
      end: Offset.zero,
    ).animate(CurvedAnimation(parent: _sheetController, curve: Curves.easeOutQuart));

    _sheetFade = CurvedAnimation(parent: _sheetController, curve: Curves.easeOut);
    _sheetController.forward();

    _restoreRememberedEmail();
  }

  Future<void> _restoreRememberedEmail() async {
    final prefs = await SharedPreferences.getInstance();
    final saved = prefs.getString(_rememberEmailKey);
    if (saved != null && saved.isNotEmpty && mounted) {
      setState(() => _emailController.text = saved);
    }
  }

  @override
  void dispose() {
    _sheetController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    _emailFocus.dispose();
    _passwordFocus.dispose();
    super.dispose();
  }

  Future<void> _handleSignIn() async {
    HapticFeedback.mediumImpact();
    FocusScope.of(context).unfocus();

    final email = _emailController.text.trim();
    final password = _passwordController.text;
    if (email.isEmpty || password.isEmpty) {
      setState(() => _error = 'Please enter your email and password.');
      return;
    }

    setState(() {
      _loading = true;
      _error = null;
    });

    try {
      final session = await widget.authService.login(email, password);
      final prefs = await SharedPreferences.getInstance();
      if (_rememberMe) {
        await prefs.setString(_rememberEmailKey, email);
      } else {
        await prefs.remove(_rememberEmailKey);
      }
      widget.onLoggedIn(session);
    } on ApiException catch (error) {
      setState(() => _error = error.message);
    } catch (error) {
      setState(() => _error = 'Could not connect to ${ApiClient.baseUrl}: $error');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _continueAsGuest() {
    HapticFeedback.selectionClick();
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Guest mode is coming soon.')),
    );
  }

  Future<void> _editServerUrl() async {
    final ctrl = TextEditingController(text: ApiClient.origin);
    final saved = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Server address'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Enter your computer\'s Wi-Fi IP and port (e.g. 192.168.1.167:8000).',
              style: TextStyle(fontSize: 12.5),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: ctrl,
              keyboardType: TextInputType.url,
              decoration: const InputDecoration(
                hintText: 'http://192.168.1.167:8000',
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, ''),
            child: const Text('Reset default'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, ctrl.text),
            child: const Text('Save'),
          ),
        ],
      ),
    );
    ctrl.dispose();
    if (saved == null || !mounted) return;
    await ApiClient.setBaseUrl(saved);
    if (!mounted) return;
    setState(() => _error = null);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Server set to ${ApiClient.origin}')),
    );
  }

  @override
  Widget build(BuildContext context) {
    final bool isDark = MediaQuery.platformBrightnessOf(context) == Brightness.dark;

    final Color accentFill = isDark ? const Color(0xFFDDFB21) : const Color(0xFF8CEB17);
    final Color linkAccent = isDark ? const Color(0xFFDDFB21) : const Color(0xFF2B7A0B);
    final Color textPrimary = isDark ? Colors.white : const Color(0xFF111318);
    final Color textSecondary =
        isDark ? const Color(0xFFA0A6B2) : const Color(0xFF5A6270);

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
        backgroundColor: isDark ? const Color(0xFF0B0B0D) : const Color(0xFFF3F6F9),
        resizeToAvoidBottomInset: true,
        body: Stack(
          fit: StackFit.expand,
          children: [
            // 1. Top Hero Athlete Background
            Positioned(
              top: 0,
              left: 0,
              right: 0,
              height: MediaQuery.of(context).size.height * 0.64,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Image.asset(
                    'assets/images/download (3).jpg',
                    fit: BoxFit.cover,
                    alignment: const Alignment(0, -0.55),
                  ),
                  DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        stops: const [0.0, 0.45, 0.84, 1.0],
                        colors: isDark
                            ? [
                                Colors.black.withValues(alpha: 0.55),
                                Colors.transparent,
                                const Color(0xFF0B0B0D).withValues(alpha: 0.75),
                                const Color(0xFF0B0B0D),
                              ]
                            : [
                                Colors.black.withValues(alpha: 0.50),
                                Colors.transparent,
                                const Color(0xFFF3F6F9).withValues(alpha: 0.70),
                                const Color(0xFFF3F6F9),
                              ],
                      ),
                    ),
                  ),
                ],
              ),
            ),

            // Subtle ambient lime orb behind the glass sheet (light mode)
            if (!isDark)
              Positioned(
                bottom: 40,
                right: -50,
                child: Container(
                  width: 240,
                  height: 240,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: RadialGradient(
                      colors: [
                        const Color(0xFFB7F96B).withValues(alpha: 0.45),
                        Colors.transparent,
                      ],
                    ),
                  ),
                ),
              ),

            // 2. Top-Left Brand Header
            Positioned(
              top: MediaQuery.of(context).padding.top + 14,
              left: 22,
              child: Row(
                children: [
                  ClipRRect(
                    borderRadius: BorderRadius.circular(11),
                    child: Image.asset(
                      'assets/images/logo.png',
                      width: 38,
                      height: 38,
                      fit: BoxFit.cover,
                    ),
                  ),
                  const SizedBox(width: 10),
                  const Text(
                    'Aerobics & Fitness Center',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 17,
                      fontWeight: FontWeight.w800,
                      letterSpacing: -0.3,
                    ),
                  ),
                ],
              ),
            ),

            // 3. Frosted Glass Bottom Sheet Card
            Align(
              alignment: Alignment.bottomCenter,
              child: SingleChildScrollView(
                physics: const BouncingScrollPhysics(),
                child: FadeTransition(
                  opacity: _sheetFade,
                  child: SlideTransition(
                    position: _sheetSlide,
                    child: Padding(
                      padding: EdgeInsets.fromLTRB(
                        14,
                        0,
                        14,
                        MediaQuery.of(context).padding.bottom + 14,
                      ),
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(36),
                        child: BackdropFilter(
                          filter: ImageFilter.blur(
                            sigmaX: isDark ? 22 : 30,
                            sigmaY: isDark ? 22 : 30,
                          ),
                          child: Container(
                            width: double.infinity,
                            padding: const EdgeInsets.fromLTRB(24, 16, 24, 26),
                            decoration: BoxDecoration(
                              gradient: isDark
                                  ? LinearGradient(
                                      begin: Alignment.topLeft,
                                      end: Alignment.bottomRight,
                                      colors: [
                                        const Color(0xFF1A1C22).withValues(alpha: 0.84),
                                        const Color(0xFF111216).withValues(alpha: 0.94),
                                      ],
                                    )
                                  : LinearGradient(
                                      begin: Alignment.topLeft,
                                      end: Alignment.bottomRight,
                                      colors: [
                                        Colors.white.withValues(alpha: 0.82),
                                        Colors.white.withValues(alpha: 0.62),
                                      ],
                                    ),
                              borderRadius: BorderRadius.circular(36),
                              border: Border.all(
                                color: isDark
                                    ? accentFill.withValues(alpha: 0.28)
                                    : Colors.white.withValues(alpha: 0.95),
                                width: 1.4,
                              ),
                              boxShadow: [
                                BoxShadow(
                                  color: isDark
                                      ? Colors.black.withValues(alpha: 0.55)
                                      : const Color(0xFF0F172A).withValues(alpha: 0.10),
                                  blurRadius: 34,
                                  offset: const Offset(0, -6),
                                ),
                              ],
                            ),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                // Top handle pill
                                Container(
                                  width: 54,
                                  height: 5,
                                  decoration: BoxDecoration(
                                    color: accentFill,
                                    borderRadius: BorderRadius.circular(10),
                                    boxShadow: [
                                      BoxShadow(
                                        color: accentFill.withValues(alpha: 0.45),
                                        blurRadius: 10,
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(height: 22),

                                Text(
                                  'Welcome Back!',
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    color: textPrimary,
                                    fontSize: 28,
                                    fontWeight: FontWeight.w800,
                                    letterSpacing: -0.5,
                                  ),
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  'Sign in to continue your\nfitness journey',
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    color: textSecondary,
                                    fontSize: 14.5,
                                    height: 1.42,
                                  ),
                                ),
                                const SizedBox(height: 24),

                                if (_error != null) ...[
                                  Container(
                                    width: double.infinity,
                                    margin: const EdgeInsets.only(bottom: 14),
                                    padding: const EdgeInsets.symmetric(
                                        horizontal: 14, vertical: 10),
                                    decoration: BoxDecoration(
                                      color: isDark
                                          ? const Color(0xFF3A1D1D)
                                          : const Color(0xFFFEE2E2),
                                      borderRadius: BorderRadius.circular(14),
                                      border: Border.all(
                                        color: isDark
                                            ? const Color(0xFF7F1D1D)
                                            : const Color(0xFFFECACA),
                                      ),
                                    ),
                                    child: Text(
                                      _error!,
                                      style: TextStyle(
                                        color: isDark
                                            ? const Color(0xFFFCA5A5)
                                            : const Color(0xFFB91C1C),
                                        fontSize: 13,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                  ),
                                ],

                                // Email capsule input
                                _buildGlassInputField(
                                  isDark: isDark,
                                  controller: _emailController,
                                  focusNode: _emailFocus,
                                  hintText: 'Email Address',
                                  prefixIcon: Icons.mail_outline_rounded,
                                  accentFill: accentFill,
                                  textPrimary: textPrimary,
                                  textSecondary: textSecondary,
                                  keyboardType: TextInputType.emailAddress,
                                ),
                                const SizedBox(height: 14),

                                // Password capsule input
                                _buildGlassInputField(
                                  isDark: isDark,
                                  controller: _passwordController,
                                  focusNode: _passwordFocus,
                                  hintText: 'Password',
                                  prefixIcon: Icons.lock_outline_rounded,
                                  accentFill: accentFill,
                                  textPrimary: textPrimary,
                                  textSecondary: textSecondary,
                                  obscureText: _obscurePassword,
                                  suffixIcon: IconButton(
                                    onPressed: () {
                                      HapticFeedback.selectionClick();
                                      setState(() => _obscurePassword = !_obscurePassword);
                                    },
                                    icon: Icon(
                                      _obscurePassword
                                          ? Icons.visibility_outlined
                                          : Icons.visibility_off_outlined,
                                      color: textSecondary,
                                      size: 20,
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 16),

                                // Forgot Password & Remember Me row
                                Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    GestureDetector(
                                      onTap: () {
                                        HapticFeedback.selectionClick();
                                        ScaffoldMessenger.of(context).showSnackBar(
                                          const SnackBar(
                                            content: Text(
                                                'Use the password reset link sent to your email, or ask the front desk to reset it.'),
                                          ),
                                        );
                                      },
                                      child: Text(
                                        'Forgot Password?',
                                        style: TextStyle(
                                          color: textSecondary,
                                          fontSize: 13,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ),
                                    GestureDetector(
                                      onTap: () {
                                        HapticFeedback.selectionClick();
                                        setState(() => _rememberMe = !_rememberMe);
                                      },
                                      child: Row(
                                        children: [
                                          Text(
                                            'Remember me',
                                            style: TextStyle(
                                              color: textSecondary,
                                              fontSize: 13,
                                              fontWeight: FontWeight.w600,
                                            ),
                                          ),
                                          const SizedBox(width: 8),
                                          AnimatedContainer(
                                            duration: const Duration(milliseconds: 200),
                                            width: 20,
                                            height: 20,
                                            decoration: BoxDecoration(
                                              color: _rememberMe
                                                  ? accentFill
                                                  : Colors.transparent,
                                              borderRadius: BorderRadius.circular(6),
                                              border: Border.all(
                                                color: _rememberMe
                                                    ? accentFill
                                                    : textSecondary.withValues(alpha: 0.5),
                                                width: 1.5,
                                              ),
                                            ),
                                            child: _rememberMe
                                                ? const Icon(
                                                    Icons.check_rounded,
                                                    size: 14,
                                                    color: Color(0xFF111111),
                                                  )
                                                : null,
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 24),

                                // SIGN IN CTA
                                GestureDetector(
                                  onTapDown: (_) => setState(() => _ctaPressed = true),
                                  onTapUp: (_) {
                                    setState(() => _ctaPressed = false);
                                    _handleSignIn();
                                  },
                                  onTapCancel: () => setState(() => _ctaPressed = false),
                                  child: AnimatedScale(
                                    scale: _ctaPressed ? 0.968 : 1.0,
                                    duration:
                                        Duration(milliseconds: _ctaPressed ? 95 : 260),
                                    curve:
                                        _ctaPressed ? Curves.easeOut : Curves.elasticOut,
                                    child: Container(
                                      height: 64,
                                      width: double.infinity,
                                      padding: const EdgeInsets.only(left: 24, right: 8),
                                      decoration: BoxDecoration(
                                        color: isDark
                                            ? const Color(0xFF1E2028).withValues(alpha: 0.95)
                                            : Colors.white.withValues(alpha: 0.88),
                                        borderRadius: BorderRadius.circular(40),
                                        border: Border.all(
                                          color: isDark
                                              ? Colors.white.withValues(alpha: 0.12)
                                              : Colors.white,
                                          width: 1.4,
                                        ),
                                        boxShadow: [
                                          BoxShadow(
                                            color: isDark
                                                ? Colors.black.withValues(alpha: 0.35)
                                                : const Color(0xFF0F172A)
                                                    .withValues(alpha: 0.08),
                                            blurRadius: 20,
                                            offset: const Offset(0, 8),
                                          ),
                                        ],
                                      ),
                                      child: Stack(
                                        alignment: Alignment.center,
                                        children: [
                                          _loading
                                              ? const SizedBox(
                                                  width: 22,
                                                  height: 22,
                                                  child: CircularProgressIndicator(
                                                    strokeWidth: 2.4,
                                                    color: Color(0xFF111111),
                                                  ),
                                                )
                                              : Text(
                                                  'SIGN IN',
                                                  style: TextStyle(
                                                    color: textPrimary,
                                                    fontSize: 16,
                                                    fontWeight: FontWeight.w800,
                                                    letterSpacing: 0.8,
                                                  ),
                                                ),
                                          Align(
                                            alignment: Alignment.centerRight,
                                            child: Container(
                                              width: 48,
                                              height: 48,
                                              decoration: BoxDecoration(
                                                color: accentFill,
                                                shape: BoxShape.circle,
                                                boxShadow: [
                                                  BoxShadow(
                                                    color: accentFill.withValues(alpha: 0.38),
                                                    blurRadius: 12,
                                                    offset: const Offset(0, 4),
                                                  ),
                                                ],
                                              ),
                                              child: Icon(
                                                _loading
                                                    ? Icons.hourglass_top_rounded
                                                    : Icons.arrow_forward_rounded,
                                                color: const Color(0xFF111111),
                                                size: 22,
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 20),

                                // Guest sign-in placeholder
                                Row(
                                  mainAxisAlignment: MainAxisAlignment.center,
                                  children: [
                                    Text(
                                      'New here? ',
                                      style: TextStyle(
                                        color: textSecondary,
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w500,
                                      ),
                                    ),
                                    GestureDetector(
                                      onTap: _continueAsGuest,
                                      child: Text(
                                        'Continue as Guest',
                                        style: TextStyle(
                                          color: linkAccent,
                                          fontSize: 13.5,
                                          fontWeight: FontWeight.w800,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 10),
                                GestureDetector(
                                  onTap: _editServerUrl,
                                  child: Text(
                                    'Server: ${ApiClient.origin} · Change',
                                    style: TextStyle(
                                      color: textSecondary,
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w600,
                                      decoration: TextDecoration.underline,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildGlassInputField({
    required bool isDark,
    required TextEditingController controller,
    required FocusNode focusNode,
    required String hintText,
    required IconData prefixIcon,
    required Color accentFill,
    required Color textPrimary,
    required Color textSecondary,
    bool obscureText = false,
    TextInputType keyboardType = TextInputType.text,
    Widget? suffixIcon,
  }) {
    final bool hasFocus = focusNode.hasFocus;

    return AnimatedContainer(
      duration: const Duration(milliseconds: 220),
      height: 58,
      padding: const EdgeInsets.symmetric(horizontal: 18),
      decoration: BoxDecoration(
        color: isDark
            ? const Color(0xFF15171C).withValues(alpha: 0.85)
            : Colors.white.withValues(alpha: 0.76),
        borderRadius: BorderRadius.circular(32),
        border: Border.all(
          color: hasFocus
              ? accentFill
              : (isDark
                  ? Colors.white.withValues(alpha: 0.12)
                  : Colors.white.withValues(alpha: 0.95)),
          width: hasFocus ? 1.7 : 1.2,
        ),
        boxShadow: hasFocus
            ? [
                BoxShadow(
                  color: accentFill.withValues(alpha: 0.18),
                  blurRadius: 14,
                  offset: const Offset(0, 4),
                ),
              ]
            : (isDark
                ? []
                : [
                    BoxShadow(
                      color: const Color(0xFF0F172A).withValues(alpha: 0.04),
                      blurRadius: 12,
                      offset: const Offset(0, 4),
                    ),
                  ]),
      ),
      child: Row(
        children: [
          Icon(
            prefixIcon,
            color: hasFocus ? (isDark ? accentFill : const Color(0xFF2B7A0B)) : textSecondary,
            size: 21,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: TextField(
              controller: controller,
              focusNode: focusNode,
              obscureText: obscureText,
              keyboardType: keyboardType,
              style: TextStyle(
                color: textPrimary,
                fontSize: 15,
                fontWeight: FontWeight.w600,
              ),
              decoration: glassInputCollapseDecoration(
                hintText: hintText,
                hintStyle: TextStyle(
                  color: textSecondary,
                  fontSize: 14.5,
                  fontWeight: FontWeight.w500,
                ),
              ),
              onSubmitted: (_) => _handleSignIn(),
            ),
          ),
          ?suffixIcon,
        ],
      ),
    );
  }
}
