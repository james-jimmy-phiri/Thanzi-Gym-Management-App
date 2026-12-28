import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:thanzi_gym/api/api_client.dart';
import 'package:thanzi_gym/services/auth_service.dart';
import 'package:thanzi_gym/ui/change_password_page.dart';
import 'package:thanzi_gym/ui/glass_ui.dart';

/// Liquid-glass staff profile: avatar upload, editable name/phone,
/// role & member info, password change and logout.
class StaffProfilePage extends StatefulWidget {
  const StaffProfilePage({
    super.key,
    required this.apiClient,
    required this.session,
    required this.onLogout,
    this.onChanged,
  });

  final ApiClient apiClient;
  final UserSession session;
  final Future<void> Function() onLogout;
  final Future<void> Function()? onChanged;

  @override
  State<StaffProfilePage> createState() => _StaffProfilePageState();
}

class _StaffProfilePageState extends State<StaffProfilePage> {
  final _nameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _picker = ImagePicker();

  Map<String, dynamic>? _user;
  bool _loading = true;
  bool _saving = false;
  bool _uploading = false;
  String? _error;
  String? _savedMessage;

  @override
  void initState() {
    super.initState();
    _nameCtrl.text = widget.session.name;
    _phoneCtrl.text = widget.session.phone ?? '';
    _emailCtrl.text = widget.session.email;
    _load();
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    _emailCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final res = await widget.apiClient.get('/account/profile');
      final user = res['user'];
      if (!mounted) return;
      setState(() {
        _user = user is Map<String, dynamic> ? user : null;
        _nameCtrl.text = _user?['name']?.toString() ?? widget.session.name;
        _phoneCtrl.text = _user?['phone']?.toString() ?? '';
        _emailCtrl.text = _user?['email']?.toString() ?? widget.session.email;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = e.toString();
      });
    }
  }

  String? get _avatarUrl {
    final raw = _user?['avatar_url']?.toString() ?? widget.session.avatarUrl;
    if (raw == null || raw.isEmpty) return null;
    return widget.apiClient.resolveUrl(raw);
  }

  Future<void> _pickAndUpload() async {
    if (_uploading) return;
    final source = await showModalBottomSheet<ImageSource>(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (ctx) {
        final isDark = Theme.of(ctx).brightness == Brightness.dark;
        return Container(
          margin: const EdgeInsets.all(16),
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: isDark ? const Color(0xFF15171C) : Colors.white,
            borderRadius: BorderRadius.circular(24),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ListTile(
                leading: const Icon(Icons.photo_camera_outlined),
                title: const Text('Take photo'),
                onTap: () => Navigator.pop(ctx, ImageSource.camera),
              ),
              ListTile(
                leading: const Icon(Icons.photo_library_outlined),
                title: const Text('Choose from gallery'),
                onTap: () => Navigator.pop(ctx, ImageSource.gallery),
              ),
            ],
          ),
        );
      },
    );
    if (source == null || !mounted) return;

    try {
      final picked = await _picker.pickImage(
        source: source,
        maxWidth: 1024,
        maxHeight: 1024,
        imageQuality: 85,
      );
      if (picked == null || !mounted) return;

      setState(() => _uploading = true);
      final res = await widget.apiClient.upload('/account/avatar', picked.path);
      final user = res['user'];
      if (!mounted) return;
      setState(() {
        _uploading = false;
        if (user is Map<String, dynamic>) _user = user;
      });
      await widget.onChanged?.call();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _uploading = false;
        _error = e.toString();
      });
    }
  }

  Future<void> _save() async {
    if (_saving) return;
    setState(() {
      _saving = true;
      _error = null;
      _savedMessage = null;
    });
    try {
      final res = await widget.apiClient.put('/account/profile', {
        'name': _nameCtrl.text.trim(),
        'phone': _phoneCtrl.text.trim().isEmpty ? null : _phoneCtrl.text.trim(),
      });
      final user = res['user'];
      if (!mounted) return;
      setState(() {
        _saving = false;
        if (user is Map<String, dynamic>) _user = user;
        _savedMessage = 'Profile saved.';
      });
      await widget.onChanged?.call();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = e.toString();
      });
    }
  }

  void _openChangePassword() {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => ChangePasswordPage(
          authService: AuthService(widget.apiClient),
          onDone: () => Navigator.of(context).pop(),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = MediaQuery.platformBrightnessOf(context) == Brightness.dark;
    final pageBg = isDark ? const Color(0xFF0A0D10) : const Color(0xFFF3F6F4);
    final textPrimary = isDark ? Colors.white : const Color(0xFF171A1F);
    final textSecondary =
        isDark ? const Color(0xFF9AA3AE) : const Color(0xFF636B75);
    final cardBorder = isDark
        ? Colors.white.withValues(alpha: 0.14)
        : Colors.white.withValues(alpha: 0.92);
    final cardGradient = isDark
        ? [
            Colors.white.withValues(alpha: 0.09),
            Colors.white.withValues(alpha: 0.04),
          ]
        : [
            Colors.white.withValues(alpha: 0.78),
            Colors.white.withValues(alpha: 0.50),
          ];
    final lime = isDark ? const Color(0xFFD7FA1E) : const Color(0xFFB5EE1A);

    Widget glassCard({required Widget child, EdgeInsets? padding}) {
      return Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(26),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: isDark ? 0.30 : 0.05),
              blurRadius: 20,
              offset: const Offset(0, 8),
            ),
          ],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(26),
          child: BackdropFilter(
            filter: ImageFilter.blur(sigmaX: 20, sigmaY: 20),
            child: Container(
              width: double.infinity,
              padding: padding ?? const EdgeInsets.all(18),
              decoration: BoxDecoration(
                gradient: LinearGradient(colors: cardGradient),
                borderRadius: BorderRadius.circular(26),
                border: Border.all(color: cardBorder, width: 1.2),
              ),
              child: child,
            ),
          ),
        ),
      );
    }

    final roles = (_user?['roles'] as List?)?.whereType<String>().toList() ??
        widget.session.roles;
    final roleLabel = _roleLabel(widget.session.roleProfile);
    final member = _user?['member'] is Map<String, dynamic>
        ? _user!['member'] as Map<String, dynamic>
        : null;

    return Scaffold(
      backgroundColor: pageBg,
      body: Stack(
        children: [
          Positioned(
            top: -60,
            left: -50,
            child: _orb(260,
                isDark
                    ? const Color(0xFF14532D).withValues(alpha: 0.30)
                    : const Color(0xFFD9F99D).withValues(alpha: 0.65)),
          ),
          Positioned(
            top: 120,
            right: -70,
            child: _orb(280,
                isDark
                    ? const Color(0xFF115E59).withValues(alpha: 0.28)
                    : const Color(0xFFCCFBF1).withValues(alpha: 0.65)),
          ),
          SafeArea(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : ListView(
                    physics: const BouncingScrollPhysics(),
                    padding: const EdgeInsets.fromLTRB(20, 8, 20, 40),
                    children: [
                      Row(
                        children: [
                          IconButton(
                            onPressed: () => Navigator.of(context).pop(),
                            icon: Icon(Icons.arrow_back_ios_new_rounded,
                                color: textPrimary, size: 20),
                          ),
                          const SizedBox(width: 4),
                          Text(
                            'My Profile',
                            style: TextStyle(
                              color: textPrimary,
                              fontSize: 22,
                              fontWeight: FontWeight.w800,
                              letterSpacing: -0.4,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),
                      // Avatar card
                      glassCard(
                        child: Column(
                          children: [
                            GestureDetector(
                              onTap: _pickAndUpload,
                              child: Stack(
                                clipBehavior: Clip.none,
                                children: [
                                  Container(
                                    width: 104,
                                    height: 104,
                                    decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      gradient: LinearGradient(
                                        colors: isDark
                                            ? [
                                                const Color(0xFF2D3748),
                                                const Color(0xFF1A202C)
                                              ]
                                            : [
                                                Colors.white,
                                                const Color(0xFFE2E8F0)
                                              ],
                                      ),
                                      border: Border.all(
                                          color: cardBorder, width: 2.5),
                                      boxShadow: [
                                        BoxShadow(
                                          color: Colors.black
                                              .withValues(alpha: 0.10),
                                          blurRadius: 16,
                                          offset: const Offset(0, 6),
                                        ),
                                      ],
                                    ),
                                    child: _avatarUrl != null
                                        ? ClipOval(
                                            child: Image.network(
                                              _avatarUrl!,
                                              fit: BoxFit.cover,
                                              errorBuilder: (_, _, _) =>
                                                  _avatarFallback(
                                                      textPrimary),
                                            ),
                                          )
                                        : _avatarFallback(textPrimary),
                                  ),
                                  Positioned(
                                    bottom: 0,
                                    right: 0,
                                    child: Container(
                                      width: 36,
                                      height: 36,
                                      decoration: BoxDecoration(
                                        shape: BoxShape.circle,
                                        color: lime,
                                        border: Border.all(
                                            color: isDark
                                                ? const Color(0xFF0A0D10)
                                                : Colors.white,
                                            width: 2.5),
                                      ),
                                      child: _uploading
                                          ? const Padding(
                                              padding: EdgeInsets.all(8),
                                              child:
                                                  CircularProgressIndicator(
                                                strokeWidth: 2,
                                                color: Color(0xFF111317),
                                              ),
                                            )
                                          : const Icon(
                                              Icons.photo_camera_rounded,
                                              size: 17,
                                              color: Color(0xFF111317),
                                            ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 14),
                            Text(
                              _user?['name']?.toString() ?? widget.session.name,
                              style: TextStyle(
                                color: textPrimary,
                                fontSize: 21,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Wrap(
                              spacing: 6,
                              runSpacing: 6,
                              alignment: WrapAlignment.center,
                              children: [
                                _chip(lime, roleLabel),
                                if (roles.length > 1)
                                  _chip(
                                    textSecondary,
                                    roles.skip(1).join(' · '),
                                  ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),

                      if (_error != null) ...[
                        _messageCard(
                          glassCard,
                          icon: Icons.error_outline,
                          color: const Color(0xFFEF4444),
                          text: _error!,
                        ),
                        const SizedBox(height: 16),
                      ],
                      if (_savedMessage != null) ...[
                        _messageCard(
                          glassCard,
                          icon: Icons.check_circle_outline,
                          color: const Color(0xFF22C55E),
                          text: _savedMessage!,
                        ),
                        const SizedBox(height: 16),
                      ],

                      // Editable details
                      glassCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            _sectionLabel('Personal details', textSecondary),
                            const SizedBox(height: 12),
                            _field(
                              isDark: isDark,
                              cardBorder: cardBorder,
                              lime: lime,
                              textPrimary: textPrimary,
                              textSecondary: textSecondary,
                              controller: _nameCtrl,
                              label: 'Full name',
                              icon: Icons.person_outline_rounded,
                              keyboardType: TextInputType.name,
                            ),
                            const SizedBox(height: 10),
                            _field(
                              isDark: isDark,
                              cardBorder: cardBorder,
                              lime: lime,
                              textPrimary: textPrimary,
                              textSecondary: textSecondary,
                              controller: _phoneCtrl,
                              label: 'Phone number',
                              icon: Icons.phone_outlined,
                              keyboardType: TextInputType.phone,
                            ),
                            const SizedBox(height: 10),
                            IgnorePointer(
                              child: _field(
                                isDark: isDark,
                                cardBorder: cardBorder,
                                lime: lime,
                                textPrimary: textPrimary,
                                textSecondary: textSecondary,
                                controller: _emailCtrl,
                                label: 'Email (sign-in)',
                                icon: Icons.mail_outline_rounded,
                                enabled: false,
                              ),
                            ),
                            const SizedBox(height: 14),
                            SizedBox(
                              width: double.infinity,
                              height: 50,
                              child: ElevatedButton(
                                onPressed: _saving ? null : _save,
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: lime,
                                  foregroundColor: const Color(0xFF111317),
                                  disabledBackgroundColor:
                                      lime.withValues(alpha: 0.5),
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(26),
                                  ),
                                  elevation: 0,
                                ),
                                child: _saving
                                    ? const SizedBox(
                                        width: 20,
                                        height: 20,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2.4,
                                          color: Color(0xFF111317),
                                        ),
                                      )
                                    : const Text('Save changes',
                                        style: TextStyle(
                                            fontSize: 15,
                                            fontWeight: FontWeight.w800)),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),

                      // Member info (staff who are also members)
                      if (member != null)
                        glassCard(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              _sectionLabel('Membership', textSecondary),
                              const SizedBox(height: 12),
                              _infoRow('Member ID',
                                  member['member_number']?.toString() ?? '—'),
                              _infoRow('Status',
                                  member['status']?.toString() ?? '—'),
                              _infoRow(
                                'QR token',
                                (member['qr_token']?.toString() ?? '—')
                                    .replaceAll(RegExp(r'.(?=.{4})'), '•'),
                              ),
                            ],
                          ),
                        ),
                      if (member != null) const SizedBox(height: 16),

                      // Actions
                      glassCard(
                        padding: EdgeInsets.zero,
                        child: Column(
                          children: [
                            _actionTile(
                              icon: Icons.lock_reset_rounded,
                              color: const Color(0xFF8B5CF6),
                              title: 'Change password',
                              subtitle: 'Update your sign-in password',
                              onTap: _openChangePassword,
                              textPrimary: textPrimary,
                              textSecondary: textSecondary,
                              cardBorder: cardBorder,
                            ),
                            Divider(
                                height: 1,
                                color: cardBorder,
                                indent: 60,
                                endIndent: 16),
                            _actionTile(
                              icon: Icons.logout_rounded,
                              color: const Color(0xFFEF4444),
                              title: 'Log out',
                              subtitle: 'Sign out of this device',
                              onTap: () => widget.onLogout(),
                              textPrimary: textPrimary,
                              textSecondary: textSecondary,
                              cardBorder: cardBorder,
                              danger: true,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
          ),
        ],
      ),
    );
  }

  Widget _avatarFallback(Color textPrimary) {
    final name = (_user?['name']?.toString() ?? widget.session.name);
    return Center(
      child: Text(
        name.isNotEmpty ? name[0].toUpperCase() : '?',
        style: TextStyle(
          color: textPrimary.withValues(alpha: 0.6),
          fontSize: 38,
          fontWeight: FontWeight.w800,
        ),
      ),
    );
  }

  Widget _chip(Color color, String label) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.18),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: color,
          fontSize: 12,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }

  Widget _sectionLabel(String text, Color color) => Text(
        text.toUpperCase(),
        style: TextStyle(
          color: color,
          fontSize: 11,
          fontWeight: FontWeight.w800,
          letterSpacing: 0.8,
        ),
      );

  Widget _infoRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: TextStyle(color: textSecondaryOf(), fontSize: 13)),
          Flexible(
            child: Text(
              value,
              textAlign: TextAlign.right,
              style: TextStyle(
                color: textPrimaryOf(),
                fontSize: 13.5,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
  }

  // Helpers that read the build-scope colors via closure isn't possible in
  // instance methods, so these resolve from context brightness.
  Color textPrimaryOf() => Theme.of(context).brightness == Brightness.dark
      ? Colors.white
      : const Color(0xFF171A1F);
  Color textSecondaryOf() => Theme.of(context).brightness == Brightness.dark
      ? const Color(0xFF9AA3AE)
      : const Color(0xFF636B75);

  Widget _messageCard(
    Widget Function({required Widget child, EdgeInsets? padding}) glassCard, {
    required IconData icon,
    required Color color,
    required String text,
  }) {
    return glassCard(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      child: Row(
        children: [
          Icon(icon, color: color, size: 20),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              text,
              style: TextStyle(
                color: textPrimaryOf(),
                fontSize: 13.5,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _field({
    required bool isDark,
    required Color cardBorder,
    required Color lime,
    required Color textPrimary,
    required Color textSecondary,
    required TextEditingController controller,
    required String label,
    required IconData icon,
    TextInputType? keyboardType,
    bool enabled = true,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(left: 6, bottom: 6),
          child: Text(
            label,
            style: TextStyle(
              color: textSecondary,
              fontSize: 12,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
        Container(
          height: 52,
          padding: const EdgeInsets.symmetric(horizontal: 16),
          decoration: BoxDecoration(
            color: isDark
                ? const Color(0xFF15171C).withValues(alpha: 0.6)
                : Colors.white.withValues(alpha: 0.65),
            borderRadius: BorderRadius.circular(28),
            border: Border.all(color: cardBorder),
          ),
          child: Row(
            children: [
              Icon(icon, color: textSecondary, size: 20),
              const SizedBox(width: 10),
              Expanded(
                child: TextField(
                  controller: controller,
                  keyboardType: keyboardType,
                  enabled: enabled,
                  style: TextStyle(
                    color: enabled ? textPrimary : textSecondary,
                    fontSize: 14.5,
                    fontWeight: FontWeight.w600,
                  ),
                  decoration: glassInputCollapseDecoration(),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _actionTile({
    required IconData icon,
    required Color color,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
    required Color textPrimary,
    required Color textSecondary,
    required Color cardBorder,
    bool danger = false,
  }) {
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
        child: Row(
          children: [
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: color.withValues(alpha: 0.16),
              ),
              child: Icon(icon, size: 20, color: color),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: TextStyle(
                      color: danger ? const Color(0xFFEF4444) : textPrimary,
                      fontSize: 14.5,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  Text(
                    subtitle,
                    style: TextStyle(color: textSecondary, fontSize: 12),
                  ),
                ],
              ),
            ),
            Icon(Icons.chevron_right_rounded,
                color: textSecondary, size: 22),
          ],
        ),
      ),
    );
  }

  Widget _orb(double size, Color color) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: RadialGradient(
          colors: [color, color.withValues(alpha: 0.0)],
        ),
      ),
    );
  }

  String _roleLabel(String profile) => switch (profile) {
        'owner' => 'Owner',
        'manager' => 'Manager',
        'reception' => 'Front desk',
        'trainer' => 'Trainer',
        'cashier' => 'Accounts',
        'member' => 'Member',
        _ => 'Auditor',
      };
}
