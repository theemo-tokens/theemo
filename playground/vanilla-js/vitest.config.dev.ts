import { defineConfig } from 'vitest/config';

import { preview } from '@vitest/browser-preview';
import { theemo } from '@theemo/vite';
import path from 'node:path';

import { canEmulateColorScheme, emulateColorScheme } from './tests/commands.ts';

// Vitest 5 needs the provider as an object, so this cannot be switched via
// --browser.provider anymore. Use this config for interactive dev runs.
export default defineConfig({
  plugins: [
    theemo({
      defaultTheme: 'ocean'
    })
  ],
  test: {
    name: '@theemo/theme:browser',
    include: ['tests/**/*.test.ts'],
    browser: {
      enabled: true,
      provider: preview(),
      instances: [{ browser: 'chrome' }],
      testerHtmlPath: 'index.html',
      commands: {
        emulateColorScheme,
        canEmulateColorScheme
      }
    },
    alias: {
      '@theemo/theme': path.resolve('../../packages/theme/src/index.ts')
    }
  }
});
