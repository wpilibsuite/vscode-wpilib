import path from 'path';
import { sveltePreprocess } from 'svelte-preprocess';

export default {
  preprocess: sveltePreprocess({
    typescript: {
      tsconfigFile: path.join(import.meta.dirname, 'src', 'webviews', 'svelte', 'tsconfig.json'),
      compilerOptions: {
        verbatimModuleSyntax: true,
      },
    },
  }),
  compilerOptions: {
    dev: process.env.NODE_ENV !== 'production',
  },
};
