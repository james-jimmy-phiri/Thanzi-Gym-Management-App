import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:thanzi_gym/onboarding/onboarding_store.dart';
import 'package:thanzi_gym/ui/glass_ui.dart';

/// Personal-details questions shown after the plan setup. Answers map to
/// member record fields (gender, date_of_birth, emergency contact,
/// whatsapp opt-in, notes) and are synced to the backend after login.
class OnboardingDetailsScreen extends StatefulWidget {
  const OnboardingDetailsScreen({super.key, required this.onFinished});

  final VoidCallback onFinished;

  @override
  State<OnboardingDetailsScreen> createState() => _OnboardingDetailsScreenState();
}

class _OnboardingDetailsScreenState extends State<OnboardingDetailsScreen> {
  final _formKey = GlobalKey<FormState>();
  final _phoneController = TextEditingController();
  final _emergencyNameController = TextEditingController();
  final _emergencyPhoneController = TextEditingController();
  final _notesController = TextEditingController();

  String _gender = '';
  DateTime? _dob;
  bool _whatsappOptIn = true;
  bool _saving = false;

  @override
  void dispose() {
    _phoneController.dispose();
    _emergencyNameController.dispose();
    _emergencyPhoneController.dispose();
    _notesController.dispose();
    super.dispose();
  }

  Map<String, dynamic> get _answers => {
        if (_gender.isNotEmpty) 'gender': _gender,
        if (_dob != null)
          'date_of_birth':
              '${_dob!.year.toString().padLeft(4, '0')}-${_dob!.month.toString().padLeft(2, '0')}-${_dob!.day.toString().padLeft(2, '0')}',
        if (_phoneController.text.trim().isNotEmpty) 'phone': _phoneController.text.trim(),
        if (_emergencyNameController.text.trim().isNotEmpty)
          'emergency_name': _emergencyNameController.text.trim(),
        if (_emergencyPhoneController.text.trim().isNotEmpty)
          'emergency_phone': _emergencyPhoneController.text.trim(),
        'whatsapp_opt_in': _whatsappOptIn,
        if (_notesController.text.trim().isNotEmpty) 'notes': _notesController.text.trim(),
      };

  Future<void> _finish() async {
    if (_saving) return;
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _saving = true);
    await OnboardingStore.saveDetails(_answers);
    await OnboardingStore.markDone(OnboardingStore.detailsDoneKey);
    if (mounted) widget.onFinished();
  }

  Future<void> _pickDob() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: _dob ?? DateTime(now.year - 25, now.month, now.day),
      firstDate: DateTime(1920),
      lastDate: now,
    );
    if (picked != null) setState(() => _dob = picked);
  }

  String get _dobLabel {
    if (_dob == null) return 'Select date of birth';
    final d = _dob!;
    return '${d.day.toString().padLeft(2, '0')}/${d.month.toString().padLeft(2, '0')}/${d.year}';
  }

  @override
  Widget build(BuildContext context) {
    final isDark = MediaQuery.platformBrightnessOf(context) == Brightness.dark;
    final palette = AdaptiveGlassPalette(isDark);

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: isDark ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark,
      child: Scaffold(
        backgroundColor: palette.background,
        body: Stack(
          children: [
            _ambientOrb(
              top: -70,
              right: -60,
              size: 300,
              color: isDark
                  ? palette.accentFill.withValues(alpha: 0.10)
                  : const Color(0xFFB7F96B).withValues(alpha: 0.4),
            ),
            _ambientOrb(
              bottom: -90,
              left: -40,
              size: 280,
              color: isDark
                  ? const Color(0xFF22D3EE).withValues(alpha: 0.05)
                  : const Color(0xFFC7E9FF).withValues(alpha: 0.45),
            ),
            SafeArea(
              child: Form(
                key: _formKey,
                child: Column(
                  children: [
                    Expanded(
                      child: SingleChildScrollView(
                        physics: const BouncingScrollPhysics(),
                        padding: const EdgeInsets.fromLTRB(22, 18, 22, 14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'A few details\nbefore you start',
                              style: TextStyle(
                                color: palette.primaryText,
                                fontSize: 30,
                                fontWeight: FontWeight.w800,
                                height: 1.16,
                                letterSpacing: -0.6,
                              ),
                            ),
                            const SizedBox(height: 8),
                            Text(
                              'These help us keep your member profile up to date. You can skip anything you\'re not sure about.',
                              style: TextStyle(
                                color: palette.secondaryText,
                                fontSize: 14,
                                height: 1.45,
                              ),
                            ),
                            const SizedBox(height: 24),

                            _sectionLabel(palette, 'Gender'),
                            const SizedBox(height: 10),
                            Row(
                              children: ['Male', 'Female', 'Other'].map((g) {
                                final active = _gender == g;
                                return Expanded(
                                  child: Padding(
                                    padding: const EdgeInsets.symmetric(horizontal: 4),
                                    child: IOSSpringPressable(
                                      onTap: () => setState(() => _gender = g),
                                      child: AnimatedContainer(
                                        duration: const Duration(milliseconds: 220),
                                        padding: const EdgeInsets.symmetric(vertical: 13),
                                        alignment: Alignment.center,
                                        decoration: BoxDecoration(
                                          color: active
                                              ? palette.accentFill
                                              : (palette.isDark
                                                  ? const Color(0xFF22242B)
                                                  : Colors.white.withValues(alpha: 0.75)),
                                          borderRadius: BorderRadius.circular(24),
                                          border: Border.all(
                                            color: active
                                                ? palette.accentFill
                                                : (palette.isDark
                                                    ? Colors.transparent
                                                    : Colors.white),
                                          ),
                                        ),
                                        child: Text(
                                          g,
                                          style: TextStyle(
                                            color: active
                                                ? const Color(0xFF111111)
                                                : palette.primaryText,
                                            fontWeight: FontWeight.w700,
                                            fontSize: 14,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                );
                              }).toList(),
                            ),

                            const SizedBox(height: 22),
                            _sectionLabel(palette, 'Date of Birth'),
                            const SizedBox(height: 10),
                            _glassField(
                              palette: palette,
                              icon: Icons.cake_outlined,
                              child: IOSSpringPressable(
                                onTap: _pickDob,
                                child: Row(
                                  children: [
                                    Expanded(
                                      child: Text(
                                        _dobLabel,
                                        style: TextStyle(
                                          color: _dob == null
                                              ? palette.secondaryText
                                              : palette.primaryText,
                                          fontSize: 15,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ),
                                    Icon(Icons.calendar_month_outlined,
                                        color: palette.secondaryText, size: 20),
                                  ],
                                ),
                              ),
                            ),

                            const SizedBox(height: 22),
                            _sectionLabel(palette, 'Contact'),
                            const SizedBox(height: 10),
                            _glassField(
                              palette: palette,
                              icon: Icons.phone_outlined,
                              child: TextFormField(
                                controller: _phoneController,
                                keyboardType: TextInputType.phone,
                                style: TextStyle(color: palette.primaryText),
                                decoration: _inputDecoration(
                                  palette,
                                  hint: 'Phone number (optional)',
                                ),
                              ),
                            ),
                            const SizedBox(height: 12),
                            _glassField(
                              palette: palette,
                              icon: Icons.contact_phone_outlined,
                              child: TextFormField(
                                controller: _emergencyPhoneController,
                                keyboardType: TextInputType.phone,
                                style: TextStyle(color: palette.primaryText),
                                decoration: _inputDecoration(
                                  palette,
                                  hint: 'Emergency phone (optional)',
                                ),
                              ),
                            ),
                            const SizedBox(height: 12),
                            _glassField(
                              palette: palette,
                              icon: Icons.person_outline,
                              child: TextFormField(
                                controller: _emergencyNameController,
                                style: TextStyle(color: palette.primaryText),
                                decoration: _inputDecoration(
                                  palette,
                                  hint: 'Emergency contact name (optional)',
                                ),
                              ),
                            ),

                            const SizedBox(height: 22),
                            _sectionLabel(palette, 'Notifications'),
                            const SizedBox(height: 10),
                            LiquidGlassSurface(
                              palette: palette,
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 16, vertical: 6),
                              child: Row(
                                children: [
                                  Icon(Icons.chat_outlined,
                                      color: palette.accentText, size: 22),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          'WhatsApp updates',
                                          style: TextStyle(
                                            color: palette.primaryText,
                                            fontSize: 15,
                                            fontWeight: FontWeight.w700,
                                          ),
                                        ),
                                        Text(
                                          'Class reminders and offers via WhatsApp',
                                          style: TextStyle(
                                            color: palette.secondaryText,
                                            fontSize: 12,
                                            height: 1.3,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  Switch.adaptive(
                                    value: _whatsappOptIn,
                                    activeThumbColor: palette.accentFill,
                                    onChanged: (v) =>
                                        setState(() => _whatsappOptIn = v),
                                  ),
                                ],
                              ),
                            ),

                            const SizedBox(height: 22),
                            _sectionLabel(palette, 'Health notes (optional)'),
                            const SizedBox(height: 10),
                            _glassField(
                              palette: palette,
                              icon: Icons.notes_outlined,
                              child: TextFormField(
                                controller: _notesController,
                                maxLines: 3,
                                maxLength: 500,
                                style: TextStyle(color: palette.primaryText),
                                decoration: _inputDecoration(
                                  palette,
                                  hint: 'Allergies, conditions, goals...',
                                ),
                              ),
                            ),
                            const SizedBox(height: 16),
                          ],
                        ),
                      ),
                    ),

                    Padding(
                      padding: const EdgeInsets.fromLTRB(22, 8, 22, 22),
                      child: _buildGlassPillCTA(
                        palette: palette,
                        label: 'Continue to Login',
                        icon: Icons.check_rounded,
                        enabled: !_saving,
                        onTap: _finish,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _ambientOrb({
    double? top,
    double? bottom,
    double? left,
    double? right,
    required double size,
    required Color color,
  }) {
    return Positioned(
      top: top,
      bottom: bottom,
      left: left,
      right: right,
      child: IgnorePointer(
        child: Container(
          width: size,
          height: size,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            gradient: RadialGradient(colors: [color, color.withValues(alpha: 0.0)]),
          ),
        ),
      ),
    );
  }

  Widget _sectionLabel(AdaptiveGlassPalette palette, String text) {
    return Text(
      text,
      style: TextStyle(
        color: palette.primaryText,
        fontSize: 16,
        fontWeight: FontWeight.w700,
      ),
    );
  }

  Widget _glassField({
    required AdaptiveGlassPalette palette,
    required IconData icon,
    required Widget child,
  }) {
    return LiquidGlassSurface(
      palette: palette,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Icon(icon, color: palette.accentText, size: 22),
          const SizedBox(width: 12),
          Expanded(child: child),
        ],
      ),
    );
  }

  InputDecoration _inputDecoration(AdaptiveGlassPalette palette, {String? hint}) {
    return InputDecoration(
      hintText: hint,
      hintStyle: TextStyle(color: palette.secondaryText.withValues(alpha: 0.7)),
      border: InputBorder.none,
      contentPadding: const EdgeInsets.symmetric(vertical: 12),
      counterStyle: TextStyle(color: palette.secondaryText, fontSize: 10),
    );
  }

  Widget _buildGlassPillCTA({
    required AdaptiveGlassPalette palette,
    required String label,
    required IconData icon,
    required bool enabled,
    required VoidCallback onTap,
  }) {
    return Opacity(
      opacity: enabled ? 1.0 : 0.45,
      child: IOSSpringPressable(
        onTap: enabled ? onTap : null,
        child: Container(
          height: 66,
          width: double.infinity,
          padding: const EdgeInsets.only(left: 24, right: 8),
          decoration: BoxDecoration(
            color: palette.isDark
                ? const Color(0xFF191A1F).withValues(alpha: 0.88)
                : Colors.white.withValues(alpha: 0.76),
            borderRadius: BorderRadius.circular(40),
            border: Border.all(
              color: palette.isDark
                  ? Colors.white.withValues(alpha: 0.1)
                  : Colors.white.withValues(alpha: 0.95),
              width: 1.4,
            ),
            boxShadow: palette.isDark
                ? []
                : [
                    BoxShadow(
                      color: const Color(0xFF0F172A).withValues(alpha: 0.08),
                      blurRadius: 24,
                      offset: const Offset(0, 10),
                    ),
                  ],
          ),
          child: Stack(
            alignment: Alignment.center,
            children: [
              Text(
                label,
                style: TextStyle(
                  color: palette.primaryText,
                  fontSize: 17,
                  fontWeight: FontWeight.w700,
                ),
              ),
              Align(
                alignment: Alignment.centerRight,
                child: Container(
                  width: 50,
                  height: 50,
                  decoration: BoxDecoration(
                    color: palette.accentFill,
                    shape: BoxShape.circle,
                    boxShadow: [
                      BoxShadow(
                        color: palette.accentFill.withValues(alpha: 0.35),
                        blurRadius: 12,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: Icon(icon, color: const Color(0xFF111111), size: 23),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
