import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:thanzi_gym/main.dart';

void main() {
  testWidgets('shows sign in screen when no session exists', (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues({});

    await tester.pumpWidget(const ThanziGymApp());
    await tester.pumpAndSettle();

    expect(find.text('Thanzi Gym'), findsWidgets);
    expect(find.text('Sign in to continue'), findsOneWidget);
    expect(find.text('Sign in'), findsWidgets);
  });
}
