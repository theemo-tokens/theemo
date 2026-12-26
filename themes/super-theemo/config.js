import StyleDictionary from 'style-dictionary';

import {
  dtcgResolver,
  isCSSProperty,
  isContextualByPlatform,
  isContextualToken,
  matchesContexts,
  registerTheemo
} from '@theemo/style-dictionary';

registerTheemo(StyleDictionary);

const densityPlatform = (density) => ({
  transformGroup: 'theemo',
  buildPath: 'build/',
  contexts: {
    density
  },
  options: {
    outputReferences: true,
    showFileHeader: false
  },
  files: [
    {
      format: 'css/variables',
      destination: `density-${density}.css`,
      filter: isContextualByPlatform
    }
  ]
});

/** @type import("style-dictionary/types").Config */
export default {
  // reads dtcg/super-theemo.resolver.json and returns its token files in
  // resolution order, the parser + interpreter pair tag tokens with the
  // modifier contexts of the document
  source: dtcgResolver('tokens/super-theemo.resolver.json'),
  parsers: ['theemo/dtcg/resolver'],
  preprocessors: ['theemo/dtcg/interpreter', 'theemo/token'],
  platforms: {
    css: {
      transformGroup: 'theemo',
      buildPath: 'build/',
      options: {
        outputReferences: true,
        showFileHeader: false,
        useCSSColorTransform: true
      },
      files: [
        {
          format: 'css/properties',
          destination: 'properties.css',
          filter: isCSSProperty
        },
        {
          format: 'css/variables',
          destination: 'vars.css',
          filter: (token) =>
            // when no CSS property
            !isCSSProperty(token) &&
            // and matches color-scheme contexts
            (matchesContexts(token, {
              'color-scheme': ['light', 'dark']
            }) ||
              // but no other context
              !isContextualToken(token))
        }
      ]
    },
    // context tokens (to combine them later under given selectors)
    'density-comfortable': densityPlatform('comfortable'),
    'density-spacious': densityPlatform('spacious'),
    'density-compact': densityPlatform('compact')
  }
};
