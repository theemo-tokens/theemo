import node from '@gossi/config-oxlint/node';

// eslint-disable-next-line typescript/no-unsafe-argument
const config = node(import.meta.dirname);

export default {
  ...config,
  overrides: [
    ...(config.overrides ?? []),
    {
      // the debug UI is browser code compiled by vite; the type-aware oxlint
      // pass resolves the node side tsconfig, which excludes debug-ui/, so its
      // typescript-eslint style rules only produce noise there
      files: ['debug-ui/**'],
      env: { browser: true },
      globals: {
        defineProps: 'readonly',
        defineEmits: 'readonly',
        defineExpose: 'readonly',
        defineModel: 'readonly',
        defineOptions: 'readonly',
        defineSlots: 'readonly',
        withDefaults: 'readonly'
      },
      rules: {
        'typescript/no-unsafe-assignment': 'off',
        'typescript/no-unsafe-member-access': 'off',
        'typescript/no-unsafe-call': 'off',
        'typescript/no-unsafe-argument': 'off',
        'typescript/no-unsafe-return': 'off',
        'typescript/no-unnecessary-type-conversion': 'off',
        'typescript/no-unnecessary-type-assertion': 'off',
        'typescript/no-deprecated': 'off'
      }
    }
  ]
};
