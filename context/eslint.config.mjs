import { defineConfig } from 'eslint/config';
import globals from 'globals';
import eslintReact from '@eslint-react/eslint-plugin';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import importX from 'eslint-plugin-import-x';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import prettier from 'eslint-plugin-prettier';
import tseslint from 'typescript-eslint';

// Environment-specific configurations
import vitestConfig from './eslint.vitest.config.mjs';
import storybookConfig from './eslint.storybook.config.mjs';
import cypressConfig from './eslint.cypress.config.mjs';
import markdownConfig from './eslint.markdown.config.mjs';
import yamlConfig from './eslint.yaml.config.mjs';

export default defineConfig(
  // Global ignores
  {
    ignores: [
      '**/public/',
      '**/app/organ/*.y*ml',
      '**/app/templates/**/*.html',
      '**/app/static/js/maintenance/*.html',
      '**/__tests/fixtures/*.json',
      '**/*.fixture.json',
      '**/*.test.json',
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/*.bundle.js',
      '@storybook/types/dist',
      '**/storybook-static/**',
      '**/__tests__/**/*.fixture.*',
    ],
  },

  // Base ESLint recommended rules without conflicting with TypeScript rules
  tseslint.configs.eslintRecommended,

  jsxA11y.flatConfigs.recommended,
  
  // Shared configuration for all JS/JSX/TS/TSX files
  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    plugins: {
      'react-hooks': reactHooks,
      'import-x': importX,
      prettier,
    },
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
        CDN_URL: 'readonly',
        PACKAGE_VERSION: 'readonly',
        VITESSCE_VERSION: 'readonly',
        flaskData: 'readonly',
        groupsToken: 'readonly',
        isAuthenticated: 'readonly',
        userEmail: 'readonly',
        workspacesToken: 'readonly',
        userGroups: 'readonly',
      },
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        ecmaFeatures: {
          jsx: true,
        },
      },
    },
    settings: {
      'import-x/resolver-next': [
        createTypeScriptImportResolver({
          alwaysTryTypes: true,
          project: './tsconfig.json',
        }),
      ],
    },
    rules: {
      // React rules
      ...reactHooks.configs.recommended.rules,
      'jsx-a11y/no-autofocus': 'off', // Disabled as it doesn't account for MUI's autofocus prop

      // Import rules
      'import-x/no-extraneous-dependencies': 'error',

      // A11y rules
      'jsx-a11y/label-has-associated-control': [
        'error',
        {
          controlComponents: ['Switch'],
        },
      ],

      // General rules
      camelcase: 'off',
      'no-underscore-dangle': [
        'error',
        {
          allow: ['_id', '_source'],
        },
      ],
      'no-console': [
        'error',
        {
          allow: ['warn', 'error'],
        },
      ],
      'no-param-reassign': [
        'error',
        {
          ignorePropertyModificationsFor: ['state'],
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@mui/material',
              message:
                'Please import directly from @mui/material/[Component], e.g. `import Box from "@mui/material/Box"` to avoid tree-shaking issues.',
            },
          ],
          patterns: ['@mui/material/*/*'],
        },
      ],

      // Prettier
      'prettier/prettier': 'error',
    },
  },

  ...tseslint.configs.recommendedTypeChecked.map(config => ({
    ...config,
    files: ['**/*.{ts,tsx}'],
  })),
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: {
        // `projectService: true` (typescript-eslint v8.x) is meaningfully faster
        // than the explicit `project` pointer used here previously, especially
        // on partial runs from lint-staged: it auto-loads only the program
        // needed for the files being linted instead of the whole tsconfig.
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
        ecmaFeatures: {
          jsx: true,
        },
      },
    },
    rules: {
      // TypeScript-specific rules
      'no-shadow': 'off',
      '@typescript-eslint/no-shadow': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          ignoreRestSiblings: true,
        },
      ],
    },
  },
  // @eslint-react replaces eslint-plugin-react, which doesn't support ESLint 10. Type-checked, so TS
  // files only; app/static/js has no JS/JSX files.
  {
    ...eslintReact.configs['recommended-type-checked'],
    files: ['**/*.{ts,tsx}'],
  },
  {
    files: ['**/*.{ts,tsx}'],
    // @eslint-react also ships copies of the React team's hooks rules. Keep eslint-plugin-react-hooks
    // for those, so turn off the copies. Its disable-conflict preset does the reverse, so build the list from it.
    rules: Object.fromEntries(
      Object.keys(eslintReact.configs['disable-conflict-eslint-plugin-react-hooks'].rules)
        .map((rule) => rule.replace('react-hooks/', ''))
        .filter((rule) => rule in eslintReact.rules)
        .map((rule) => [`@eslint-react/${rule}`, 'off']),
    ),
  },
  // Build utilities configuration
  {
    files: ['**/build-utils/*.js'],
    rules: {
      '@typescript-eslint/no-var-requires': 'off',
      'import-x/no-extraneous-dependencies': 'off',
    },
  },
  // Environment-specific configurations
  ...vitestConfig,
  ...storybookConfig,
  ...cypressConfig,
  ...markdownConfig,
  ...yamlConfig,
);