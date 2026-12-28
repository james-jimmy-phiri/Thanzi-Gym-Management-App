import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';
import 'package:thanzi_gym/api/api_client.dart';

/// Persists first-run onboarding answers locally (SharedPreferences) and
/// syncs them to the backend once the member logs in.
class OnboardingStore {
  OnboardingStore._();

  static const carouselDoneKey = 'onboarding_done';
  static const planDoneKey = 'onboarding_plan_done';
  static const detailsDoneKey = 'onboarding_details_done';
  static const _fitnessKey = 'onboarding_fitness';
  static const _detailsKey = 'onboarding_details';
  static const _syncKey = 'onboarding_synced';

  static Future<bool> isDone(String key) async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getBool(key) ?? false;
  }

  static Future<void> markDone(String key) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(key, true);
  }

  static Future<void> saveFitness(Map<String, dynamic> data) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_fitnessKey, jsonEncode(data));
  }

  static Future<void> saveDetails(Map<String, dynamic> data) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_detailsKey, jsonEncode(data));
  }

  /// Whether there is unsynced onboarding data waiting for a member login.
  static Future<bool> hasPendingSync() async {
    final prefs = await SharedPreferences.getInstance();
    if (prefs.getBool(_syncKey) ?? false) return false;
    return prefs.containsKey(_fitnessKey) || prefs.containsKey(_detailsKey);
  }

  /// Push stored onboarding answers to `PUT /client/onboarding`.
  /// Returns true when the data was accepted (or there was nothing to send).
  static Future<bool> syncIfPending(ApiClient api) async {
    final prefs = await SharedPreferences.getInstance();
    if (prefs.getBool(_syncKey) ?? false) return true;

    final fitnessRaw = prefs.getString(_fitnessKey);
    final detailsRaw = prefs.getString(_detailsKey);
    if (fitnessRaw == null && detailsRaw == null) return true;

    final body = <String, dynamic>{};
    if (fitnessRaw != null) {
      body['fitness_profile'] = jsonDecode(fitnessRaw);
    }
    if (detailsRaw != null) {
      final details = jsonDecode(detailsRaw) as Map<String, dynamic>;
      body.addAll(details);
    }

    try {
      await api.put('client/onboarding', body);
      await prefs.setBool(_syncKey, true);
      return true;
    } catch (_) {
      // Keep the data locally — sync will be retried on the next login.
      return false;
    }
  }
}
