import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

class OfflineQueue {
  static const _key = 'pending_attendance_marks';

  Future<List<Map<String, dynamic>>> all() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_key);
    if (raw == null || raw.isEmpty) return [];

    final decoded = jsonDecode(raw);
    if (decoded is! List) return [];

    return decoded.whereType<Map<String, dynamic>>().toList();
  }

  Future<void> add(Map<String, dynamic> item) async {
    final items = await all();
    items.add(item);
    await _save(items);
  }

  Future<void> replaceAll(List<Map<String, dynamic>> items) async {
    await _save(items);
  }

  Future<void> _save(List<Map<String, dynamic>> items) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_key, jsonEncode(items));
  }
}
