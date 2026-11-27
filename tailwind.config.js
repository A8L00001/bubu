/** @type {import('tailwindcss').Config} */
const shadowSm =
  '0 1px 2px 0 rgba(74, 63, 44, 0.06), 0 1px 3px -1px rgba(74, 63, 44, 0.05)';
const shadowMd =
  '0 1px 2px rgba(74, 63, 44, 0.05), 0 12px 28px -20px rgba(74, 63, 44, 0.28)';
const shadowLg =
  '0 2px 4px -2px rgba(74, 63, 44, 0.06), 0 24px 48px -28px rgba(74, 63, 44, 0.32)';

const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: v('paper'),
        surface: v('surface'),
        note: v('note'),
        'paper-deep': v('paper-deep'),
        ink: v('ink'),
        muted: v('muted'),
        line: v('line'),
        'line-strong': v('line-strong'),
        'control-border': v('control-border'),
        'progress-todo': v('progress-todo'),
        peach: v('peach'),
        green: {
          DEFAULT: v('green'),
          deep: v('green-deep'),
          mid: v('green-mid'),
          soft: v('green-soft'),
          tint: v('green-tint'),
          200: v('green-200'),
        },
        'on-green': v('on-green'),
        amber: {
          DEFAULT: v('amber'),
          deep: v('amber-deep'),
          soft: v('amber-soft'),
          line: v('amber-line'),
          border: v('amber-border'),
          hover: v('amber-hover'),
        },
        rose: {
          DEFAULT: v('rose'),
          soft: v('rose-soft'),
          line: v('rose-line'),
        },
      },
      borderWidth: {
        1.5: '1.5px',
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