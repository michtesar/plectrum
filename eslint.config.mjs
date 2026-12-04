import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import prettierConfig from 'eslint-config-prettier';

const noHardcodedUiTextPlugin = {
  rules: {
    'no-hardcoded-jsx-text': {
      meta: {
        type: 'problem',
        docs: {
          description: 'Disallow hardcoded user-facing JSX text; use i18n t() instead.',
        },
        schema: [],
      },
      create(context) {
        return {
          JSXText(node) {
            const cleaned = node.value.replace(/\s+/g, ' ').trim();
            if (!cleaned) return;
            if (/^[\d\s%:/·•—–\-\u2212+×⟳▶■❚❚✓✕…().,!?]+$/.test(cleaned)) return;
            context.report({
              node,
              message: `Hardcoded JSX text "${cleaned}" must be externalised through i18n t().`,
            });
          },
        };
      },
    },
  },
};

export default tseslint.config(
  {
    ignores: [
      'out/**',
      'dist/**',
      'release/**',
      'node_modules/**',
      'docs/**',
      'tests/fixtures/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2023,
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    plugins: {
      'react-hooks': reactHooks,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    files: ['src/renderer/**/*.tsx'],
    plugins: {
      'plectrum-i18n': noHardcodedUiTextPlugin,
    },
    rules: {
      'plectrum-i18n/no-hardcoded-jsx-text': 'error',
    },
  },
  prettierConfig,
);
