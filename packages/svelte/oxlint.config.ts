import node from '@gossi/config-oxlint/node';

// eslint-disable-next-line typescript/no-unsafe-argument
const config = node(import.meta.dirname);

export default {
  ...config,
  overrides: [
    ...(config.overrides ?? []),
    {
      // svelte runes are compiler-provided globals, ambient in .svelte.js/.svelte.ts modules
      files: ['**/*.svelte.ts'],
      globals: { $state: 'readonly', $derived: 'readonly', $effect: 'readonly' }
    }
  ]
};
