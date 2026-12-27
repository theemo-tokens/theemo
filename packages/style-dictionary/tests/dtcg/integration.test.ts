import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import StyleDictionary from 'style-dictionary';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import { dtcgResolver } from '../../src/dtcg/resolver.js';
import { registerTheemo } from '../../src/extend.js';
import {
  isConstrainedByPlatform,
  isConstrainedToken,
  isCSSProperty,
  matchesConstraints
} from '../../src/index.js';

import type StyleDictionaryInstance from 'style-dictionary';

// registerTheemo takes an instance by type, the class works at runtime
registerTheemo(StyleDictionary as unknown as StyleDictionaryInstance);

function tmpdir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'theemo-dtcg-'));
}

const DIRECTORY = tmpdir();
const OUTPUT = path.join(DIRECTORY, 'out');

async function build() {
  const dictionary = new StyleDictionary({
    source: dtcgResolver('theme.resolver.json'),
    parsers: ['theemo/dtcg/resolver'],
    preprocessors: ['theemo/token-interpreter', 'theemo/token'],
    platforms: {
      css: {
        transformGroup: 'theemo',
        buildPath: `${OUTPUT}/`,
        options: {
          outputReferences: true,
          showFileHeader: false,
          useCSSColorTransform: true
        },
        files: [
          {
            format: 'css/properties',
            destination: 'properties.css',
            filter: isCSSProperty
          },
          {
            format: 'css/variables',
            destination: 'vars.css',
            filter: (token) =>
              !isCSSProperty(token) &&
              (matchesConstraints(token, {
                features: { 'color-scheme': ['light', 'dark'] }
              }) ||
                !isConstrainedToken(token))
          }
        ]
      },
      'density-compact': {
        transformGroup: 'theemo',
        buildPath: `${OUTPUT}/`,
        constraints: { features: { density: 'compact' } },
        options: { outputReferences: true, showFileHeader: false },
        files: [
          {
            format: 'css/variables',
            destination: 'density-compact.css',
            filter: isConstrainedByPlatform
          }
        ]
      }
    }
  });

  await dictionary.buildAllPlatforms();
}

beforeAll(async () => {
  fs.mkdirSync(path.join(DIRECTORY, 'modifiers', 'color-scheme'), { recursive: true });
  fs.mkdirSync(path.join(DIRECTORY, 'modifiers', 'density'), { recursive: true });

  const write = (file: string, contents: unknown) =>
    fs.writeFileSync(path.join(DIRECTORY, file), JSON.stringify(contents, undefined, 2));

  write('base.tokens.json', {
    $schema: 'https://www.designtokens.org/schemas/2025.10/format.json',
    color: {
      red: { $type: 'color', $value: '#e41b1b' },
      white: { $type: 'color', $value: '#ffffff' },
      dark: { $type: 'color', $value: '#000000' },
      light: { $type: 'color', $value: '#f2f2f2' },
      brand: { $type: 'color', $value: '{color.red}' },
      muted: {
        $type: 'color',
        $value: '{color.brand}',
        $extensions: { 'io.theemo': { transforms: { alpha: -50 } } }
      }
    },
    text: { normal: { $type: 'color', $value: '{color.dark}' } },
    size: {
      base: { $type: 'dimension', $value: { value: 1, unit: 'em' } },
      step: { $type: 'number', $value: 1 }
    }
  });

  write('modifiers/color-scheme/light.tokens.json', {
    text: { normal: { $type: 'color', $value: '{color.dark}' } }
  });
  write('modifiers/color-scheme/dark.tokens.json', {
    text: { normal: { $type: 'color', $value: '{color.light}' } }
  });
  write('modifiers/density/comfortable.tokens.json', {
    size: { step: { $type: 'number', $value: 1 } }
  });
  write('modifiers/density/compact.tokens.json', {
    size: { step: { $type: 'number', $value: 0.8 } }
  });

  write('theme.resolver.json', {
    $schema: 'https://www.designtokens.org/schemas/2025.10/resolver.json',
    name: 'test',
    version: '2025.10',
    sets: { base: { sources: [{ $ref: './base.tokens.json' }] } },
    modifiers: {
      'color-scheme': {
        contexts: {
          light: [{ $ref: './modifiers/color-scheme/light.tokens.json' }],
          dark: [{ $ref: './modifiers/color-scheme/dark.tokens.json' }]
        },
        default: 'light'
      },
      density: {
        contexts: {
          comfortable: [{ $ref: './modifiers/density/comfortable.tokens.json' }],
          compact: [{ $ref: './modifiers/density/compact.tokens.json' }]
        },
        default: 'comfortable'
      }
    },
    resolutionOrder: [
      { $ref: '#/sets/base' },
      { $ref: '#/modifiers/color-scheme' },
      { $ref: '#/modifiers/density' }
    ]
  });

  const previousCwd = process.cwd();

  process.chdir(DIRECTORY);
  try {
    await build();
  } finally {
    process.chdir(previousCwd);
  }
});

afterAll(() => {
  fs.rmSync(DIRECTORY, { force: true, recursive: true });
});

describe('dtcg css generation', () => {
  test('emits @property definitions for literals, dimension objects included', () => {
    const css = fs.readFileSync(path.join(OUTPUT, 'properties.css'), 'utf8');

    expect(css).toContain(
      '@property --color-red {\n  syntax: "<color>";\n  inherits: true;\n  initial-value: #e41b1b;\n}'
    );
    expect(css).toContain('initial-value: 1em;');
    expect(css).not.toContain('[object Object]');
    // not literals: alias, transform and density-varied tokens
    expect(css).not.toContain('@property --color-brand');
    expect(css).not.toContain('@property --color-muted');
    expect(css).not.toContain('@property --size-step');
    expect(css).not.toContain('@property --text-normal');
  });

  test('vars keep references, merge light and dark into light-dark, wrap transforms in hsl', () => {
    const css = fs.readFileSync(path.join(OUTPUT, 'vars.css'), 'utf8');

    expect(css).toContain('--color-brand: var(--color-red);');
    expect(css).toContain('--text-normal: light-dark(var(--color-dark), var(--color-light));');
    expect(css).toContain('--color-muted: hsl(from var(--color-brand) h s l / 0.5);');
    // density constrained tokens live in their own file
    expect(css).not.toContain('--size-step');
    // literal tokens are covered by @property, not declared in :root
    expect(css).not.toContain('--color-red:');
    expect(css).not.toContain('--size-base:');
  });

  test('density file contains only the varied tokens, resolved to the option value', () => {
    const css = fs.readFileSync(path.join(OUTPUT, 'density-compact.css'), 'utf8');

    expect(css).toContain('--size-step: 0.8;');
    expect(css).not.toContain('--text-normal');
    expect(css).not.toContain('--color-red');
  });
});
