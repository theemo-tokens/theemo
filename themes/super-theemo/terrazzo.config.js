import { defineConfig } from '@terrazzo/cli';
import css from '@terrazzo/plugin-css';

import {
  isConstrainedToken,
  isCSSProperty,
  matchesConstraints,
  theemoTokenInterpreter,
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
    theemoTokenInterpreter(),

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
            (!isConstrainedToken(token) ||
              matchesConstraints(token, {
                features: { [COLOR_SCHEME]: ['light', 'dark'] }
              }) ||
              matchesConstraints(token, {
                features: { [DENSITY]: DEFAULTS[DENSITY] }
              }))
              ? transformTheemoValue(token, options)
              : '',
          prepare: (contents) => `:root {\n  ${contents}\n  color-scheme: light dark;\n}`
        }
      ]
    }),

    // density files — the permutation declares the matching feature
    ...['compact', 'spacious'].map((context) => {
      const permutation = { [DENSITY]: context };
      const constraints = { features: permutation };

      return css({
        filename: `density-${context}.css`,
        legacyHex: true,
        transform: transformTheemoValue,
        permutations: [
          guard,
          {
            input: permutation,
            transform: (token, options) =>
              matchesConstraints(token, constraints) ? transformTheemoValue(token, options) : '',
            prepare: (contents) => `:root {\n  ${contents}\n}`
          }
        ]
      });
    })
  ]
});
