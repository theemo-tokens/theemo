import StyleDictionary from 'style-dictionary';

import {
  dtcgResolver,
  isConstrainedByPlatform,
  isConstrainedToken,
  isCSSProperty,
  matchesConstraints,
  registerTheemo
} from '@theemo/style-dictionary';

registerTheemo(StyleDictionary);

const densityPlatform = (density) => ({
  transformGroup: 'theemo',
  buildPath: 'build/',
  constraints: {
    features: {
      density
    }
  },
  options: {
    outputReferences: true,
    showFileHeader: false
  },
  files: [
    {
      format: 'css/variables',
      destination: `density-${density}.css`,
      filter: isConstrainedByPlatform
    }
  ]
});

/** @type import("style-dictionary/types").Config */
export default {
  // reads dtcg/super-theemo.resolver.json and returns its token files in
  // resolution order, the parser + interpreter pair turns the modifier
  // contexts of the document into constrained token values
  source: dtcgResolver('tokens/super-theemo.resolver.json'),
  parsers: ['theemo/dtcg/resolver'],
  preprocessors: ['theemo/token-interpreter', 'theemo/token'],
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
            // and matches color-scheme feature
            (matchesConstraints(token, {
              features: {
                'color-scheme': ['light', 'dark']
              }
            }) ||
              // but no other constraint
              !isConstrainedToken(token))
        }
      ]
    },
    // constrained tokens (to combine them later under given selectors)
    'density-comfortable': densityPlatform('comfortable'),
    'density-spacious': densityPlatform('spacious'),
    'density-compact': densityPlatform('compact')
  }
};
