import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// Adaptive palette tokens for Matte Dark vs. iOS Liquid Glass Light.
class AdaptiveGlassPalette {
  final bool isDark;
  const AdaptiveGlassPalette(this.isDark);

  Color get background => isDark ? const Color(0xFF0B0B0D) : const Color(0xFFF4F7F9);
  Color get accentFill => isDark ? const Color(0xFFDDFB21) : const Color(0xFF8CEB17);
  Color get accentText => isDark ? const Color(0xFFDDFB21) : const Color(0xFF2B7A0B);
  Color get primaryText => isDark ? Colors.white : const Color(0xFF111318);
  Color get secondaryText => isDark ? const Color(0xFF9CA3AF) : const Color(0xFF5E6673);
  Color get trackInactive =>
      isDark ? const Color(0xFF262830) : Colors.black.withValues(alpha: 0.08);

  LinearGradient cardGradient(bool selected) {
    if (isDark) {
      return LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: selected
            ? [const Color(0xFF1E211A), const Color(0xFF15161A)]
            : [const Color(0xFF191A1F), const Color(0xFF141519)],
      );
    }
    return LinearGradient(
      begin: Alignment.topLeft,
      end: Alignment.bottomRight,
      colors: selected
          ? [
              const Color(0xFFE9FDD3).withValues(alpha: 0.78),
              Colors.white.withValues(alpha: 0.62),
            ]
          : [
              Colors.white.withValues(alpha: 0.76),
              Colors.white.withValues(alpha: 0.46),
            ],
    );
  }

  Color cardBorder(bool selected) {
    if (selected) return accentFill;
    return isDark ? const Color(0xFF2A2C34) : Colors.white.withValues(alpha: 0.88);
  }

  List<BoxShadow> cardShadow(bool selected) {
    if (isDark) {
      return selected
          ? [
              BoxShadow(
                color: accentFill.withValues(alpha: 0.14),
                blurRadius: 18,
                offset: const Offset(0, 6),
              )
            ]
          : [];
    }
    return [
      BoxShadow(
        color: selected
            ? const Color(0xFF76D912).withValues(alpha: 0.22)
            : const Color(0xFF0F172A).withValues(alpha: 0.06),
        blurRadius: 24,
        offset: const Offset(0, 10),
      ),
    ];
  }
}

/// Dashboard-consistent liquid-glass palette (matches staff_dashboard_page).
class LiquidGlassTheme {
  final bool isDark;
  const LiquidGlassTheme(this.isDark);

  factory LiquidGlassTheme.of(BuildContext context) =>
      LiquidGlassTheme(Theme.of(context).brightness == Brightness.dark);

  Color get pageBg => isDark ? const Color(0xFF0A0D10) : const Color(0xFFF3F6F4);
  Color get greetingTitle =>
      isDark ? Colors.white : const Color(0xFF2D254C);
  Color get accentLime =>
      isDark ? const Color(0xFFD7FA1E) : const Color(0xFF7CB811);
  Color get limeButton =>
      isDark ? const Color(0xFFD7FA1E) : const Color(0xFFB5EE1A);
  Color get textPrimary => isDark ? Colors.white : const Color(0xFF171A1F);
  Color get textSecondary =>
      isDark ? const Color(0xFF9AA3AE) : const Color(0xFF636B75);
  Color get tileIconColor =>
      isDark ? const Color(0xFFD7FA1E) : const Color(0xFF534279);
  Color get tealBar => isDark ? const Color(0xFF26C6B9) : const Color(0xFF1FA89D);
  Color get danger => const Color(0xFFEF4444);

  List<Color> get cardGradient => isDark
      ? [
          Colors.white.withValues(alpha: 0.09),
          Colors.white.withValues(alpha: 0.04),
        ]
      : [
          Colors.white.withValues(alpha: 0.78),
          Colors.white.withValues(alpha: 0.50),
        ];

  Color get cardBorder => isDark
      ? Colors.white.withValues(alpha: 0.14)
      : Colors.white.withValues(alpha: 0.92);
}

/// Frosted liquid-glass card matching the dashboard `_GlassCard`.
class GlassCard extends StatelessWidget {
  final LiquidGlassTheme? theme;
  final Widget child;
  final double borderRadius;
  final EdgeInsetsGeometry padding;
  final EdgeInsetsGeometry? margin;
  final double? width;
  final double? height;

  const GlassCard({
    super.key,
    this.theme,
    required this.child,
    this.borderRadius = 24,
    this.padding = const EdgeInsets.all(16),
    this.margin,
    this.width,
    this.height,
  });

  @override
  Widget build(BuildContext context) {
    final th = theme ?? LiquidGlassTheme.of(context);
    return Container(
      width: width,
      height: height,
      margin: margin,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(borderRadius),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: th.isDark ? 0.30 : 0.05),
            blurRadius: 20,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(borderRadius),
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 20, sigmaY: 20),
          child: Container(
            padding: padding,
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: th.cardGradient,
              ),
              borderRadius: BorderRadius.circular(borderRadius),
              border: Border.all(color: th.cardBorder, width: 1.2),
            ),
            child: child,
          ),
        ),
      ),
    );
  }
}

/// Ambient glow orbs behind page content.
class AmbientBackground extends StatelessWidget {
  final LiquidGlassTheme theme;
  final Widget child;

  const AmbientBackground({
    super.key,
    required this.theme,
    required this.child,
  });

  @override
  Widget build(BuildContext context) {
    Widget orb(double size, Color color) => Container(
          width: size,
          height: size,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            gradient: RadialGradient(
              colors: [color, color.withValues(alpha: 0.0)],
            ),
          ),
        );

    return Stack(
      children: [
        Positioned(
          top: -60,
          left: -50,
          child: orb(
            260,
            theme.isDark
                ? const Color(0xFF14532D).withValues(alpha: 0.30)
                : const Color(0xFFD9F99D).withValues(alpha: 0.65),
          ),
        ),
        Positioned(
          top: 120,
          right: -70,
          child: orb(
            280,
            theme.isDark
                ? const Color(0xFF115E59).withValues(alpha: 0.28)
                : const Color(0xFFCCFBF1).withValues(alpha: 0.65),
          ),
        ),
        Positioned(
          bottom: 100,
          left: -40,
          child: orb(
            260,
            theme.isDark
                ? const Color(0xFF84CC16).withValues(alpha: 0.14)
                : const Color(0xFFECFCCB).withValues(alpha: 0.70),
          ),
        ),
        child,
      ],
    );
  }
}

/// Page scaffold: liquid-glass background + ambient orbs + scrollable body.
class GlassPage extends StatelessWidget {
  final LiquidGlassTheme theme;
  final Widget child;
  final EdgeInsetsGeometry padding;
  final bool scrollable;
  final Widget? floatingActionButton;

  const GlassPage({
    super.key,
    required this.theme,
    required this.child,
    this.padding = const EdgeInsets.fromLTRB(20, 14, 20, 40),
    this.scrollable = true,
    this.floatingActionButton,
  });

  @override
  Widget build(BuildContext context) {
    final body = scrollable
        ? ListView(
            physics: const BouncingScrollPhysics(
                parent: AlwaysScrollableScrollPhysics()),
            padding: padding,
            children: [child],
          )
        : Padding(padding: padding, child: child);

    return Scaffold(
      backgroundColor: theme.pageBg,
      floatingActionButton: floatingActionButton,
      body: AmbientBackground(theme: theme, child: body),
    );
  }
}

/// Bottom clearance needed when a scrollable view sits behind [FloatingSplitGlassNavBar].
const double kFloatingNavBottomClearance = 108.0;

/// Borderless, un-filled [InputDecoration] for TextFields nested inside custom glass containers.
InputDecoration glassInputCollapseDecoration({
  String? hintText,
  TextStyle? hintStyle,
}) {
  return InputDecoration(
    hintText: hintText,
    hintStyle: hintStyle,
    filled: false,
    isDense: true,
    contentPadding: EdgeInsets.zero,
    border: InputBorder.none,
    enabledBorder: InputBorder.none,
    focusedBorder: InputBorder.none,
    errorBorder: InputBorder.none,
    focusedErrorBorder: InputBorder.none,
    disabledBorder: InputBorder.none,
  );
}

/// Section title style used across glass pages.
TextStyle glassTitle(LiquidGlassTheme t, {double size = 16.5}) => TextStyle(
      color: t.textPrimary,
      fontSize: size,
      fontWeight: FontWeight.w800,
    );

/// Small count badge used on glass cards.
Widget glassCountBadge(LiquidGlassTheme t, String text) {
  return Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
    decoration: BoxDecoration(
      color: t.limeButton.withValues(alpha: 0.2),
      borderRadius: BorderRadius.circular(12),
    ),
    child: Text(
      text,
      style: TextStyle(
        color: t.accentLime,
        fontSize: 11.5,
        fontWeight: FontWeight.w700,
      ),
    ),
  );
}

/// iOS-style tactile spring press wrapper.
class IOSSpringPressable extends StatefulWidget {
  final Widget child;
  final VoidCallback? onTap;

  const IOSSpringPressable({super.key, required this.child, this.onTap});

  @override
  State<IOSSpringPressable> createState() => _IOSSpringPressableState();
}

class _IOSSpringPressableState extends State<IOSSpringPressable> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTapDown: widget.onTap != null ? (_) => setState(() => _pressed = true) : null,
      onTapUp: widget.onTap != null
          ? (_) {
              setState(() => _pressed = false);
              HapticFeedback.selectionClick();
              widget.onTap?.call();
            }
          : null,
      onTapCancel: () => setState(() => _pressed = false),
      child: AnimatedScale(
        scale: _pressed ? 0.968 : 1.0,
        duration: Duration(milliseconds: _pressed ? 95 : 260),
        curve: _pressed ? Curves.easeOut : Curves.elasticOut,
        child: widget.child,
      ),
    );
  }
}

/// Reusable iOS Liquid Glass Container.
class LiquidGlassSurface extends StatelessWidget {
  final Widget child;
  final AdaptiveGlassPalette palette;
  final bool selected;
  final double borderRadius;
  final EdgeInsetsGeometry padding;
  final EdgeInsetsGeometry? margin;

  const LiquidGlassSurface({
    super.key,
    required this.child,
    required this.palette,
    this.selected = false,
    this.borderRadius = 22,
    this.padding = const EdgeInsets.all(18),
    this.margin,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: margin,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(borderRadius),
        boxShadow: palette.cardShadow(selected),
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(borderRadius),
        child: BackdropFilter(
          filter: ImageFilter.blur(
            sigmaX: palette.isDark ? 10 : 26,
            sigmaY: palette.isDark ? 10 : 26,
          ),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 260),
            curve: Curves.easeOutCubic,
            padding: padding,
            decoration: BoxDecoration(
              gradient: palette.cardGradient(selected),
              borderRadius: BorderRadius.circular(borderRadius),
              border: Border.all(
                color: palette.cardBorder(selected),
                width: selected ? 1.8 : 1.2,
              ),
            ),
            child: child,
          ),
        ),
      ),
    );
  }
}
