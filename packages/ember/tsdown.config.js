import config from '@theemo-config/tsdown';
import { defineConfig } from 'tsdown';

export default defineConfig({
  ...config,
  entry: ['src/index.ts', 'src/registry.ts'],
  // Ember built-in modules are provided by the app's Ember build, they are
  // not resolvable at bundle time and must never be inlined.
  deps: {
    neverBundle: [/^@ember\//, /^@glimmer\//, /^@embroider\//]
  }
});
