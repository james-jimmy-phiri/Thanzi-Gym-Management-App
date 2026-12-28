import 'dart:math' as math;
import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:thanzi_gym/onboarding/onboarding_store.dart';
import 'package:thanzi_gym/ui/glass_ui.dart';

/// Multi-step training plan intake (experience, goal, schedule, gym,
/// body metrics) followed by a summary. Answers are persisted locally via
/// [OnboardingStore] and synced to the backend after login.
class PlanSetupScreen extends StatefulWidget {
  const PlanSetupScreen({super.key, required this.onFinished});

  final VoidCallback onFinished;

  @override
  State<PlanSetupScreen> createState() => _PlanSetupScreenState();
}

class _PlanSetupScreenState extends State<PlanSetupScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ambientController;

  int _currentStep = 0; // 0..4 intake steps, 5 = summary
  int _navDirection = 1;
  bool _saving = false;

  // Step 1: Stage
  String _selectedStage = 'Intermediate';

  // Step 2: Goal
  String _selectedGoal = 'Build Muscle';

  // Step 3: Schedule & Duration
  final List<String> _allDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  final Set<String> _selectedDays = {'Mon', 'Wed', 'Sat', 'Sun'};
  String _sessionDuration = '60m';

  // Step 4: Gym & Equipment
  final TextEditingController _gymNameController = TextEditingController();
  String _gymEnvironment = 'Commercial Gym';

  // Step 5: Body Metrics & Joint Care
  int _age = 26;
  double _weightKg = 75.0;
  int _heightCm = 175;
  final Set<String> _injuries = {'Knees'};
  String _targetFocus = 'Full Body';

  @override
  void initState() {
    super.initState();
    _ambientController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 9),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _ambientController.dispose();
    _gymNameController.dispose();
    super.dispose();
  }

  bool get _canProceed => _currentStep != 2 || _selectedDays.isNotEmpty;

  Map<String, dynamic> get _answers => {
        'stage': _selectedStage,
        'goal': _selectedGoal,
        'days': _allDays.where(_selectedDays.contains).toList(),
        'session_duration': _sessionDuration,
        'gym_name': _gymNameController.text.trim(),
        'gym_environment': _gymEnvironment,
        'age': _age,
        'weight_kg': _weightKg,
        'height_cm': _heightCm,
        'injuries': _injuries.toList(),
        'target_focus': _targetFocus,
      };

  Future<void> _finish() async {
    if (_saving) return;
    setState(() => _saving = true);
    await OnboardingStore.saveFitness(_answers);
    await OnboardingStore.markDone(OnboardingStore.planDoneKey);
    if (mounted) widget.onFinished();
  }

  void _nextStep() {
    if (!_canProceed || _saving) return;
    HapticFeedback.mediumImpact();
    if (_currentStep < 5) {
      setState(() {
        _navDirection = 1;
        _currentStep++;
      });
    } else {
      _finish();
    }
  }

  void _prevStep() {
    if (_currentStep > 0) {
      HapticFeedback.lightImpact();
      setState(() {
        _navDirection = -1;
        _currentStep--;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final bool isDark = MediaQuery.platformBrightnessOf(context) == Brightness.dark;
    final palette = AdaptiveGlassPalette(isDark);
    final bool isSummary = _currentStep == 5;

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: isDark ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark,
      child: Scaffold(
        backgroundColor: palette.background,
        body: Stack(
          children: [
            AnimatedBuilder(
              animation: _ambientController,
              builder: (context, _) {
                final t = _ambientController.value;
                final dx = math.sin(t * math.pi) * 28;
                final dy = math.cos(t * math.pi) * 24;
                return Stack(
                  children: [
                    Positioned(
                      top: -70 + dy,
                      right: -60 + dx,
                      child: _ambientOrb(
                        size: 310,
                        color: isDark
                            ? palette.accentFill.withValues(alpha: 0.12)
                            : const Color(0xFFB7F96B).withValues(alpha: 0.45),
                      ),
                    ),
                    Positioned(
                      top: MediaQuery.of(context).size.height * 0.34 - dy,
                      left: -95 - dx,
                      child: _ambientOrb(
                        size: 270,
                        color: isDark
                            ? const Color(0xFF22D3EE).withValues(alpha: 0.06)
                            : const Color(0xFFC7E9FF).withValues(alpha: 0.50),
                      ),
                    ),
                    Positioned(
                      bottom: -80 + dx,
                      left: 20,
                      child: _ambientOrb(
                        size: 280,
                        color: isDark
                            ? palette.accentFill.withValues(alpha: 0.08)
                            : const Color(0xFFCFF99B).withValues(alpha: 0.42),
                      ),
                    ),
                  ],
                );
              },
            ),

            SafeArea(
              child: Column(
                children: [
                  if (!isSummary)
                    Padding(
                      padding: const EdgeInsets.fromLTRB(22, 14, 22, 6),
                      child: Column(
                        children: [
                          Row(
                            children: List.generate(6, (index) {
                              final bool active = index <= _currentStep;
                              return Expanded(
                                child: AnimatedContainer(
                                  duration: const Duration(milliseconds: 340),
                                  curve: Curves.easeOutCubic,
                                  margin: EdgeInsets.only(right: index == 5 ? 0 : 7),
                                  height: 6,
                                  decoration: BoxDecoration(
                                    color: active
                                        ? palette.accentFill
                                        : palette.trackInactive,
                                    borderRadius: BorderRadius.circular(10),
                                    boxShadow: active && !isDark
                                        ? [
                                            BoxShadow(
                                              color: palette.accentFill.withValues(alpha: 0.45),
                                              blurRadius: 8,
                                              offset: const Offset(0, 2),
                                            )
                                          ]
                                        : [],
                                  ),
                                ),
                              );
                            }),
                          ),
                          if (_currentStep > 0)
                            Align(
                              alignment: Alignment.centerLeft,
                              child: IOSSpringPressable(
                                onTap: _prevStep,
                                child: Padding(
                                  padding: const EdgeInsets.only(top: 12, bottom: 2),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Icon(Icons.arrow_back_ios_new_rounded,
                                          size: 16, color: palette.secondaryText),
                                      const SizedBox(width: 4),
                                      Text(
                                        'Back',
                                        style: TextStyle(
                                          color: palette.secondaryText,
                                          fontSize: 14,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),

                  Expanded(
                    child: AnimatedSwitcher(
                      duration: const Duration(milliseconds: 380),
                      switchInCurve: Curves.easeOutQuart,
                      switchOutCurve: Curves.easeInQuart,
                      transitionBuilder: (child, animation) {
                        final isEntering = child.key == ValueKey(_currentStep);
                        final slideOffset = Tween<Offset>(
                          begin: Offset(
                              isEntering ? 0.10 * _navDirection : -0.10 * _navDirection,
                              0),
                          end: Offset.zero,
                        ).animate(animation);
                        return FadeTransition(
                          opacity: animation,
                          child: SlideTransition(position: slideOffset, child: child),
                        );
                      },
                      child: SingleChildScrollView(
                        key: ValueKey(_currentStep),
                        physics: const BouncingScrollPhysics(),
                        padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 14),
                        child: _buildStepContent(palette),
                      ),
                    ),
                  ),

                  Padding(
                    padding: const EdgeInsets.fromLTRB(22, 8, 22, 22),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (_currentStep == 2)
                          Padding(
                            padding: const EdgeInsets.only(bottom: 12),
                            child: Text(
                              'Most people choose to train 4 days per week',
                              style: TextStyle(color: palette.secondaryText, fontSize: 13),
                            ),
                          ),
                        if (isSummary)
                          Padding(
                            padding: const EdgeInsets.only(bottom: 12),
                            child: Text(
                              'A personalized training plan has been saved to your plans',
                              textAlign: TextAlign.center,
                              style: TextStyle(color: palette.secondaryText, fontSize: 13),
                            ),
                          ),
                        _buildGlassPillCTA(
                          palette: palette,
                          label: _currentStep == 4
                              ? 'Generate Plan'
                              : (isSummary ? 'Finish' : 'Next'),
                          icon: isSummary || _saving
                              ? Icons.check_rounded
                              : Icons.arrow_forward_rounded,
                          enabled: _canProceed && !_saving,
                          onTap: _nextStep,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _ambientOrb({required double size, required Color color}) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: RadialGradient(colors: [color, color.withValues(alpha: 0.0)]),
      ),
    );
  }

  Widget _buildStepContent(AdaptiveGlassPalette palette) {
    switch (_currentStep) {
      case 0:
        return _buildStageStep(palette);
      case 1:
        return _buildGoalStep(palette);
      case 2:
        return _buildScheduleStep(palette);
      case 3:
        return _buildGymStep(palette);
      case 4:
        return _buildHealthStep(palette);
      case 5:
      default:
        return _buildSummaryStep(palette);
    }
  }

  // STEP 1: Experience Stage
  Widget _buildStageStep(AdaptiveGlassPalette palette) {
    final stages = [
      {
        'title': 'Beginner',
        'badge': '0-6 months',
        'desc': 'Just starting out or returning after a long break',
        'icon': Icons.trending_up_rounded,
      },
      {
        'title': 'Intermediate',
        'badge': '6-12 months',
        'desc': 'Training regularly and familiar with main movements',
        'icon': Icons.fitness_center_rounded,
      },
      {
        'title': 'Advanced',
        'badge': '1+ year',
        'desc': 'Solid foundation, pursuing goals and personal records',
        'icon': Icons.emoji_events_rounded,
      },
    ];

    return Column(
      children: [
        const SizedBox(height: 10),
        Text(
          'What stage are\nyou at now?',
          textAlign: TextAlign.center,
          style: TextStyle(
            color: palette.primaryText,
            fontSize: 30,
            fontWeight: FontWeight.w800,
            height: 1.16,
            letterSpacing: -0.6,
          ),
        ),
        const SizedBox(height: 28),
        ...stages.map((s) {
          final title = s['title'] as String;
          return _buildGlassOptionCard(
            palette: palette,
            selected: _selectedStage == title,
            title: title,
            badge: s['badge'] as String,
            subtitle: s['desc'] as String,
            icon: s['icon'] as IconData,
            onTap: () => setState(() => _selectedStage = title),
          );
        }),
      ],
    );
  }

  // STEP 2: Training Goal
  Widget _buildGoalStep(AdaptiveGlassPalette palette) {
    final goals = [
      {
        'title': 'Build Muscle',
        'desc': 'Increase size and raw strength',
        'icon': Icons.bolt_rounded,
      },
      {
        'title': 'Stay Fit',
        'desc': 'Maintain your current shape and routine',
        'icon': Icons.directions_run_rounded,
      },
      {
        'title': 'Lose Fat',
        'desc': 'Reduce weight while keeping lean muscle',
        'icon': Icons.local_fire_department_rounded,
      },
      {
        'title': 'Athletic Endurance',
        'desc': 'Boost stamina, speed, and conditioning',
        'icon': Icons.timer_rounded,
      },
    ];

    return Column(
      children: [
        const SizedBox(height: 10),
        Text(
          'What is your\ntraining goal?',
          textAlign: TextAlign.center,
          style: TextStyle(
            color: palette.primaryText,
            fontSize: 30,
            fontWeight: FontWeight.w800,
            height: 1.16,
            letterSpacing: -0.6,
          ),
        ),
        const SizedBox(height: 26),
        ...goals.map((g) {
          final title = g['title'] as String;
          return _buildGlassOptionCard(
            palette: palette,
            selected: _selectedGoal == title,
            title: title,
            subtitle: g['desc'] as String,
            icon: g['icon'] as IconData,
            onTap: () => setState(() => _selectedGoal = title),
          );
        }),
      ],
    );
  }

  // STEP 3: Weekly Schedule & Session Duration
  Widget _buildScheduleStep(AdaptiveGlassPalette palette) {
    final durations = ['30m', '45m', '60m', '90m'];

    return Column(
      children: [
        const SizedBox(height: 10),
        Text(
          'How many days will you\ntrain each week?',
          textAlign: TextAlign.center,
          style: TextStyle(
            color: palette.primaryText,
            fontSize: 28,
            fontWeight: FontWeight.w800,
            height: 1.18,
            letterSpacing: -0.5,
          ),
        ),
        const SizedBox(height: 10),
        Text(
          'Select the days you plan to train. You can adjust\nthem anytime',
          textAlign: TextAlign.center,
          style: TextStyle(color: palette.secondaryText, fontSize: 14, height: 1.45),
        ),
        const SizedBox(height: 32),
        Text(
          'Select at least one day',
          style: TextStyle(
              color: palette.secondaryText, fontSize: 13, fontWeight: FontWeight.w600),
        ),
        const SizedBox(height: 16),

        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: _allDays.map((day) {
            final selected = _selectedDays.contains(day);
            return IOSSpringPressable(
              onTap: () {
                setState(() {
                  selected ? _selectedDays.remove(day) : _selectedDays.add(day);
                });
              },
              child: ClipRRect(
                borderRadius: BorderRadius.circular(26),
                child: BackdropFilter(
                  filter: ImageFilter.blur(sigmaX: 18, sigmaY: 18),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 240),
                    width: 44,
                    height: 70,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: selected
                          ? palette.accentFill
                          : (palette.isDark
                              ? const Color(0xFF17181C)
                              : Colors.white.withValues(alpha: 0.68)),
                      borderRadius: BorderRadius.circular(26),
                      border: Border.all(
                        color: selected
                            ? palette.accentFill
                            : (palette.isDark
                                ? const Color(0xFF2A2C34)
                                : Colors.white.withValues(alpha: 0.92)),
                        width: 1.4,
                      ),
                      boxShadow: selected && !palette.isDark
                          ? [
                              BoxShadow(
                                color: palette.accentFill.withValues(alpha: 0.38),
                                blurRadius: 14,
                                offset: const Offset(0, 6),
                              )
                            ]
                          : [],
                    ),
                    child: Text(
                      day,
                      style: TextStyle(
                        color: selected
                            ? const Color(0xFF111111)
                            : palette.secondaryText,
                        fontWeight: FontWeight.w700,
                        fontSize: 13,
                      ),
                    ),
                  ),
                ),
              ),
            );
          }).toList(),
        ),

        const SizedBox(height: 30),

        LiquidGlassSurface(
          palette: palette,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Session Duration',
                style: TextStyle(
                  color: palette.primaryText,
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 14),
              Row(
                children: durations.map((dur) {
                  final active = _sessionDuration == dur;
                  return Expanded(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 4),
                      child: IOSSpringPressable(
                        onTap: () => setState(() => _sessionDuration = dur),
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 220),
                          padding: const EdgeInsets.symmetric(vertical: 12),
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
                            dur,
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
            ],
          ),
        ),
      ],
    );
  }

  // STEP 4: Gym & Equipment
  Widget _buildGymStep(AdaptiveGlassPalette palette) {
    final gyms = [
      {
        'title': 'Commercial Gym',
        'desc': 'Full racks, barbells, cables, and machines',
        'icon': Icons.domain_rounded,
      },
      {
        'title': 'Home Gym',
        'desc': 'Dumbbells, bench, and resistance bands',
        'icon': Icons.home_work_rounded,
      },
      {
        'title': 'Bodyweight Only',
        'desc': 'No equipment needed, train anywhere',
        'icon': Icons.accessibility_new_rounded,
      },
    ];

    return Column(
      children: [
        const SizedBox(height: 10),
        Text(
          'Your Gym & Equipment',
          textAlign: TextAlign.center,
          style: TextStyle(
            color: palette.primaryText,
            fontSize: 28,
            fontWeight: FontWeight.w800,
            letterSpacing: -0.5,
          ),
        ),
        const SizedBox(height: 8),
        Text(
          'Match workouts to your training environment',
          textAlign: TextAlign.center,
          style: TextStyle(color: palette.secondaryText, fontSize: 14),
        ),
        const SizedBox(height: 22),

        LiquidGlassSurface(
          palette: palette,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          margin: const EdgeInsets.only(bottom: 16),
          child: TextField(
            controller: _gymNameController,
            style: TextStyle(color: palette.primaryText, fontWeight: FontWeight.w700),
            decoration: InputDecoration(
              icon: Icon(Icons.fitness_center_rounded, color: palette.accentText),
              labelText: 'Gym Name (Optional)',
              labelStyle: TextStyle(color: palette.secondaryText, fontSize: 13),
              border: InputBorder.none,
            ),
          ),
        ),

        ...gyms.map((g) {
          final title = g['title'] as String;
          return _buildGlassOptionCard(
            palette: palette,
            selected: _gymEnvironment == title,
            title: title,
            subtitle: g['desc'] as String,
            icon: g['icon'] as IconData,
            onTap: () => setState(() => _gymEnvironment = title),
          );
        }),
      ],
    );
  }

  // STEP 5: Body Metrics, Injuries & Target Focus
  Widget _buildHealthStep(AdaptiveGlassPalette palette) {
    final injuries = ['None', 'Knees', 'Lower Back', 'Shoulders', 'Wrists'];
    final focuses = ['Full Body', 'Upper Body', 'Lower Body', 'Core & Glutes'];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: 10),
        Center(
          child: Text(
            'Body & Health Check',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: palette.primaryText,
              fontSize: 28,
              fontWeight: FontWeight.w800,
              letterSpacing: -0.5,
            ),
          ),
        ),
        const SizedBox(height: 8),
        Center(
          child: Text(
            'Personalize weights and protect sensitive joints',
            textAlign: TextAlign.center,
            style: TextStyle(color: palette.secondaryText, fontSize: 14),
          ),
        ),
        const SizedBox(height: 24),

        Row(
          children: [
            Expanded(
              child: _buildGlassMetricCard(
                palette: palette,
                label: 'Age',
                value: '$_age',
                unit: 'yrs',
                onMinus: () => setState(() => _age = (_age - 1).clamp(14, 90)),
                onPlus: () => setState(() => _age = (_age + 1).clamp(14, 90)),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: _buildGlassMetricCard(
                palette: palette,
                label: 'Weight',
                value: _weightKg.toStringAsFixed(1),
                unit: 'kg',
                onMinus: () => setState(() => _weightKg = (_weightKg - 0.5).clamp(35, 220)),
                onPlus: () => setState(() => _weightKg = (_weightKg + 0.5).clamp(35, 220)),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: _buildGlassMetricCard(
                palette: palette,
                label: 'Height',
                value: '$_heightCm',
                unit: 'cm',
                onMinus: () => setState(() => _heightCm = (_heightCm - 1).clamp(120, 230)),
                onPlus: () => setState(() => _heightCm = (_heightCm + 1).clamp(120, 230)),
              ),
            ),
          ],
        ),

        const SizedBox(height: 26),
        Text(
          'Injuries or Sensitive Areas',
          style: TextStyle(
              color: palette.primaryText, fontSize: 16, fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 10,
          runSpacing: 10,
          children: injuries.map((area) {
            final active = _injuries.contains(area);
            return IOSSpringPressable(
              onTap: () {
                setState(() {
                  if (area == 'None') {
                    _injuries
                      ..clear()
                      ..add('None');
                  } else {
                    _injuries.remove('None');
                    active ? _injuries.remove(area) : _injuries.add(area);
                    if (_injuries.isEmpty) _injuries.add('None');
                  }
                });
              },
              child: _buildGlassChip(palette: palette, label: area, active: active),
            );
          }).toList(),
        ),

        const SizedBox(height: 26),
        Text(
          'Target Focus',
          style: TextStyle(
              color: palette.primaryText, fontSize: 16, fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 10,
          runSpacing: 10,
          children: focuses.map((focus) {
            return IOSSpringPressable(
              onTap: () => setState(() => _targetFocus = focus),
              child: _buildGlassChip(
                  palette: palette, label: focus, active: _targetFocus == focus),
            );
          }).toList(),
        ),
      ],
    );
  }

  // STEP 6: Summary ("Your plan is ready")
  Widget _buildSummaryStep(AdaptiveGlassPalette palette) {
    final orderedDays = _allDays.where(_selectedDays.contains).join(' ');
    final careLabel = _injuries.contains('None')
        ? 'No Restrictions'
        : '${_injuries.join(", ")}-Safe';
    final gymTitle = _gymNameController.text.trim().isNotEmpty
        ? _gymNameController.text.trim()
        : _gymEnvironment;

    return Column(
      children: [
        const SizedBox(height: 10),
        TweenAnimationBuilder<double>(
          tween: Tween(begin: 0.75, end: 1.0),
          duration: const Duration(milliseconds: 620),
          curve: Curves.elasticOut,
          builder: (context, scale, child) => Transform.scale(scale: scale, child: child),
          child: Container(
            width: 92,
            height: 92,
            padding: const EdgeInsets.all(11),
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: palette.isDark
                  ? palette.accentFill.withValues(alpha: 0.16)
                  : Colors.white.withValues(alpha: 0.68),
              border: Border.all(
                color: palette.isDark
                    ? palette.accentFill.withValues(alpha: 0.35)
                    : Colors.white,
                width: 1.8,
              ),
              boxShadow: [
                BoxShadow(
                  color: palette.accentFill.withValues(alpha: 0.28),
                  blurRadius: 24,
                  offset: const Offset(0, 8),
                ),
              ],
            ),
            child: Container(
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: palette.accentFill,
              ),
              child: const Icon(Icons.check_rounded, color: Color(0xFF111111), size: 38),
            ),
          ),
        ),
        const SizedBox(height: 16),
        Text(
          'Profile generated',
          style: TextStyle(
              color: palette.secondaryText, fontSize: 14, fontWeight: FontWeight.w600),
        ),
        const SizedBox(height: 4),
        Text(
          'Your plan is ready',
          style: TextStyle(
            color: palette.primaryText,
            fontSize: 27,
            fontWeight: FontWeight.w800,
            letterSpacing: -0.5,
          ),
        ),
        const SizedBox(height: 22),

        LiquidGlassSurface(
          palette: palette,
          borderRadius: 26,
          padding: const EdgeInsets.all(20),
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    'Training Plan',
                    style: TextStyle(
                      color: palette.primaryText,
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 5),
                    decoration: BoxDecoration(
                      color: palette.accentFill,
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: const Text(
                      'Personalized',
                      style: TextStyle(
                        color: Color(0xFF111111),
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              _buildSummaryRow(
                palette,
                Icons.calendar_today_rounded,
                'Weekly Pace',
                '${_selectedDays.length} days · $orderedDays · $_sessionDuration',
              ),
              _buildSummaryRow(
                  palette, Icons.fitness_center_rounded, 'Experience', _selectedStage),
              _buildSummaryRow(
                  palette, Icons.track_changes_rounded, 'Goal', _selectedGoal),
              _buildSummaryRow(
                palette,
                Icons.domain_rounded,
                'Gym & Focus',
                '$gymTitle · $_targetFocus',
              ),
              _buildSummaryRow(
                palette,
                Icons.monitor_weight_outlined,
                'Measurement & Care',
                '${_weightKg.toStringAsFixed(1)}kg · ${_heightCm}cm · $careLabel',
                showDivider: false,
              ),
            ],
          ),
        ),
      ],
    );
  }

  // Shared Liquid Glass Components
  Widget _buildGlassOptionCard({
    required AdaptiveGlassPalette palette,
    required bool selected,
    required String title,
    String? badge,
    required String subtitle,
    required IconData icon,
    required VoidCallback onTap,
  }) {
    return IOSSpringPressable(
      onTap: onTap,
      child: LiquidGlassSurface(
        palette: palette,
        selected: selected,
        margin: const EdgeInsets.only(bottom: 14),
        child: Row(
          children: [
            Container(
              width: 50,
              height: 50,
              decoration: BoxDecoration(
                color: selected
                    ? palette.accentFill.withValues(alpha: palette.isDark ? 0.16 : 0.28)
                    : (palette.isDark
                        ? const Color(0xFF22242B)
                        : Colors.white.withValues(alpha: 0.82)),
                borderRadius: BorderRadius.circular(15),
                border: palette.isDark
                    ? null
                    : Border.all(color: Colors.white, width: 1.2),
              ),
              child: Icon(
                icon,
                color: selected ? palette.accentText : palette.secondaryText,
                size: 24,
              ),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Flexible(
                        child: Text(
                          title,
                          style: TextStyle(
                            color: palette.primaryText,
                            fontSize: 16,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                      if (badge != null) ...[
                        const SizedBox(width: 8),
                        Container(
                          padding:
                              const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                          decoration: BoxDecoration(
                            color: selected && !palette.isDark
                                ? palette.accentFill
                                : palette.accentFill.withValues(alpha: 0.18),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Text(
                            badge,
                            style: TextStyle(
                              color: selected && !palette.isDark
                                  ? const Color(0xFF111111)
                                  : palette.accentText,
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 5),
                  Text(
                    subtitle,
                    style: TextStyle(
                        color: palette.secondaryText, fontSize: 13, height: 1.35),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 10),
            AnimatedContainer(
              duration: const Duration(milliseconds: 220),
              width: 25,
              height: 25,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: selected ? palette.accentFill : Colors.transparent,
                border: Border.all(
                  color: selected
                      ? palette.accentFill
                      : palette.secondaryText.withValues(alpha: 0.45),
                  width: 1.6,
                ),
              ),
              child: selected
                  ? Icon(
                      Icons.check_rounded,
                      size: 16,
                      color: palette.isDark ? const Color(0xFF111111) : Colors.white,
                    )
                  : null,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildGlassMetricCard({
    required AdaptiveGlassPalette palette,
    required String label,
    required String value,
    required String unit,
    required VoidCallback onMinus,
    required VoidCallback onPlus,
  }) {
    return LiquidGlassSurface(
      palette: palette,
      borderRadius: 18,
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label,
              style: TextStyle(
                  color: palette.secondaryText,
                  fontSize: 12,
                  fontWeight: FontWeight.w600)),
          const SizedBox(height: 6),
          RichText(
            text: TextSpan(
              text: value,
              style: TextStyle(
                color: palette.primaryText,
                fontSize: 20,
                fontWeight: FontWeight.w800,
              ),
              children: [
                TextSpan(
                  text: ' $unit',
                  style: TextStyle(
                    color: palette.secondaryText,
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              _stepperBtn(palette, Icons.remove_rounded, onMinus),
              _stepperBtn(palette, Icons.add_rounded, onPlus),
            ],
          ),
        ],
      ),
    );
  }

  Widget _stepperBtn(
      AdaptiveGlassPalette palette, IconData icon, VoidCallback onTap) {
    return IOSSpringPressable(
      onTap: onTap,
      child: Container(
        width: 29,
        height: 29,
        decoration: BoxDecoration(
          color: palette.isDark
              ? const Color(0xFF252830)
              : Colors.white.withValues(alpha: 0.85),
          borderRadius: BorderRadius.circular(9),
          border: palette.isDark
              ? null
              : Border.all(color: Colors.black.withValues(alpha: 0.06)),
        ),
        child: Icon(icon, color: palette.accentText, size: 16),
      ),
    );
  }

  Widget _buildGlassChip({
    required AdaptiveGlassPalette palette,
    required String label,
    required bool active,
  }) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(24),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 11),
          decoration: BoxDecoration(
            color: active
                ? palette.accentFill
                : (palette.isDark
                    ? const Color(0xFF17181C)
                    : Colors.white.withValues(alpha: 0.72)),
            borderRadius: BorderRadius.circular(24),
            border: Border.all(
              color: active
                  ? palette.accentFill
                  : (palette.isDark
                      ? const Color(0xFF2A2C34)
                      : Colors.white.withValues(alpha: 0.95)),
              width: 1.3,
            ),
          ),
          child: Text(
            label,
            style: TextStyle(
              color: active ? const Color(0xFF111111) : palette.primaryText,
              fontWeight: FontWeight.w700,
              fontSize: 13.5,
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildSummaryRow(
    AdaptiveGlassPalette palette,
    IconData icon,
    String title,
    String val, {
    bool showDivider = true,
  }) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: palette.isDark
                      ? palette.accentFill.withValues(alpha: 0.12)
                      : Colors.white.withValues(alpha: 0.85),
                  borderRadius: BorderRadius.circular(13),
                  border: palette.isDark
                      ? null
                      : Border.all(color: Colors.white, width: 1.2),
                ),
                child: Icon(icon, color: palette.accentText, size: 21),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: TextStyle(
                        color: palette.primaryText,
                        fontSize: 14.5,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      val,
                      style: TextStyle(
                        color: palette.accentText,
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        if (showDivider)
          Divider(
            color: palette.isDark
                ? const Color(0xFF262830)
                : Colors.black.withValues(alpha: 0.06),
            height: 1,
          ),
      ],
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
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(40),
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
          child: ClipRRect(
            borderRadius: BorderRadius.circular(40),
            child: BackdropFilter(
              filter: ImageFilter.blur(sigmaX: 24, sigmaY: 24),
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
          ),
        ),
      ),
    );
  }
}
