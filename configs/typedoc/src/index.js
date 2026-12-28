import { fileURLToPath } from 'node:url';

export function definePackage(options = {}) {
  return {
    includeVersion: true,
    excludeInternal: true,
    excludeExternals: true,
    excludeNotDocumented: true,
    disableSources: false,
    sort: 'alphabetical',
    ...options
  };
}

export function defineWorkspace(options = {}) {
  return {
    name: 'Theemo',
    entryPointStrategy: 'packages',
    entryPoints: ['packages/*'],
    exclude: ['packages/core'],
    out: './docs/api',
    docsRoot: './docs',
    plugin: [
      'typedoc-plugin-markdown',
      'typedoc-vitepress-theme',
      // registers a MarkdownTheme subclass, must load after typedoc-plugin-markdown
      fileURLToPath(new URL('inline-comment-links.js', import.meta.url))
    ],
    useCodeBlocks: true,
    parametersFormat: 'table',
    typeDeclarationFormat: 'table',
    navigation: {
      includeCategories: false,
      includeGroups: false,
      includeFolders: false,
      excludeReferences: true
    },
    ...options
  };
}
