import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, test } from 'vitest';

import type { Token } from '@theemo/tokens';

import { dtcgReader } from '../src/index';

function tmpdir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'theemo-dtcg-'));
}

describe('dtcgReader', () => {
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

  test('reads spec files, values pass through as authored', async () => {
    write('tokens/base.tokens.json', {
      color: {
        $type: 'color',
        brand: {
          $value: {
            colorSpace: 'srgb',
            components: [0.16470588235294117, 0.3137254901960784, 0.8352941176470589],
            hex: '#2a50d5'
          }
        },
        border: { $value: '{color.brand}' }
      },
      size: {
        base: { $type: 'dimension', $value: { value: 16, unit: 'px' } }
      },
      label: { $type: 'string', $value: 'hello' }
    });

    const reader = dtcgReader({ files: 'tokens/**/*.json' });
    const collection = await reader.read();
    const list = [...collection] as Token[];

    expect(list.find((token) => token.name === 'color.brand')).toMatchObject({
      $type: 'color',
      $value: {
        colorSpace: 'srgb',
        components: [0.16470588235294117, 0.3137254901960784, 0.8352941176470589],
        hex: '#2a50d5'
      }
    });
    expect(list.find((token) => token.name === 'color.border')).toMatchObject({
      $value: '{color.brand}'
    });
    expect(list.find((token) => token.name === 'size.base')).toMatchObject({
      $type: 'dimension',
      $value: { value: 16, unit: 'px' }
    });
    expect(list.find((token) => token.name === 'label')).toMatchObject({
      $type: 'string',
      $value: 'hello'
    });
  });

  test('reads a resolver with modifiers as constrained values', async () => {
    write('base.tokens.json', {
      intent: {
        action: {
          background: {
            $type: 'color',
            $value: '#2a50d5'
          }
        }
      }
    });
    write('theme/dark.tokens.json', {
      intent: {
        action: {
          background: {
            $value: '#80e5d6'
          }
        }
      }
    });
    write('ds.resolver.json', {
      name: 'DS',
      version: '2025.10',
      resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/color-scheme' }],
      sets: { base: { sources: [{ $ref: './base.tokens.json' }] } },
      modifiers: {
        'color-scheme': {
          contexts: {
            light: [],
            dark: [{ $ref: './theme/dark.tokens.json' }]
          }
        }
      }
    });

    const reader = dtcgReader({ files: '**/*.json' });
    const collection = await reader.read();
    const token = collection.find((each) => each.name === 'intent.action.background');

    expect(token?.$value).toEqual([
      { value: '#2a50d5', features: { 'color-scheme': 'light' } },
      { value: '#80e5d6', features: { 'color-scheme': 'dark' } }
    ]);
  });

  test('restores transforms from the theemo extensions as computed values', async () => {
    write('base.tokens.json', {
      palette: {
        derived: {
          $type: 'color',
          $value: '#112055',
          $extensions: {
            'io.theemo': {
              transforms: { lightness: -30 }
            }
          }
        }
      }
    });

    const reader = dtcgReader({ files: '**/*.json' });
    const collection = await reader.read();
    const token = collection.find((each) => each.name === 'palette.derived');

    // the transforms are read, never applied to the value
    expect(token?.$value).toEqual({ value: '#112055', transforms: { lightness: -30 } });
  });

  test('interprets figma-style mode folders without a resolver', async () => {
    // Figma exports variable collections with modes as one file per mode
    write('Theme/Light.json', {
      color: {
        surface: {
          $type: 'color',
          $value: '#ffffff'
        }
      }
    });
    write('Theme/Dark.json', {
      color: {
        surface: {
          $type: 'color',
          $value: '#333333'
        }
      }
    });

    const reader = dtcgReader({ files: '**/*.json' });
    const collection = await reader.read();
    const token = collection.find((each) => each.name === 'color.surface');

    expect(token?.$value).toEqual([
      { value: '#ffffff', features: { 'color-scheme': 'light' } },
      { value: '#333333', features: { 'color-scheme': 'dark' } }
    ]);
  });

  test('reads scope modifier contexts as scope constraints', async () => {
    write('base.tokens.json', {
      hero: {
        background: { $type: 'color', $value: 'darkblue' }
      }
    });
    write('page.tokens.json', {
      hero: {
        background: { $value: 'lightblue' }
      }
    });
    write('ds.resolver.json', {
      name: 'DS',
      version: '2025.10',
      resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/scope' }],
      sets: { base: { sources: [{ $ref: './base.tokens.json' }] } },
      modifiers: {
        scope: {
          contexts: {
            invert: [],
            page: [{ $ref: './page.tokens.json' }]
          },
          default: 'invert'
        }
      }
    });

    const reader = dtcgReader({ files: '**/*.json' });
    const collection = await reader.read();
    const token = collection.find((each) => each.name === 'hero.background');

    expect(token?.$value).toEqual([
      { value: 'darkblue', scope: 'invert' },
      { value: 'lightblue', scope: 'page' }
    ]);
  });

  test('honors customizing the interpretation', async () => {
    write('base.tokens.json', {
      color: {
        surface: {
          $type: 'color',
          $value: '#ffffff'
        }
      }
    });
    write('dark.tokens.json', {
      color: {
        surface: { $value: '#333333' }
      }
    });
    write('ds.resolver.json', {
      name: 'DS',
      version: '2025.10',
      resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/theme' }],
      sets: { base: { sources: [{ $ref: './base.tokens.json' }] } },
      modifiers: {
        theme: {
          contexts: {
            light: [],
            dark: [{ $ref: './dark.tokens.json' }]
          }
        }
      }
    });

    const reader = dtcgReader({
      files: '**/*.json',
      getConstraints(modifier, context) {
        if (context === 'light') {
          return void 0;
        }

        return { features: { [modifier]: context } };
      }
    });
    const collection = await reader.read();
    const token = collection.find((each) => each.name === 'color.surface');

    expect(token?.$value).toEqual([{ value: '#333333', features: { theme: 'dark' } }]);
  });
});
