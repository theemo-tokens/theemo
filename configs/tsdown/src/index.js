// Export a plain object (not wrapped in `defineConfig`) so consumers can
// spread it without tripping `typescript/no-misused-spread`: `defineConfig`
// types its result as a config function union, which is not spreadable.
export default {
  entry: ['src/index.ts'],
  splitting: false,
  sourcemap: true,
  clean: true,
  // ESM-only: every package is type module, targets Node >=22 where
  // require(esm) works, and the exports maps never declared a require
  // condition anyway.
  format: ['esm'],
  // Keep the file naming the exports maps declare: index.js + index.d.ts
  // instead of the fixed .mjs/.d.mts extensions tsdown defaults to.
  fixedExtension: false,
  // The tsconfig base enables `isolatedDeclarations`, so declarations are
  // emitted per-file by oxc instead of the full TypeScript compiler.
  // Pin the generator so a tsconfig change fails the build loudly rather
  // than silently falling back to the slow tsc path.
  dts: {
    generator: 'oxc'
  },
  // Packaging gates: publint validates the exports map against Node
  // resolution rules, attw validates the emitted types. Both run as part
  // of every build, so a wrong exports shape fails locally at build time.
  publint: true,
  attw: true
};
