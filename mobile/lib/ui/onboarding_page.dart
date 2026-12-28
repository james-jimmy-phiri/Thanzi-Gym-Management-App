import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

class _OnboardingPageData {
  final String imagePath;
  final String title;
  final String subtitle;
  final String buttonText;
  final IconData buttonIcon;

  const _OnboardingPageData({
    required this.imagePath,
    required this.title,
    required this.subtitle,
    required this.buttonText,
    this.buttonIcon = Icons.arrow_forward_rounded,
  });
}

/// First-run onboarding carousel. Calls [onFinished] when the user completes it.
class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key, required this.onFinished});

  final VoidCallback onFinished;

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final PageController _pageController = PageController();
  int _currentPage = 0;

  static const Color _neonLime = Color(0xFFDDFB21);

  final List<_OnboardingPageData> _pages = const [
    _OnboardingPageData(
      imagePath: 'assets/images/It Feels Like My Muscles Are Waking Up and Working.jpg',
      title: 'Energize\nYour Life',
      subtitle: 'Find the perfect workout tailored to your specific goals.',
      buttonText: "Let's Go",
      buttonIcon: Icons.arrow_forward_rounded,
    ),
    _OnboardingPageData(
      imagePath: 'assets/images/download (5).jpg',
      title: 'Push Your\nLimits',
      subtitle: 'Track every rep, set, and milestone with real-time intensity.',
      buttonText: 'Keep Pushing',
      buttonIcon: Icons.arrow_forward_rounded,
    ),
    _OnboardingPageData(
      imagePath: 'assets/images/Home.jpg',
      title: 'Unleash\nYour Power',
      subtitle: 'High-impact conditioning routines designed to build raw grit.',
      buttonText: 'Almost Ready',
      buttonIcon: Icons.bolt_rounded,
    ),
    _OnboardingPageData(
      imagePath: 'assets/images/download (7).jpg',
      title: 'Achieve\nYour Goals',
      subtitle: 'Your personalized fitness journey starts right here, right now.',
      buttonText: 'Start Training',
      buttonIcon: Icons.check_rounded,
    ),
  ];

  @override
  void initState() {
    super.initState();
    SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      statusBarIconBrightness: Brightness.light,
    ));
  }

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  void _handleNext() {
    if (_currentPage < _pages.length - 1) {
      _pageController.nextPage(
        duration: const Duration(milliseconds: 420),
        curve: Curves.easeInOutCubic,
      );
    } else {
      widget.onFinished();
    }
  }

  @override
  Widget build(BuildContext context) {
    final currentData = _pages[_currentPage];

    return Scaffold(
      backgroundColor: Colors.black,
      body: Stack(
        children: [
          PageView.builder(
            controller: _pageController,
            itemCount: _pages.length,
            onPageChanged: (index) {
              setState(() => _currentPage = index);
            },
            itemBuilder: (context, index) {
              return Stack(
                fit: StackFit.expand,
                children: [
                  Image.asset(
                    _pages[index].imagePath,
                    fit: BoxFit.cover,
                    alignment: Alignment.topCenter,
                  ),
                  Container(
                    decoration: const BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        stops: [0.0, 0.45, 0.78, 1.0],
                        colors: [
                          Color(0x33000000),
                          Color(0x1A000000),
                          Color(0xCC000000),
                          Color(0xF2000000),
                        ],
                      ),
                    ),
                  ),
                ],
              );
            },
          ),

          if (_currentPage < _pages.length - 1)
            Positioned(
              top: MediaQuery.of(context).padding.top + 12,
              right: 20,
              child: TextButton(
                onPressed: () {
                  _pageController.animateToPage(
                    _pages.length - 1,
                    duration: const Duration(milliseconds: 450),
                    curve: Curves.easeInOutCubic,
                  );
                },
                child: const Text(
                  'Skip',
                  style: TextStyle(
                    color: Colors.white70,
                    fontSize: 15,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ),
            ),

          Positioned(
            left: 24,
            right: 24,
            bottom: MediaQuery.of(context).padding.bottom + 28,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                AnimatedSwitcher(
                  duration: const Duration(milliseconds: 300),
                  transitionBuilder: (child, animation) => FadeTransition(
                    opacity: animation,
                    child: SlideTransition(
                      position: Tween<Offset>(
                        begin: const Offset(0.05, 0),
                        end: Offset.zero,
                      ).animate(animation),
                      child: child,
                    ),
                  ),
                  child: Column(
                    key: ValueKey(_currentPage),
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        currentData.title,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 44,
                          fontWeight: FontWeight.w700,
                          height: 1.08,
                          letterSpacing: -1.0,
                        ),
                      ),
                      const SizedBox(height: 14),
                      SizedBox(
                        width: 260,
                        child: Text(
                          currentData.subtitle,
                          style: const TextStyle(
                            color: Color(0xFFD0D5DD),
                            fontSize: 15,
                            fontWeight: FontWeight.w400,
                            height: 1.45,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),

                const SizedBox(height: 22),

                Row(
                  children: List.generate(_pages.length, (index) {
                    final bool isActive = index == _currentPage;
                    return AnimatedContainer(
                      duration: const Duration(milliseconds: 300),
                      curve: Curves.easeOutCubic,
                      margin: const EdgeInsets.only(right: 8),
                      height: 5,
                      width: isActive ? 28 : 8,
                      decoration: BoxDecoration(
                        color: isActive ? _neonLime : Colors.white.withValues(alpha: 0.35),
                        borderRadius: BorderRadius.circular(10),
                      ),
                    );
                  }),
                ),

                const SizedBox(height: 30),

                GestureDetector(
                  onTap: _handleNext,
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(40),
                    child: BackdropFilter(
                      filter: ImageFilter.blur(sigmaX: 12, sigmaY: 12),
                      child: Container(
                        height: 68,
                        width: double.infinity,
                        padding: const EdgeInsets.only(left: 24, right: 8),
                        decoration: BoxDecoration(
                          color: const Color(0xFF141414).withValues(alpha: 0.82),
                          borderRadius: BorderRadius.circular(40),
                          border: Border.all(
                            color: Colors.white.withValues(alpha: 0.08),
                            width: 1,
                          ),
                        ),
                        child: Stack(
                          alignment: Alignment.center,
                          children: [
                            AnimatedSwitcher(
                              duration: const Duration(milliseconds: 250),
                              child: Text(
                                currentData.buttonText,
                                key: ValueKey(currentData.buttonText),
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 17,
                                  fontWeight: FontWeight.w600,
                                  letterSpacing: 0.2,
                                ),
                              ),
                            ),
                            Align(
                              alignment: Alignment.centerRight,
                              child: AnimatedContainer(
                                duration: const Duration(milliseconds: 300),
                                width: 52,
                                height: 52,
                                decoration: const BoxDecoration(
                                  color: _neonLime,
                                  shape: BoxShape.circle,
                                ),
                                child: Icon(
                                  currentData.buttonIcon,
                                  color: const Color(0xFF111111),
                                  size: 24,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
