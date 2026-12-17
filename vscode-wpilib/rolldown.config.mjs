import svelte from 'rollup-plugin-svelte';
import { transformSync } from 'rolldown/utils';

const production = process.env.NODE_ENV === 'production';

const webviews = ['help', 'projectcreator', 'gradle2025import', 'dependencyview', 'riolog'];

// Svelte compiles `.svelte.ts` modules as plain JavaScript, so their types have to go first
function stripSvelteModuleTypes() {
  return {
    name: 'strip-svelte-module-types',
    transform(code, id) {
      return id.endsWith('.svelte.ts') ? transformSync(id, code, { sourcemap: true }) : null;
    },
  };
}

export default [
  {
    input: Object.fromEntries(
      webviews.map((name) => [name, `src/webviews/svelte/${name}/main.ts`])
    ),
    platform: 'browser',
    tsconfig: './src/webviews/svelte/tsconfig.json',
    resolve: {
      conditionNames: production ? ['production'] : ['development'],
      extensions: ['.mjs', '.js', '.json', '.ts', '.svelte'],
    },
    output: {
      dir: './resources/dist',
      entryFileNames: '[name].js',
      format: 'es',
      sourcemap: !production,
      minify: production,
    },
    plugins: [
      stripSvelteModuleTypes(),
      svelte({
        compilerOptions: {
          dev: !production,
        },
        emitCss: false,
      }),
    ],
    watch: {
      clearScreen: false,
    },
  },
  {
    input: 'src/extension.ts',
    platform: 'node',
    resolve: {
      extensions: ['.mjs', '.js', '.json', '.ts'],
      mainFields: ['module', 'main'],
    },
    output: {
      file: 'out/extension.js',
      format: 'esm',
      sourcemap: production ? 'hidden' : 'inline',
      exports: 'named',
    },
    external: ['vscode'],
  },
];
