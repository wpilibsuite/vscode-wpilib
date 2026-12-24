import js from '@eslint/js';
import i18next from 'eslint-plugin-i18next';
import svelte from 'eslint-plugin-svelte';
import { defineConfig, globalIgnores } from 'eslint/config';
import path from 'path';
import tseslint from 'typescript-eslint';

// Require user-facing strings to be wrapped in vscode.l10n.t() (host) or
// l10n.t() from @vscode/l10n (webviews). The exclude lists below cover
// strings that are not displayed to users: log messages, file paths,
// command/extension/configuration identifiers, DOM class names and
// event names, string operations, and similar internal plumbing.
// Note: providing these options replaces the plugin defaults wholesale,
// so the default patterns are repeated first in each list.
const noLiteralStringRule = [
  'error',
  {
    mode: 'all',
    // Template literals are not validated: they are used pervasively
    // for HTML markup and code generation, whose non-display text the
    // rule cannot distinguish. Plain strings are fully enforced, and
    // template-built display strings are wrapped manually.
    'should-validate-template': false,
    words: {
      exclude: [
        '[0-9!-/:-@[-`{-~]+',
        '[A-Z][A-Z0-9_-]*',
        'use strict',
        // Lowercase-first machine tokens: identifiers (including
        // camelCase), language/team codes, file names and extensions,
        // CLI flags, and paths. Display strings are sentences or
        // capitalized titles, so they are still enforced.
        '[-/a-z0-9][a-zA-Z0-9._/\\-:]*',
        // Hex colors
        '#[0-9a-fA-F]{3,8}',
        // Strings containing ANSI escape codes (terminal formatting)
        /\u001b/,
        // HTML fragments (webview markup built in code)
        '<[\\s\\S]*',
        // CSS var() constructions
        'var\\([\\s\\S]*',
        // Windows filesystem paths
        '[A-Za-z]:\\\\[\\s\\S]*',
      ],
    },
    callees: {
      exclude: [
        // plugin defaults
        'i18n(ext)?',
        't',
        'require',
        'addEventListener',
        'removeEventListener',
        'postMessage',
        'getElementById',
        'dispatch',
        'commit',
        'includes',
        'indexOf',
        'endsWith',
        'startsWith',
        // logging (diagnostics, not localized)
        'logger\\.(log|info|warn|error|debug)',
        'console\\.(log|info|warn|error|debug|trace)',
        // file paths and filesystem operations
        'path\\.(join|resolve|dirname|basename|extname|relative|normalize|isAbsolute|parse|format)',
        'vscode\\.Uri\\.(joinPath|file|parse)',
        'vscode\\.RelativePattern',
        'readFile',
        'writeFile',
        'appendFile',
        'readFileSync',
        'writeFileSync',
        'appendFileSync',
        'createReadStream',
        'createWriteStream',
        'existsSync',
        'mkdir',
        'mkdtemp',
        'readdir',
        'unlink',
        'access',
        'stat',
        'glob',
        // command, extension, and configuration identifiers
        'registerCommand',
        'executeCommand',
        'getExtension',
        'getConfiguration',
        'get',
        'update',
        // DOM lookups, classes, attributes, and events
        'querySelector',
        'querySelectorAll',
        'getElementsByClassName',
        'classList\\.(add|remove|toggle|contains)',
        'setAttribute',
        'getAttribute',
        'emit',
        'on',
        // string operations and constructors with internal arguments
        // Multiline chained calls have newlines in the callee text,
        // which the dotted-prefix string patterns cannot match.
        /\.replace$/,
        /\.replaceAll$/,
        'replace',
        'replaceAll',
        'split',
        'match',
        'matchAll',
        'search',
        'test',
        'trim',
        'join',
        'RegExp',
        'JSON\\.(stringify|parse)',
        'Set',
        'Map',
        'Error',
        'Promise\\.reject',
        'WebSocket',
        'Intl\\.Collator',
        'set',
        'push',
        // process execution (executables and their arguments)
        'execFile',
        'spawn',
        'spawnSync',
        // project-specific helpers taking internal names/arguments
        'gradleRun',
        'downloadDocs',
        'PersistentFolderState',
        'addLanguageChoice',
        'createUri',
        'checkJavaPath',
        'simulateCode',
        'super',
        'createTreeView',
        'registerDebugConfigurationProvider',
        'vscode\\.Task',
        'getJavaVersion',
      ],
    },
    'class-properties': {
      exclude: [
        // plugin default
        'displayName',
        // class fields holding identifiers
        'viewType',
        'preferenceFileName',
        'wpilibPreferencesFolder',
        'extensionId',
        'name',
        'configFile',
      ],
    },
    'object-properties': {
      exclude: [
        // plugin default, widened to allow digits (e.g. COMMANDSV2)
        '[A-Z][A-Z0-9_-]*',
        // internal identifiers and configuration values
        'id',
        'type',
        'request',
        'level',
        'console',
        'command',
        'exeType',
        'binaryName',
        'MIMode',
        'vmArgs',
        'filename',
        'mainFile',
        'metaDataUrl',
        '.*Regex',
        '.*SearchString',
        'promptString',
        'currentLanguage',
        'projectYear',
        'cpp',
        'java',
        'javaDebug',
        'javaDependencies',
        'wpilib',
        'success',
        'warning',
        'error',
        'info',
        // DOM/style assignments and dialog file-type extensions:
        // values are CSS class names and style values, not display text
        'className',
        'display',
        'accept',
        'fontWeight',
        'fontStyle',
        'textDecoration',
        'contextValue',
        'executable',
        'shellArgs',
        'filters',
      ],
    },
  },
];

export default defineConfig([
  globalIgnores([
    'media/',
    'out/',
    'resources/',
    'eslint.config.mjs',
    'rolldown.config.mjs',
    'gulpfile.mjs',
    'dist',
    'node_modules/',
    '.vscode-test/',
    '.vscode-test.mjs',
    '.opencode/',
  ]),
  {
    files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ['*.js'] },
        extraFileExtensions: ['.svelte'],
        parser: tseslint.parser,
        tsconfigRootDir: path.join(import.meta.dirname, 'src', 'webviews', 'svelte'),
      },
    },
    plugins: {
      i18next,
    },
    rules: {
      // Parser is incorrectly inferring types as any, when they are not. Suppress these errors until that's fixed
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      'no-undef': 'off', // Enforced by tsc instead
      'i18next/no-literal-string': noLiteralStringRule,
    },
    extends: [
      js.configs.recommended,
      tseslint.configs.recommendedTypeChecked,
      svelte.configs.recommended,
      svelte.configs.prettier,
    ],
  },
  {
    files: ['**/*.ts'],
    plugins: {
      '@typescript-eslint': tseslint.plugin,
      i18next,
      js,
    },

    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        projectService: true,
      },
      ecmaVersion: 2022,
      sourceType: 'module',
    },

    rules: {
      '@typescript-eslint/naming-convention': [
        'warn',
        {
          selector: 'import',
          format: ['camelCase', 'PascalCase'],
        },
      ],

      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-namespace': 'off',
      '@typescript-eslint/no-require-imports': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/restrict-template-expressions': 'off',
      curly: 'error',
      eqeqeq: 'error',
      // Require user-facing strings to be wrapped in vscode.l10n.t() (host) or
      // l10n.t() from @vscode/l10n (webviews). The exclude lists below cover
      // strings that are not displayed to users: log messages, file paths,
      // command/extension/configuration identifiers, DOM class names and
      // event names, string operations, and similar internal plumbing.
      // Note: providing these options replaces the plugin defaults wholesale,
      // so the default patterns are repeated first in each list.
      'i18next/no-literal-string': noLiteralStringRule,
      'no-throw-literal': 'error',
      'no-case-declarations': 'off',
      'no-control-regex': 'off',
      'no-undef': 'off', // Enforced by tsc instead
      'no-unused-vars': 'off',
      semi: 'error',
    },
    extends: [tseslint.configs.recommended, 'js/recommended'],
  },
  {
    // Test names and test data are not user-facing and are not localized.
    files: ['src/test/**/*.ts'],
    rules: {
      'i18next/no-literal-string': 'off',
    },
  },
]);
