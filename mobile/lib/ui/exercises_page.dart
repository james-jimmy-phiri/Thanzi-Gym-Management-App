import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:thanzi_gym/api/api_client.dart';
import 'package:thanzi_gym/ui/glass_ui.dart';

/// Exercise library grouped by body-part category.
/// The list is cached on-device (SharedPreferences) so members can browse it
/// offline without hitting the server on every open.
class ExercisesPage extends StatefulWidget {
  const ExercisesPage({super.key, required this.apiClient, this.embedded = false});

  final ApiClient apiClient;
  final bool embedded;

  @override
  State<ExercisesPage> createState() => _ExercisesPageState();
}

class _ExercisesPageState extends State<ExercisesPage> {
  static const _cacheKey = 'exercises_cache_v1';

  List<String> _categories = [];
  Map<String, List<Map<String, dynamic>>> _groups = {};
  String _query = '';
  String? _selectedCategory;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    // Show cached data instantly, then refresh from the server.
    await _loadCache();
    if (!mounted) return;
    setState(() => _loading = _groups.isEmpty);
    try {
      final data = await widget.apiClient.get('/client/exercises');
      final categories = (data['categories'] as List? ?? []).cast<String>();
      final rawGroups = data['exercises'] as Map? ?? {};
      final groups = <String, List<Map<String, dynamic>>>{};
      rawGroups.forEach((key, value) {
        if (value is List) {
          groups[key.toString()] = value
              .whereType<Map>()
              .map((e) => e.map((k, v) => MapEntry(k.toString(), v)))
              .toList();
        }
      });
      await _saveCache(categories, groups);
      if (!mounted) return;
      setState(() {
        _categories = categories;
        _groups = groups;
        _loading = false;
        _error = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        if (_groups.isEmpty) {
          _error = e is ApiException ? e.message : 'Could not load exercises.';
        }
      });
    }
  }

  Future<void> _loadCache() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_cacheKey);
    if (raw == null || raw.isEmpty) return;
    try {
      final decoded = jsonDecode(raw) as Map<String, dynamic>;
      final categories = (decoded['categories'] as List? ?? []).cast<String>();
      final rawGroups = decoded['groups'] as Map? ?? {};
      final groups = <String, List<Map<String, dynamic>>>{};
      rawGroups.forEach((key, value) {
        if (value is List) {
          groups[key.toString()] = value
              .whereType<Map>()
              .map((e) => e.map((k, v) => MapEntry(k.toString(), v)))
              .toList();
        }
      });
      if (mounted && categories.isNotEmpty) {
        setState(() {
          _categories = categories;
          _groups = groups;
        });
      }
    } catch (_) {}
  }

  Future<void> _saveCache(
    List<String> categories,
    Map<String, List<Map<String, dynamic>>> groups,
  ) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      _cacheKey,
      jsonEncode({
        'categories': categories,
        'groups': groups,
      }),
    );
  }

  bool _matches(Map<String, dynamic> exercise) {
    if (_query.isEmpty) return true;
    final q = _query.toLowerCase();
    return (exercise['name']?.toString().toLowerCase().contains(q) ?? false) ||
        (exercise['muscle_group']?.toString().toLowerCase().contains(q) ?? false) ||
        (exercise['description']?.toString().toLowerCase().contains(q) ?? false);
  }

  @override
  Widget build(BuildContext context) {
    final theme = LiquidGlassTheme.of(context);

    final visibleCategories = _categories.where((c) {
      if (_selectedCategory != null && _selectedCategory != 'All' && c != _selectedCategory) {
        return false;
      }
      return (_groups[c] ?? []).any(_matches);
    }).toList();

    final content = Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          child: TextField(
            decoration: InputDecoration(
              hintText: 'Search exercises…',
              prefixIcon: const Icon(Icons.search, size: 20),
              isDense: true,
              filled: true,
              fillColor: theme.isDark
                  ? Colors.white.withValues(alpha: 0.06)
                  : Colors.white.withValues(alpha: 0.7),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: BorderSide.none,
              ),
            ),
            onChanged: (v) => setState(() => _query = v.trim()),
          ),
        ),
        SizedBox(
          height: 44,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            children: [
              _chip('All', _selectedCategory == null || _selectedCategory == 'All',
                  () => setState(() => _selectedCategory = 'All')),
              ..._categories.map(
                (c) => _chip(
                  c,
                  _selectedCategory == c,
                  () => setState(() => _selectedCategory = c),
                ),
              ),
            ],
          ),
        ),
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : _error != null && _groups.isEmpty
                  ? Center(
                      child: Padding(
                        padding: const EdgeInsets.all(24),
                        child: Text(
                          _error!,
                          textAlign: TextAlign.center,
                          style: TextStyle(color: theme.textSecondary),
                        ),
                      ),
                    )
                  : visibleCategories.isEmpty
                      ? Center(
                          child: Text(
                            _query.isEmpty ? 'No exercises found.' : 'No exercises match your search.',
                            style: TextStyle(color: theme.textSecondary),
                          ),
                        )
                      : ListView(
                          padding: EdgeInsets.fromLTRB(
                            16,
                            8,
                            16,
                            widget.embedded ? kFloatingNavBottomClearance : 24,
                          ),
                          children: [
                            for (final category in visibleCategories)
                              _categorySection(category),
                          ],
                        ),
        ),
      ],
    );

    if (widget.embedded) return content;

    return Scaffold(
      backgroundColor: theme.pageBg,
      appBar: AppBar(title: const Text('Exercises')),
      body: AmbientBackground(theme: theme, child: content),
    );
  }

  Widget _chip(String label, bool selected, VoidCallback onTap) {
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: ChoiceChip(
        label: Text(label),
        selected: selected,
        onSelected: (_) => onTap(),
        visualDensity: VisualDensity.compact,
      ),
    );
  }

  Widget _categorySection(String category) {
    final items = (_groups[category] ?? []).where(_matches).toList();
    if (items.isEmpty) return const SizedBox.shrink();
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      clipBehavior: Clip.antiAlias,
      child: ExpansionTile(
        initiallyExpanded: _selectedCategory == category,
        tilePadding: const EdgeInsets.symmetric(horizontal: 16),
        title: Text(
          category,
          style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
        ),
        subtitle: Text('${items.length} exercise${items.length == 1 ? '' : 's'}'),
        children: [
          for (final exercise in items)
            ListTile(
              dense: true,
              contentPadding: const EdgeInsets.symmetric(horizontal: 20),
              leading: const Icon(Icons.fitness_center, size: 18),
              title: Text(
                exercise['name']?.toString() ?? '',
                style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500),
              ),
              subtitle: Text(
                [
                  if ((exercise['muscle_group'] ?? '').toString().isNotEmpty)
                    exercise['muscle_group'].toString(),
                  if ((exercise['description'] ?? '').toString().isNotEmpty)
                    exercise['description'].toString(),
                ].join(' — '),
                style: const TextStyle(fontSize: 12),
              ),
            ),
        ],
      ),
    );
  }
}
