/** @type {import('tailwindcss').Config} */
const shadowSm =
  '0 1px 2px 0 rgba(74, 63, 44, 0.06), 0 1px 3px -1px rgba(74, 63, 44, 0.05)';
const shadowMd =
  '0 1px 2px rgba(74, 63, 44, 0.05), 0 12px 28px -20px rgba(74, 63, 44, 0.28)';
const shadowLg =
  '0 2px 4px -2px rgba(74, 63, 44, 0.06), 0 24px 48px -28px rgba(74, 63, 44, 0.32)';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#FAF6EE',
        surface: '#FFFDF8',
        note: '#F5EDDF',
        'paper-deep': '#F1E9DB',
        ink: '#2B2A26',
        muted: '#5C5A50',
        line: '#E9E1D3',
        'line-strong': '#DACFBD',
        green: {
          DEFAULT: '#3F6B50',
          deep: '#31543F',
          mid: '#59836B',
          soft: '#EAF1E7',
          tint: '#F2F6EF',
        },
        amber: {
          DEFAULT: '#7A5314',
          deep: '#63420E',
          soft: '#FBF0DD',
          line: '#E3C98F',
        },
        rose: {
          DEFAULT: '#8F3B32',
          soft: '#FAECE9',
          line: '#E7C6C0',
        },
      },
      fontFamily: {
        sans: [
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei"',
          '"Noto Sans SC"',
          'system-ui',
          'sans-serif',
        ],
      },
      borderRadius: {
        card: '24px',
        control: '16px',
      },
      boxShadow: {
        sm: shadowSm,
        md: shadowMd,
        lg: shadowLg,
        // 旧令牌映射到三档，保持既有视图不变
        lift: shadowSm,
        card: shadowMd,
        soft: shadowLg,
        button:
          'inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 1px 2px rgba(74, 63, 44, 0.18)',
      },
    },
  },
  plugins: [],
};
