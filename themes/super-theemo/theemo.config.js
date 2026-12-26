import { defineConfig } from '@theemo/cli';
import { dtcgWriter } from '@theemo/dtcg';
import { figmaReader, isTokenByVariable, theemoPlugin } from '@theemo/figma';

const { FIGMA_SECRET, DEV } = process.env;

const NESTED_TOPICS = new Set(['intents', 'indicators']);

function fixNumberValue(value) {
  if (typeof value === 'number') {
    return Number(value.toFixed(2));
  }

  if (Array.isArray(value)) {
    return value.map((element) => fixNumberValue(element));
  }

  if (typeof value === 'object') {
    if (value.value) {
      return {
        ...value,
        value: fixNumberValue(value.value)
      };
    }

    return value;
  }

  // parseFloat is deliberate: strings may carry units ("12px") and Number() would yield NaN
  // eslint-disable-next-line unicorn/prefer-number-coercion
  return Number.parseFloat(Number.parseFloat(value).toFixed(2));
}

export default defineConfig({
  sync: {
    reader: {
      sources: figmaReader({
        secret: FIGMA_SECRET,

        files: ['pMlW7D51c8aFTDtQ0czSZx'],

        plugins: [theemoPlugin()],

        parser: {
          considerMode(mode) {
            return ['light', 'dark', 'comfortable', 'spacious', 'compact'].includes(mode);
          },

          getConstraints(mode) {
            if (['light', 'dark'].includes(mode)) {
              return { features: { 'color-scheme': mode } };
            }

            if (['comfortable', 'spacious', 'compact'].includes(mode)) {
              return { features: { density: mode } };
            }
          },

          isTokenByVariable(variable) {
            return DEV ? true : isTokenByVariable(variable);
          },

          isTokenByStyle(style) {
            return (
              !style.name.startsWith('.') &&
              style.styleType.toLowerCase() !== 'grid' &&
              style.styleType.toLowerCase() !== 'text'
            );
          },

          getNameFromStyle(style) {
            return style.name.replaceAll('/', '.');
          },

          getPropertiesForToken(token) {
            return {
              collection: token.figma.variable.collection.name.toLowerCase()
            };
          }
        }
      })
    },

    lexer: {
      normalizeToken(token) {
        if (['sizing.base'].includes(token.name)) {
          return {
            ...token,
            $value: { value: Number(token.$value), unit: 'em' },
            $type: 'dimension'
          };
        }

        if (token.$type === 'number') {
          return {
            ...token,
            $value: fixNumberValue(token.$value)
          };
        }

        return token;
      },

      classifyToken(token) {
        let tier = 'purpose';
        if (token.name.startsWith('.')) {
          tier = 'basic';
        } else if (token.name.startsWith('hero')) {
          tier = 'specific';
        }

        return { ...token, tier };
      }
    },

    writer: {
      targets: dtcgWriter({
        directory: 'tokens',
        name: 'super-theemo',
        fileForToken(token) {
          let fileName = token.collection;

          if (NESTED_TOPICS.has(token.collection)) {
            const parts = token.name.split('.');

            fileName += `/${parts[1]}`;
          }

          return fileName;
        },
        dataForToken(token) {
          return {
            transient: token.transient
          };
        },
        getModifier(constraint) {
          const scheme = constraint.features?.['color-scheme'];
          const density = constraint.features?.density;

          if (scheme) {
            return { modifier: 'color-scheme', context: scheme };
          }

          if (density) {
            return { modifier: 'density', context: density };
          }
        }
      })
    }
  },
  build: {
    outDir: 'dist',
    files: ['build/properties.css', 'build/vars.css'],
    features: [
      {
        name: 'color-scheme',
        browserFeature: 'color-scheme',
        options: ['light', 'dark']
      },
      {
        name: 'density',
        options: {
          compact: 'build/density-compact.css',
          comfortable: 'build/density-comfortable.css',
          spacious: 'build/density-spacious.css'
        },
        defaultOption: 'comfortable'
      }
    ]
  }
});
