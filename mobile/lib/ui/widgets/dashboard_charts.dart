import 'dart:math' as math;

import 'package:flutter/material.dart';

class SeriesPoint {
  const SeriesPoint({required this.label, required this.value});

  final String label;
  final double value;
}

class RevenuePoint {
  const RevenuePoint({
    required this.label,
    required this.billed,
    required this.collected,
  });

  final String label;
  final double billed;
  final double collected;
}

class SliceItem {
  const SliceItem({required this.name, required this.value, this.color});

  final String name;
  final double value;
  final Color? color;
}

/// Smooth area chart for attendance trends (Days / Weeks / Months).
class AttendanceAreaChart extends StatelessWidget {
  const AttendanceAreaChart({
    super.key,
    required this.points,
    required this.color,
  });

  final List<SeriesPoint> points;
  final Color color;

  @override
  Widget build(BuildContext context) {
    if (points.isEmpty) {
      return const SizedBox(
        height: 160,
        child: Center(child: Text('No attendance data yet.')),
      );
    }

    final scheme = Theme.of(context).colorScheme;
    final gridColor = scheme.outlineVariant.withValues(alpha: 0.45);
    final labelColor = scheme.onSurfaceVariant;

    return Column(
      children: [
        SizedBox(
          height: 160,
          width: double.infinity,
          child: CustomPaint(
            painter: _AreaChartPainter(
              points: points,
              lineColor: color,
              gridColor: gridColor,
              labelColor: labelColor,
            ),
          ),
        ),
        const SizedBox(height: 6),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: _pickAxisLabels(points)
              .map(
                (label) => Text(
                  label,
                  style: TextStyle(fontSize: 10, color: labelColor),
                ),
              )
              .toList(),
        ),
      ],
    );
  }

  List<String> _pickAxisLabels(List<SeriesPoint> items) {
    if (items.length <= 7) {
      return items.map((e) => e.label).toList();
    }
    const maxLabels = 6;
    final step = (items.length - 1) / (maxLabels - 1);
    return List.generate(
      maxLabels,
      (i) => items[(i * step).round().clamp(0, items.length - 1)].label,
    );
  }
}

class _AreaChartPainter extends CustomPainter {
  _AreaChartPainter({
    required this.points,
    required this.lineColor,
    required this.gridColor,
    required this.labelColor,
  });

  final List<SeriesPoint> points;
  final Color lineColor;
  final Color gridColor;
  final Color labelColor;

  @override
  void paint(Canvas canvas, Size size) {
    const leftPad = 28.0;
    const topPad = 10.0;
    const bottomPad = 6.0;
    final chartW = math.max(1.0, size.width - leftPad - 6);
    final chartH = math.max(1.0, size.height - topPad - bottomPad);

    final rawMax = points.fold<double>(0, (m, p) => math.max(m, p.value));
    final maxVal = rawMax <= 0 ? 4.0 : (rawMax * 1.15).ceilToDouble();

    final gridPaint = Paint()
      ..color = gridColor
      ..strokeWidth = 1;

    final tp = TextPainter(textDirection: TextDirection.ltr);
    for (var i = 0; i <= 3; i++) {
      final frac = i / 3;
      final y = topPad + chartH - (frac * chartH);
      canvas.drawLine(Offset(leftPad, y), Offset(leftPad + chartW, y), gridPaint);

      final v = (maxVal * frac).round();
      tp.text = TextSpan(
        text: '$v',
        style: TextStyle(fontSize: 10, color: labelColor),
      );
      tp.layout();
      tp.paint(canvas, Offset(0, y - tp.height / 2));
    }

    final coords = <Offset>[];
    final denom = math.max(1, points.length - 1);
    for (var i = 0; i < points.length; i++) {
      final x = leftPad + (points.length == 1 ? chartW / 2 : (i / denom) * chartW);
      final y = topPad + chartH - ((points[i].value / maxVal) * chartH);
      coords.add(Offset(x, y));
    }

    if (coords.isEmpty) return;

    final linePath = Path()..moveTo(coords.first.dx, coords.first.dy);
    for (var i = 1; i < coords.length; i++) {
      final prev = coords[i - 1];
      final curr = coords[i];
      final midX = (prev.dx + curr.dx) / 2;
      linePath.cubicTo(midX, prev.dy, midX, curr.dy, curr.dx, curr.dy);
    }

    final fillPath = Path.from(linePath)
      ..lineTo(coords.last.dx, topPad + chartH)
      ..lineTo(coords.first.dx, topPad + chartH)
      ..close();

    final fillPaint = Paint()
      ..shader = LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [
          lineColor.withValues(alpha: 0.30),
          lineColor.withValues(alpha: 0.02),
        ],
      ).createShader(Rect.fromLTWH(leftPad, topPad, chartW, chartH));

    canvas.drawPath(fillPath, fillPaint);

    final strokePaint = Paint()
      ..color = lineColor
      ..strokeWidth = 2.5
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    canvas.drawPath(linePath, strokePaint);

    final dotPaint = Paint()..color = lineColor;
    if (coords.length <= 14) {
      for (final p in coords) {
        canvas.drawCircle(p, 3, dotPaint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant _AreaChartPainter oldDelegate) =>
      oldDelegate.points != points || oldDelegate.lineColor != lineColor;
}

/// Donut chart for subscription breakdown with legend.
class SubscriptionDonutChart extends StatelessWidget {
  const SubscriptionDonutChart({super.key, required this.items});

  final List<SliceItem> items;

  static const palette = [
    Color(0xFF543996),
    Color(0xFF10B981),
    Color(0xFF4A649D),
    Color(0xFFF59E0B),
    Color(0xFFEF4444),
    Color(0xFF8B5CF6),
    Color(0xFF64748B),
  ];

  @override
  Widget build(BuildContext context) {
    final total = items.fold<double>(0, (sum, i) => sum + i.value);
    if (total <= 0) {
      return const SizedBox(
        height: 120,
        child: Center(child: Text('No memberships yet.')),
      );
    }

    return Row(
      children: [
        SizedBox(
          width: 124,
          height: 124,
          child: CustomPaint(
            painter: _DonutPainter(items: items, total: total),
            child: Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    total.round().toString(),
                    style: Theme.of(context)
                        .textTheme
                        .titleLarge
                        ?.copyWith(fontWeight: FontWeight.bold),
                  ),
                  Text(
                    'Total',
                    style: Theme.of(context).textTheme.labelSmall,
                  ),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(width: 16),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: List.generate(items.length, (i) {
              final item = items[i];
              final pct = ((item.value / total) * 100).round();
              final c = item.color ?? palette[i % palette.length];
              return Padding(
                padding: const EdgeInsets.symmetric(vertical: 3),
                child: Row(
                  children: [
                    Container(
                      width: 10,
                      height: 10,
                      decoration: BoxDecoration(
                        color: c,
                        borderRadius: BorderRadius.circular(3),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        item.name,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                    ),
                    Text(
                      '${item.value.round()} ($pct%)',
                      style: Theme.of(context)
                          .textTheme
                          .bodySmall
                          ?.copyWith(fontWeight: FontWeight.w600),
                    ),
                  ],
                ),
              );
            }),
          ),
        ),
      ],
    );
  }
}

class _DonutPainter extends CustomPainter {
  _DonutPainter({required this.items, required this.total});

  final List<SliceItem> items;
  final double total;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = math.min(size.width, size.height) / 2 - 10;
    const strokeWidth = 18.0;
    const gap = 0.04;

    var startAngle = -math.pi / 2;
    for (var i = 0; i < items.length; i++) {
      final sweep = (items[i].value / total) * (2 * math.pi);
      if (sweep <= 0) continue;
      final paint = Paint()
        ..color =
            items[i].color ?? SubscriptionDonutChart.palette[i % SubscriptionDonutChart.palette.length]
        ..style = PaintingStyle.stroke
        ..strokeWidth = strokeWidth
        ..strokeCap = StrokeCap.butt;

      canvas.drawArc(
        Rect.fromCircle(center: center, radius: radius),
        startAngle + (items.length > 1 ? gap / 2 : 0),
        math.max(0.02, sweep - (items.length > 1 ? gap : 0)),
        false,
        paint,
      );
      startAngle += sweep;
    }
  }

  @override
  bool shouldRepaint(covariant _DonutPainter oldDelegate) =>
      oldDelegate.items != items || oldDelegate.total != total;
}

/// Horizontal bars for plan popularity.
class PlanBarChart extends StatelessWidget {
  const PlanBarChart({super.key, required this.items, required this.color});

  final List<SliceItem> items;
  final Color color;

  @override
  Widget build(BuildContext context) {
    if (items.isEmpty) {
      return const SizedBox(
        height: 120,
        child: Center(child: Text('No active plans yet.')),
      );
    }

    final maxVal = items.fold<double>(1, (m, i) => math.max(m, i.value));
    final trackColor = Theme.of(context).colorScheme.surfaceContainerHighest;

    return Column(
      children: items.map((item) {
        final frac = (item.value / maxVal).clamp(0.0, 1.0);
        return Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      item.name,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                  ),
                  Text(
                    '${item.value.round()}',
                    style: Theme.of(context)
                        .textTheme
                        .bodySmall
                        ?.copyWith(fontWeight: FontWeight.w700),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              ClipRRect(
                borderRadius: BorderRadius.circular(6),
                child: LinearProgressIndicator(
                  value: frac,
                  minHeight: 8,
                  backgroundColor: trackColor,
                  valueColor: AlwaysStoppedAnimation<Color>(color),
                ),
              ),
            ],
          ),
        );
      }).toList(),
    );
  }
}

/// Grouped bar chart for Billed vs Collected revenue.
class RevenueBarChart extends StatelessWidget {
  const RevenueBarChart({
    super.key,
    required this.points,
    required this.currency,
  });

  final List<RevenuePoint> points;
  final String currency;

  @override
  Widget build(BuildContext context) {
    if (points.isEmpty) {
      return const SizedBox(
        height: 120,
        child: Center(child: Text('No revenue data yet.')),
      );
    }

    const billedColor = Color(0xFF4A649D);
    const collectedColor = Color(0xFF10B981);
    final maxVal = points.fold<double>(
      1,
      (m, p) => math.max(m, math.max(p.billed, p.collected)),
    );
    final labelColor = Theme.of(context).colorScheme.onSurfaceVariant;

    return Column(
      children: [
        SizedBox(
          height: 150,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: points.map((p) {
              final billedH = (p.billed / maxVal).clamp(0.02, 1.0);
              final collH = (p.collected / maxVal).clamp(0.02, 1.0);
              return Expanded(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      Expanded(
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            Flexible(
                              child: FractionallySizedBox(
                                heightFactor: p.billed <= 0 ? 0.02 : billedH,
                                child: Container(
                                  width: 10,
                                  decoration: BoxDecoration(
                                    color: billedColor,
                                    borderRadius: BorderRadius.circular(3),
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(width: 3),
                            Flexible(
                              child: FractionallySizedBox(
                                heightFactor: p.collected <= 0 ? 0.02 : collH,
                                child: Container(
                                  width: 10,
                                  decoration: BoxDecoration(
                                    color: collectedColor,
                                    borderRadius: BorderRadius.circular(3),
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        p.label,
                        style: TextStyle(fontSize: 10, color: labelColor),
                      ),
                    ],
                  ),
                ),
              );
            }).toList(),
          ),
        ),
        const SizedBox(height: 10),
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            _legendDot(billedColor, 'Billed ($currency)'),
            const SizedBox(width: 16),
            _legendDot(collectedColor, 'Collected ($currency)'),
          ],
        ),
      ],
    );
  }

  Widget _legendDot(Color color, String label) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 10,
          height: 10,
          decoration: BoxDecoration(
            color: color,
            borderRadius: BorderRadius.circular(3),
          ),
        ),
        const SizedBox(width: 6),
        Text(label, style: const TextStyle(fontSize: 11)),
      ],
    );
  }
}
