import defaultTheme from 'tailwindcss/defaultTheme';
import forms from '@tailwindcss/forms';

/** @type {import('tailwindcss').Config} */
export default {
    darkMode: 'class',
    content: [
        './vendor/laravel/framework/src/Illuminate/Pagination/resources/views/*.blade.php',
        './storage/framework/views/*.php',
        './resources/views/**/*.blade.php',
        './resources/js/**/*.tsx',
    ],

    theme: {
        extend: {
            colors: {
                // W_core light palette
                brand: {
                    DEFAULT: '#543996',
                    dark: '#432B7D',
                    deep: '#3D1F7E',
                },
                link: '#4A649D',
                chip: '#627287',
                alert: '#E84C5B',
                canvas: '#F7F8FA',
                line: '#E5E8EC',
                ink: '#2B313B',
                'ink-variant': '#67707E',
                outline: '#8F98A6',
                'surface-low': '#F1F3F6',
                // W_core dark palette
                night: {
                    950: '#051425',
                    900: '#0D1C2D',
                    800: '#112031',
                    700: '#1C2B3C',
                    600: '#273648',
                    500: '#324154',
                    ink: '#EAF1FF',
                    variant: '#B8C8DE',
                    line: '#39485A',
                    link: '#AFC6FF',
                    primary: '#D0BCFF',
                },
            },
            borderRadius: {
                xs: '4px',
                sm: '6px',
                DEFAULT: '8px',
                md: '10px',
                lg: '12px',
                xl: '16px',
                '2xl': '20px',
                '3xl': '28px',
            },
            fontFamily: {
                sans: ['Inter', 'Instrument Sans', ...defaultTheme.fontFamily.sans],
                headline: ['Wix Madefor Display', ...defaultTheme.fontFamily.sans],
                mono: ['Spline Sans Mono', ...defaultTheme.fontFamily.mono],
            },
            fontSize: {
                'headline-lg': [
                    '24px',
                    { lineHeight: '32px', letterSpacing: '-0.2px', fontWeight: '600' },
                ],
                'headline-md': [
                    '20px',
                    { lineHeight: '28px', letterSpacing: '-0.15px', fontWeight: '600' },
                ],
                'headline-sm': [
                    '16px',
                    { lineHeight: '24px', letterSpacing: '0px', fontWeight: '600' },
                ],
                'title-md': [
                    '14px',
                    { lineHeight: '20px', letterSpacing: '0px', fontWeight: '600' },
                ],
                'title-sm': [
                    '13px',
                    { lineHeight: '18px', letterSpacing: '0.1px', fontWeight: '600' },
                ],
                'body-md': [
                    '13px',
                    { lineHeight: '20px', letterSpacing: '0px', fontWeight: '400' },
                ],
                'body-sm': [
                    '12px',
                    { lineHeight: '18px', letterSpacing: '0px', fontWeight: '400' },
                ],
                'label-lg': [
                    '12px',
                    { lineHeight: '16px', letterSpacing: '0.5px', fontWeight: '600' },
                ],
                'label-md': [
                    '12px',
                    { lineHeight: '16px', letterSpacing: '0.5px', fontWeight: '600' },
                ],
                'label-sm': [
                    '12px',
                    { lineHeight: '14px', letterSpacing: '0.6px', fontWeight: '600' },
                ],
                'mono-sm': [
                    '12px',
                    { lineHeight: '18px', letterSpacing: '0px', fontWeight: '400' },
                ],
            },
        },
    },

    plugins: [forms],
};
