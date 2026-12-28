import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

class SplitNavItem {
  final IconData icon;
  final IconData activeIcon;
  final String label;

  const SplitNavItem({
    required this.icon,
    required this.activeIcon,
    required this.label,
  });
}

/// Ultra-transparent iOS liquid glass navbar with a refractive lens
/// active bubble — floating split capsule + standalone "More" circle.
class FloatingSplitGlassNavBar extends StatelessWidget {
  final int currentIndex;
  final ValueChanged<int> onTap;
  final List<SplitNavItem> primaryItems;
  final SplitNavItem moreItem;

  const FloatingSplitGlassNavBar({
    super.key,
    required this.currentIndex,
    required this.onTap,
    required this.primaryItems,
    required this.moreItem,
  });

  @override
  Widget build(BuildContext context) {
    final bool isDark = Theme.of(context).brightness == Brightness.dark;
    final int moreIndex = primaryItems.length;
    final bool isPrimaryActive = currentIndex < moreIndex;
    final bool isMoreActive = currentIndex == moreIndex;

    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 0, 14, 12),
        child: Row(
          children: [
            Expanded(
              child: _UltraClearGlassShell(
                isDark: isDark,
                borderRadius: 38,
                child: LayoutBuilder(
                  builder: (context, constraints) {
                    final double tabWidth =
                        (constraints.maxWidth - 10) / primaryItems.length;

                    return Padding(
                      padding: const EdgeInsets.all(5),
                      child: Stack(
                        alignment: Alignment.centerLeft,
                        children: [
                          AnimatedPositioned(
                            duration: const Duration(milliseconds: 360),
                            curve: Curves.easeOutBack,
                            left: isPrimaryActive ? currentIndex * tabWidth : 0,
                            top: 0,
                            bottom: 0,
                            width: tabWidth,
                            child: AnimatedOpacity(
                              duration: const Duration(milliseconds: 200),
                              opacity: isPrimaryActive ? 1.0 : 0.0,
                              child: _RefractiveGlassLensBubble(
                                isDark: isDark,
                                borderRadius: 32,
                              ),
                            ),
                          ),
                          Row(
                            children: List.generate(primaryItems.length, (index) {
                              final item = primaryItems[index];
                              final bool selected = currentIndex == index;
                              return Expanded(
                                child: _GlassTabButtonContent(
                                  item: item,
                                  selected: selected,
                                  isDark: isDark,
                                  onTap: () {
                                    HapticFeedback.selectionClick();
                                    onTap(index);
                                  },
                                ),
                              );
                            }),
                          ),
                        ],
                      ),
                    );
                  },
                ),
              ),
            ),

            const SizedBox(width: 10),

            _UltraClearGlassShell(
              isDark: isDark,
              borderRadius: 38,
              width: 72,
              child: Padding(
                padding: const EdgeInsets.all(5),
                child: Stack(
                  alignment: Alignment.center,
                  children: [
                    AnimatedScale(
                      scale: isMoreActive ? 1.0 : 0.7,
                      duration: const Duration(milliseconds: 280),
                      curve: Curves.easeOutBack,
                      child: AnimatedOpacity(
                        duration: const Duration(milliseconds: 180),
                        opacity: isMoreActive ? 1.0 : 0.0,
                        child: _RefractiveGlassLensBubble(
                          isDark: isDark,
                          borderRadius: 32,
                        ),
                      ),
                    ),
                    _GlassTabButtonContent(
                      item: moreItem,
                      selected: isMoreActive,
                      isDark: isDark,
                      onTap: () {
                        HapticFeedback.selectionClick();
                        onTap(moreIndex);
                      },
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
}

class _UltraClearGlassShell extends StatelessWidget {
  final bool isDark;
  final double borderRadius;
  final double? width;
  final Widget child;

  const _UltraClearGlassShell({
    required this.isDark,
    required this.borderRadius,
    required this.child,
    this.width,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: width,
      height: 72,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(borderRadius),
        boxShadow: [
          BoxShadow(
            color: isDark
                ? Colors.black.withValues(alpha: 0.38)
                : const Color(0xFF1E1633).withValues(alpha: 0.08),
            blurRadius: 24,
            offset: const Offset(0, 10),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(borderRadius),
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 14, sigmaY: 14),
          child: CustomPaint(
            foregroundPainter: _SpecularRimPainter(
              borderRadius: borderRadius,
              isDark: isDark,
              strokeWidth: 1.25,
            ),
            child: Container(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(borderRadius),
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: isDark
                      ? [
                          Colors.white.withValues(alpha: 0.11),
                          Colors.white.withValues(alpha: 0.04),
                        ]
                      : [
                          Colors.white.withValues(alpha: 0.30),
                          Colors.white.withValues(alpha: 0.14),
                        ],
                ),
              ),
              child: child,
            ),
          ),
        ),
      ),
    );
  }
}

class _RefractiveGlassLensBubble extends StatelessWidget {
  final bool isDark;
  final double borderRadius;

  const _RefractiveGlassLensBubble({
    required this.isDark,
    required this.borderRadius,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(borderRadius),
        boxShadow: [
          BoxShadow(
            color: isDark
                ? Colors.black.withValues(alpha: 0.42)
                : const Color(0xFF281D45).withValues(alpha: 0.12),
            blurRadius: 14,
            offset: const Offset(0, 5),
          ),
          BoxShadow(
            color: Colors.white.withValues(alpha: isDark ? 0.10 : 0.45),
            blurRadius: 6,
            spreadRadius: -1,
            offset: const Offset(0, -1),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(borderRadius),
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 8, sigmaY: 8),
          child: CustomPaint(
            foregroundPainter: _SpecularRimPainter(
              borderRadius: borderRadius,
              isDark: isDark,
              strokeWidth: 1.6,
              isActiveLens: true,
            ),
            child: Container(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(borderRadius),
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  stops: const [0.0, 0.36, 0.68, 1.0],
                  colors: isDark
                      ? [
                          Colors.white.withValues(alpha: 0.28),
                          Colors.white.withValues(alpha: 0.06),
                          Colors.white.withValues(alpha: 0.03),
                          Colors.white.withValues(alpha: 0.18),
                        ]
                      : [
                          Colors.white.withValues(alpha: 0.62),
                          Colors.white.withValues(alpha: 0.14),
                          Colors.white.withValues(alpha: 0.08),
                          Colors.white.withValues(alpha: 0.44),
                        ],
                ),
              ),
              child: Align(
                alignment: Alignment.topCenter,
                child: Container(
                  height: 18,
                  margin: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(20),
                    gradient: LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: [
                        Colors.white.withValues(alpha: isDark ? 0.26 : 0.65),
                        Colors.white.withValues(alpha: 0.0),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _SpecularRimPainter extends CustomPainter {
  final double borderRadius;
  final bool isDark;
  final double strokeWidth;
  final bool isActiveLens;

  const _SpecularRimPainter({
    required this.borderRadius,
    required this.isDark,
    this.strokeWidth = 1.3,
    this.isActiveLens = false,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final Rect rect = Offset.zero & size;
    final RRect rrect = RRect.fromRectAndRadius(
      rect.deflate(strokeWidth / 2),
      Radius.circular(borderRadius),
    );

    final Paint rimPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth
      ..shader = LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        stops: const [0.0, 0.35, 0.65, 1.0],
        colors: isActiveLens
            ? [
                Colors.white.withValues(alpha: isDark ? 0.75 : 0.98),
                Colors.white.withValues(alpha: isDark ? 0.14 : 0.32),
                const Color(0xFFD6CCFF).withValues(alpha: isDark ? 0.18 : 0.36),
                Colors.white.withValues(alpha: isDark ? 0.55 : 0.90),
              ]
            : [
                Colors.white.withValues(alpha: isDark ? 0.38 : 0.85),
                Colors.white.withValues(alpha: isDark ? 0.08 : 0.25),
                Colors.white.withValues(alpha: isDark ? 0.06 : 0.22),
                Colors.white.withValues(alpha: isDark ? 0.28 : 0.72),
              ],
      ).createShader(rect);

    canvas.drawRRect(rrect, rimPaint);
  }

  @override
  bool shouldRepaint(covariant _SpecularRimPainter oldDelegate) =>
      oldDelegate.isDark != isDark || oldDelegate.isActiveLens != isActiveLens;
}

class _GlassTabButtonContent extends StatefulWidget {
  final SplitNavItem item;
  final bool selected;
  final bool isDark;
  final VoidCallback onTap;

  const _GlassTabButtonContent({
    required this.item,
    required this.selected,
    required this.isDark,
    required this.onTap,
  });

  @override
  State<_GlassTabButtonContent> createState() => _GlassTabButtonContentState();
}

class _GlassTabButtonContentState extends State<_GlassTabButtonContent> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    final Color activeInk =
        widget.isDark ? Colors.white : const Color(0xFF1F1830);
    final Color inactiveInk = widget.isDark
        ? Colors.white.withValues(alpha: 0.65)
        : const Color(0xFF3E384D).withValues(alpha: 0.78);

    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTapDown: (_) => setState(() => _pressed = true),
      onTapUp: (_) {
        setState(() => _pressed = false);
        widget.onTap();
      },
      onTapCancel: () => setState(() => _pressed = false),
      child: AnimatedScale(
        scale: _pressed ? 0.90 : (widget.selected ? 1.03 : 1.0),
        duration: Duration(milliseconds: _pressed ? 85 : 260),
        curve: _pressed ? Curves.easeOut : Curves.elasticOut,
        child: SizedBox(
          height: double.infinity,
          width: double.infinity,
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                widget.selected ? widget.item.activeIcon : widget.item.icon,
                size: 21,
                color: widget.selected ? activeInk : inactiveInk,
              ),
              const SizedBox(height: 3),
              Text(
                widget.item.label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 10.5,
                  fontWeight: widget.selected ? FontWeight.w800 : FontWeight.w600,
                  color: widget.selected ? activeInk : inactiveInk,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
