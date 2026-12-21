// Export a plain object (not wrapped in `defineConfig`) so consumers can
// spread it without tripping `typescript/no-misused-spread`: `defineConfig`
// types its result as a config function union, which is not spreadable.
export default {
  entry: ['src/index.ts'],
  splitting: false,
  sourcemap: true,
  clean: true,
  format: ['cjs', 'esm'],
  dts: true
};
