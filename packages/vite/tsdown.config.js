import config from '@theemo-config/tsdown';
import { defineConfig } from 'tsdown';

export default defineConfig({
  ...config,
  entry: ['src/index.ts', 'src/-internal.ts']
});
