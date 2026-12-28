import node from '@gossi/config-oxlint/node';

// eslint-disable-next-line typescript/no-unsafe-argument
const config = node(import.meta.dirname);

export default {
  ...config,
  // the base config registers the typescript rules inside overrides for
  // **/*.ts, so the rule has to be turned off there as well
  overrides: [
    ...(config.overrides ?? []),
    {
      files: ['**/*.ts'],
      rules: {
        'typescript/no-redundant-type-constituents': 'off'
      }
    }
  ]
};
