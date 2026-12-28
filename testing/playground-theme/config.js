import StyleDictionary from 'style-dictionary';

import {
  dtcgResolver,
  isConstrainedToken,
  isCSSProperty,
  matchesConstraints,
  registerTheemo
} from '@theemo/style-dictionary';

registerTheemo(StyleDictionary);

/** @type import("style-dictionary/types").Config */
export default {
  source: dtcgResolver('tokens/theemo.resolver.json'),
  parsers: ['theemo/dtcg/parser'],
  preprocessors: ['theemo/token-interpreter'],
  platforms: {
    css: {
      transformGroup: 'theemo',
      buildPath: 'dist/',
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
            // and matches the color-scheme feature
            (matchesConstraints(token, {
              features: {
                'color-scheme': ['light', 'dark']
              }
            }) ||
              // but no other constraint
              !isConstrainedToken(token))
        }
      ]
    }
  }
};
