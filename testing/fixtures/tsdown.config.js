import config from '@theemo-config/tsdown';
import { defineConfig } from 'tsdown';

export default defineConfig({
  ...config,
  entry: ['src/index.ts'],
  // This package re-exports raw .json fixtures. The oxc generator cannot
  // emit declarations for JSON modules, so fall back to the tsc generator.
  dts: { generator: 'tsc' }
});
