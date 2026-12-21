import node from '@gossi/config-oxlint/node';

// eslint-disable-next-line typescript/no-unsafe-argument
const config = node(import.meta.dirname);

export default {
  ...config,
  overrides: [
    ...(config.overrides ?? []),
    {
      // the theme manager is browser code: document and window are ambient globals
      files: ['src/**'],
      env: { browser: true },
      // oxlint's eslint/no-redeclare does not know that a `const` and a `type`
      // may share a name (declaration merging), typescript-eslint turns it off for TS too
      rules: {
        'no-redeclare': 'off'
      }
    }
  ]
};
