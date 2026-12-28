import { defineConfig } from '@theemo/cli';
import { dtcgWriter } from '@theemo/dtcg';
import { figmaReader, getNameFromStyle, theemoPlugin, isTokenByStyle } from '@theemo/figma';

const { FIGMA_FILE, FIGMA_SECRET } = process.env;

export default defineConfig({
  sync: {
    reader: {
      sources: figmaReader({
        secret: FIGMA_SECRET,

        files: [FIGMA_FILE],

        plugins: [theemoPlugin()],

        parser: {
          considerMode(mode) {
            return ['light', 'dark'].includes(mode);
          },

          getConstraints(mode) {
            if (mode === 'light' || mode === 'dark') {
              return { features: { 'color-scheme': mode } };
            }
          },

          getNameFromStyle(style) {
            if (style.styleType === 'TEXT') {
              style.name = `typography/${style.name}`;
            }

            return getNameFromStyle(style);
          },

          isTokenByStyle(style) {
            return !style.name.includes('(') && !style.name.includes(')') && isTokenByStyle(style);
          },

          getPropertiesForToken(token) {
            return {
              topic: token.figma.variable?.collection?.name?.toLowerCase() ?? ''
            };
          }
        }
      })
    },

    writer: {
      targets: [
        dtcgWriter({
          directory: 'tokens',
          pathForToken(token) {
            return token.name.split('.');
          },

          fileForToken(token) {
            if (token.topic) {
              return token.topic;
            }

            const parts = token.name.split('.');

            return parts.length > 1 ? parts[0] : 'misc';
          },

          dataForToken(token) {
            return {
              transient: token.transient
            };
          }
        })
      ]
    }
  },
  build: {
    outDir: 'dist',
    files: ['dist/properties.css', 'dist/vars.css'],
    features: [
      {
        name: 'color-scheme',
        browserFeature: 'color-scheme',
        options: ['light', 'dark']
      }
    ]
  }
});
