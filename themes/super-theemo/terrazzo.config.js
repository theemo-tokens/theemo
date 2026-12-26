import { defineConfig } from '@terrazzo/cli';
import css from '@terrazzo/plugin-css';

import {
  isCSSProperty,
  isContextualByPermutation,
  isContextualToken,
  matchesContexts,
  theemoInterpreter,
  transformTheemoValue
} from '@theemo/terrazzo';

const COLOR_SCHEME = 'color-scheme';
const DENSITY = 'density';
const DEFAULTS = { [COLOR_SCHEME]: 'light', [DENSITY]: 'comfortable' };

// keeps this instance's registrations out of the default slot
const guard = { input: {}, transform: () => '', prepare: () => '' };

export default defineConfig({
  tokens: ['tokens/super-theemo.resolver.json'],
  outDir: 'build/',
  lint: { build: { enabled: false } },
  plugins: [
    theemoInterpreter(),

    // properties.css — default permutation registers literals into the
    // default slot that propertyDefinitions reads; no alias ever gets there,
    // so no '*' stubs
    css({
      filename: 'properties.css',
      legacyHex: true,
      propertyDefinitions: true,
      permutations: [
        {
          input: {},
          transform: (token) => (isCSSProperty(token) ? undefined : ''),
          prepare: () => '/* property definitions */'
        }
      ]
    }),

    // vars.css — everything that is not an @property literal
    css({
      filename: 'vars.css',
      legacyHex: true,
      transform: transformTheemoValue,
      permutations: [
        guard,
        {
          input: DEFAULTS,
          transform: (token, options) =>
            !isCSSProperty(token) &&
            (!isContextualToken(token) ||
              matchesContexts(token, { [COLOR_SCHEME]: ['light', 'dark'] }) ||
              matchesContexts(token, { [DENSITY]: DEFAULTS[DENSITY] }))
              ? transformTheemoValue(token, options)
              : '',
          prepare: (contents) => `:root {\n  ${contents}\n  color-scheme: light dark;\n}`
        }
      ]
    }),

    // density files — the permutation is the filter context
    ...['compact', 'spacious'].map((context) =>
      css({
        filename: `density-${context}.css`,
        legacyHex: true,
        transform: transformTheemoValue,
        permutations: [
          guard,
          {
            input: { [DENSITY]: context },
            transform: (token, options) =>
              isContextualByPermutation(token, options.permutation)
                ? transformTheemoValue(token, options)
                : '',
            prepare: (contents) => `:root {\n  ${contents}\n}`
          }
        ]
      })
    )
  ]
});
