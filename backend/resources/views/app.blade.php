<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        <title inertia>{{ config('app.name', 'Laravel') }}</title>

        <script>
            (function () {
                try {
                    var mode = localStorage.getItem('gym-theme-mode') || 'light';
                    var accent = localStorage.getItem('gym-accent') || 'violet';
                    var dark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
                    var accents = {
                        lime: ['#a3e635', '#4d7c0f', '#1a2e05'],
                        emerald: ['#34d399', '#047857', '#022c22'],
                        sky: ['#38bdf8', '#0369a1', '#082f49'],
                        violet: ['#8b5cf6', '#6d28d9', '#ffffff'],
                        amber: ['#fbbf24', '#b45309', '#451a03'],
                        rose: ['#fb7185', '#be123c', '#4c0519'],
                    };
                    var c = accents[accent] || accents.violet;
                    var root = document.documentElement;
                    if (dark) root.classList.add('dark');
                    root.style.setProperty('--accent', c[0]);
                    root.style.setProperty('--accent-strong', c[1]);
                    root.style.setProperty('--accent-ink', c[2]);
                } catch (e) {}
            })();
        </script>

        <!-- Fonts -->
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Wix+Madefor+Display:wght@400;500;600;700&family=Instrument+Sans:wght@400;500;600;700&family=Spline+Sans+Mono:wght@400;500&family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap" rel="stylesheet" />

        <!-- Scripts -->
        @routes
        @viteReactRefresh
        @vite(['resources/js/app.tsx', "resources/js/Pages/{$page['component']}.tsx"])
        @inertiaHead
    </head>
    <body class="font-sans antialiased">
        @inertia
    </body>
</html>
