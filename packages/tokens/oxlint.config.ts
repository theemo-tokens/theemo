import node from '@gossi/config-oxlint/node';

// eslint-disable-next-line typescript/no-unsafe-argument
const config = node(import.meta.dirname);

export default {
  ...config,
  rules: {
    ...config.rules,
    'typescript/no-redundant-type-constituents': 'off'
  }
};
