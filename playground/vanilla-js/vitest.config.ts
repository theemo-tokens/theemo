import { defineConfig } from 'vitest/config';

import { webdriverio } from '@vitest/browser-webdriverio';
import { theemo } from '@theemo/vite';
import path from 'node:path';

import { canEmulateColorScheme, emulateColorScheme } from './tests/commands';

export default defineConfig({
  plugins: [
    theemo({
      defaultTheme: 'ocean'
    })
  ],
  test: {
    name: '@theemo/theme:browser',
    include: ['tests/**/*.test.ts'],
    coverage: {
      enabled: true,
      provider: 'istanbul',
      include: [`${path.resolve('../../packages/theme/src')}/**/*`],
      reporter: ['text', 'html', ['lcov', { projectRoot: '../../../' }], 'json'],
      allowExternal: true
    },
    browser: {
      enabled: true,
      headless: true,
      screenshotFailures: false,
      provider: webdriverio({
        // The provider switches frames with switchFrame, which WebDriver BiDi
        // sessions dropped in WebdriverIO v10, so force a Classic session.
        capabilities: { 'wdio:enforceWebDriverClassic': true }
      }),
      testerHtmlPath: 'index.html',
      instances: [{ browser: 'firefox' }, { browser: 'chrome' }],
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
