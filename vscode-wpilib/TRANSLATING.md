# VS Code WPILib Translation

We want to be able to support alternate languages in the VS Code WPILib extension, however us at WPILib do not have the resources to do this properly. This is something we want assistance from the community on, and they will likely do a better job as well. So we are asking for your help. This document is a guide on how to setup translations.

Localization uses VS Code's built-in l10n support, which has two parts:

- **Code strings** are localized with `vscode.l10n.t(...)` in the extension host (or `l10n.t(...)` from `@vscode/l10n` in webview scripts). The English string itself is the key, with `{0}`, `{1}`, ... placeholders for arguments. Translations for these strings live in `l10n/bundle.l10n.<locale>.json`.
- **Manifest strings** in `package.json` (command titles, etc.) use `%key%` placeholders resolved from `package.nls.json`, with translations in `package.nls.<locale>.json`.

`package.json` points VS Code at the code-string bundles with `"l10n": "./l10n"`, and VS Code loads the bundle (and `package.nls` file) matching the user's language automatically. Strings without a translation fall back to the English in the source.

## Adding a string to a class

Wrap the user-facing string in `vscode.l10n.t(...)` with the English text as a literal, passing any values as `{0}`-style arguments:

```ts
vscode.window.showErrorMessage(vscode.l10n.t('Failed to install {0}', dep.name));
```

The string must be a plain literal (not built by concatenation or from a variable) so it can be extracted. If the same English text is used with different meanings, differentiate the calls with a comment:

```ts
vscode.l10n.t({ message: 'Open', comment: 'Opens the file' });
```

Webview (browser) code cannot use `vscode.l10n.t`, so it imports `t` from `@vscode/l10n` instead. The extension host injects the active bundle into the webview as `window.__wpilibL10nBundle`, which is configured in `src/webviews/pages/sharedpages.ts`.

The eslint rule `i18next/no-literal-string` (see `eslint.config.mjs`) enforces this: user-facing string literals must be wrapped in `vscode.l10n.t(...)` / `l10n.t(...)`, or lint fails. Strings that are not displayed — log messages, file paths, command/configuration identifiers, lowercase machine tokens, and similar internal plumbing — are exempted through that config's exclude lists, as are tests. Template literals are not validated (they are used for HTML and code generation), so take care to wrap display strings built with templates by hand.

After adding or changing strings, regenerate the English bundle and commit the result. Do not edit `l10n/bundle.l10n.json` by hand:

```sh
npm run l10n-extract
```

This also runs automatically as part of `vscode:prepublish` when packaging the extension.

## Adding a manifest string

Add a `%key%` placeholder in `package.json`, add the English text to `package.nls.json` under the same key, and add translations to each `package.nls.<locale>.json`.

## Adding a whole new language

For adding a language, you need the language code supported by VS Code (for example `zh-CN`, `de`, `fr`). Then:

1. Create `l10n/bundle.l10n.<locale>.json`, translating the keys of `l10n/bundle.l10n.json`. Keep the `{0}`, `{1}`, ... placeholders intact, in the positions appropriate for your language.
2. Create `package.nls.<locale>.json`, translating the values of `package.nls.json`.
3. Commit both files. No code changes are needed; VS Code picks the files up based on the `"l10n"` entry in `package.json` and the `package.nls` naming convention.

Existing translations to model yours on: `l10n/bundle.l10n.zh-CN.json` and `package.nls.zh-CN.json`. Untranslated strings simply fall back to English, so partial translations are fine.
