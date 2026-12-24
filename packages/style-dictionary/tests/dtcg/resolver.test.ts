import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, test } from 'vitest';

import { dtcgResolver } from '../../src/dtcg/resolver.js';

function tmpdir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'theemo-dtcg-'));
}

describe('dtcgResolver', () => {
  let directory: string;
  let previousCwd: string;

  beforeEach(() => {
    previousCwd = process.cwd();
    directory = tmpdir();
    process.chdir(directory);
  });

  afterEach(() => {
    process.chdir(previousCwd);
    fs.rmSync(directory, { force: true, recursive: true });
  });

  function write(file: string, contents: unknown) {
    const target = path.join(directory, file);

    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, JSON.stringify(contents));
  }

  const TOKEN = { color: { brand: { $type: 'color', $value: '#ff0000' } } };
  const DARK = { color: { brand: { $type: 'color', $value: '#0000ff' } } };
  const LIGHT = { color: { brand: { $type: 'color', $value: '#ff0000' } } };

  function writeTheme() {
    write('tokens/base.tokens.json', TOKEN);
    write('modifiers/color-scheme/light.tokens.json', LIGHT);
    write('modifiers/color-scheme/dark.tokens.json', DARK);
  }

  test('returns resolver, then set and modifier files in resolution order', () => {
    writeTheme();
    write('theme.resolver.json', {
      version: '2025.10',
      sets: {
        base: {
          sources: [{ $ref: './other.tokens.json' }, { $ref: './tokens/base.tokens.json' }]
        }
      },
      modifiers: {
        'color-scheme': {
          contexts: {
            light: [{ $ref: './modifiers/color-scheme/light.tokens.json' }],
            dark: [{ $ref: './modifiers/color-scheme/dark.tokens.json' }]
          },
          default: 'light'
        }
      },
      resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/color-scheme' }]
    });
    write('other.tokens.json', {
      size: { base: { $type: 'dimension', $value: { value: 1, unit: 'em' } } }
    });

    const files = dtcgResolver('theme.resolver.json');

    expect(files).toStrictEqual([
      'theme.resolver.json',
      'other.tokens.json',
      'tokens/base.tokens.json',
      'modifiers/color-scheme/light.tokens.json',
      'modifiers/color-scheme/dark.tokens.json'
    ]);
  });

  test('throws for empty resolutionOrder', () => {
    write('theme.resolver.json', { version: '2025.10', resolutionOrder: [] });

    expect(() => dtcgResolver('theme.resolver.json')).toThrow(/non-empty resolutionOrder/u);
  });

  test('throws for resolutionOrder steps that are not set or modifier refs', () => {
    write('theme.resolver.json', {
      version: '2025.10',
      resolutionOrder: [{ $ref: '#/other/thing' }]
    });

    expect(() => dtcgResolver('theme.resolver.json')).toThrow(/#\/sets\/\* or #\/modifiers\/\*/u);
  });

  test('throws for undeclared set', () => {
    write('theme.resolver.json', {
      version: '2025.10',
      resolutionOrder: [{ $ref: '#/sets/missing' }]
    });

    expect(() => dtcgResolver('theme.resolver.json')).toThrow(/set "missing"/u);
  });

  test('throws for undeclared modifier', () => {
    write('theme.resolver.json', {
      version: '2025.10',
      resolutionOrder: [{ $ref: '#/modifiers/missing' }]
    });

    expect(() => dtcgResolver('theme.resolver.json')).toThrow(/modifier "missing"/u);
  });

  test('throws for modifier without contexts', () => {
    write('theme.resolver.json', {
      version: '2025.10',
      modifiers: { theme: { contexts: {} } },
      resolutionOrder: [{ $ref: '#/modifiers/theme' }]
    });

    expect(() => dtcgResolver('theme.resolver.json')).toThrow(/declares no contexts/u);
  });

  test('throws for modifier with a single context', () => {
    writeTheme();
    write('theme.resolver.json', {
      version: '2025.10',
      modifiers: {
        'color-scheme': {
          contexts: { dark: [{ $ref: './modifiers/color-scheme/dark.tokens.json' }] }
        }
      },
      resolutionOrder: [{ $ref: '#/modifiers/color-scheme' }]
    });

    expect(() => dtcgResolver('theme.resolver.json')).toThrow(/single context/u);
  });

  test('throws when default is not a declared context', () => {
    writeTheme();
    write('theme.resolver.json', {
      version: '2025.10',
      modifiers: {
        'color-scheme': {
          contexts: {
            light: [{ $ref: './modifiers/color-scheme/light.tokens.json' }],
            dark: [{ $ref: './modifiers/color-scheme/dark.tokens.json' }]
          },
          default: 'black'
        }
      },
      resolutionOrder: [{ $ref: '#/modifiers/color-scheme' }]
    });

    expect(() => dtcgResolver('theme.resolver.json')).toThrow(/not a declared context/u);
  });

  test('throws for inline sources', () => {
    write('theme.resolver.json', {
      version: '2025.10',
      sets: { base: { sources: [{ color: { $type: 'color', $value: '#fff' } }] } },
      resolutionOrder: [{ $ref: '#/sets/base' }]
    });

    expect(() => dtcgResolver('theme.resolver.json')).toThrow(/inline sources/u);
  });

  test('throws for missing referenced files', () => {
    write('theme.resolver.json', {
      version: '2025.10',
      sets: { base: { sources: [{ $ref: './nope.tokens.json' }] } },
      resolutionOrder: [{ $ref: '#/sets/base' }]
    });

    expect(() => dtcgResolver('theme.resolver.json')).toThrow(/does not exist/u);
  });

  test('throws for modifier files outside the modifiers layout', () => {
    writeTheme();
    write('elsewhere/dark.tokens.json', DARK);
    write('theme.resolver.json', {
      version: '2025.10',
      modifiers: {
        'color-scheme': {
          contexts: {
            light: [{ $ref: './modifiers/color-scheme/light.tokens.json' }],
            dark: [{ $ref: './elsewhere/dark.tokens.json' }]
          }
        }
      },
      resolutionOrder: [{ $ref: '#/modifiers/color-scheme' }]
    });

    expect(() => dtcgResolver('theme.resolver.json')).toThrow(
      /modifiers\/color-scheme\/dark\.tokens\.json/u
    );
  });
});
