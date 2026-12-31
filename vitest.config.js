import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      'packages/figma',
      'packages/sync',
      'packages/cli',
      'packages/tokens',
      'packages/dtcg',
      'packages/style-dictionary',
      'packages/terrazzo',
      'packages/theme'
    ],
    coverage: {
      enabled: true,
      provider: 'v8',
      reporter: ['html', 'clover'],
      include: ['packages/*/src/**'],
      all: true
    }
  }
});