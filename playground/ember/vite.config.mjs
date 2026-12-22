import { ember, extensions } from '@embroider/vite';

import { babel } from '@rollup/plugin-babel';
import { defineConfig } from 'vite';

import { theemo } from '@theemo/vite';

export default defineConfig({
  plugins: [
    ember(),
    // extra plugins here
    babel({
      babelHelpers: 'inline',
      extensions
    }),
    theemo({
      defaultTheme: 'ocean'
    })
  ]
});
