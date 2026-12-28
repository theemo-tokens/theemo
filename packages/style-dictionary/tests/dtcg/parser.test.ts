import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, test } from 'vitest';

import { dtcgParser, dtcgResolver } from '../../src/dtcg/parser.js';

function tmpdir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'theemo-dtcg-'));
}

const TOKEN = { color: { brand: { $type: 'color', $value: '#ff0000' } } };

const resolverDocument = (overrides: Record<string, unknown> = {}) => ({
  version: '2025.10',
  sets: { base: { sources: [{ $ref: './base.tokens.json' }] } },
  resolutionOrder: [{ $ref: '#/sets/base' }],
  ...overrides
});

describe('dtcgParser', () => {
  let directory: string;

  beforeEach(() => {
    directory = tmpdir();
  });

  afterEach(() => {
    fs.rmSync(directory, { force: true, recursive: true });
  });

  function write(file: string, contents: unknown): string {
    const target = path.join(directory, file);

    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, JSON.stringify(contents));

    return target;
  }

  /**
   * Parses a resolver document with the hook, files the document references
   * are written from the given map first.
   */
  async function parse(
    document: Record<string, unknown>,
    files: Record<string, unknown> = {}
  ): Promise<Record<string, unknown>> {
    for (const [file, contents] of Object.entries(files)) {
      write(file, contents);
    }

    const filePath = write('theme.resolver.json', document);

    return await dtcgParser.parser({
      filePath,
      contents: JSON.stringify(document)
    });
  }

  test('only claims resolver documents', () => {
    const pattern = new RegExp(dtcgParser.pattern.source, dtcgParser.pattern.flags);

    expect(pattern.test(path.join('dtcg', 'super-theemo.resolver.json'))).toBeTruthy();
    expect(
      pattern.test(path.join('dtcg', 'modifiers', 'density', 'compact.tokens.json'))
    ).toBeFalsy();
    expect(pattern.test(path.join('dtcg', 'palette.tokens.json'))).toBeFalsy();
  });

  test('folds modifier contexts into constrained entries', async () => {
    const result = await parse(
      resolverDocument({
        modifiers: {
          'color-scheme': {
            contexts: {
              light: [{ $ref: './lights.json' }],
              dark: [{ $ref: './darks.json' }]
            },
            default: 'light'
          }
        },
        resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/color-scheme' }]
      }),
      {
        'base.tokens.json': {
          palette: {
            $type: 'color',
            dark: { $value: '#000000' },
            light: { $value: '#ffffff' }
          },
          text: { normal: { $type: 'color', $value: '{palette.dark}' } }
        },
        'lights.json': { text: { normal: { $value: '{palette.dark}' } } },
        'darks.json': { text: { normal: { $value: '{palette.light}' } } }
      }
    );

    // context files live anywhere, the layout is not imposed by the polyfill
    expect(result.text).toStrictEqual({
      normal: {
        $type: 'color',
        $value: [
          { value: '{palette.dark}', features: { 'color-scheme': 'light' } },
          { value: '{palette.light}', features: { 'color-scheme': 'dark' } }
        ]
      }
    });
  });

  test('merges set files in resolution order', async () => {
    const result = await parse(
      resolverDocument({
        sets: {
          base: {
            sources: [{ $ref: './a.tokens.json' }, { $ref: './b.tokens.json' }]
          }
        }
      }),
      {
        'a.tokens.json': { color: { brand: { $type: 'color', $value: '#000000' } } },
        'b.tokens.json': { color: { brand: { $type: 'color', $value: '#ff0000' } } }
      }
    );

    expect(result.color).toStrictEqual({ brand: { $type: 'color', $value: '#ff0000' } });
  });

  test('keeps references untouched', async () => {
    const result = await parse(
      resolverDocument({
        modifiers: {
          density: {
            contexts: {
              comfortable: [{ $ref: './comfortable.json' }],
              compact: [{ $ref: './compact.json' }]
            }
          }
        },
        resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/density' }]
      }),
      {
        'base.tokens.json': { spacing: { density: { $type: 'number', $value: 1 } } },
        'comfortable.json': { spacing: { density: { $type: 'number', $value: 1 } } },
        'compact.json': { spacing: { density: { $type: 'number', $value: '{sizing.compact}' } } }
      }
    );

    const entries = (result.spacing as Record<string, { $value: unknown }>).density.$value as {
      value: unknown;
    }[];

    expect(entries[1]?.value).toBe('{sizing.compact}');
  });

  test('supports inline sources and contexts sharing files', async () => {
    const result = await parse(
      {
        version: '2025.10',
        sets: {
          base: {
            sources: [{ $ref: './base.tokens.json' }, { extra: { $type: 'number', $value: 4 } }]
          }
        },
        modifiers: {
          contrast: {
            contexts: {
              more: [{ $ref: './shared.tokens.json' }],
              less: [{ $ref: './base.tokens.json' }, { color: { brand: { $value: '#000000' } } }]
            }
          }
        },
        resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/contrast' }]
      },
      {
        'base.tokens.json': { color: { brand: { $type: 'color', $value: '#ff0000' } } },
        'shared.tokens.json': { color: { brand: { $type: 'color', $value: '#ffffff' } } }
      }
    );

    expect(result).toMatchObject({
      extra: { $type: 'number', $value: 4 },
      color: {
        brand: {
          $value: [
            { value: '#ffffff', features: { contrast: 'more' } },
            { value: '#000000', features: { contrast: 'less' } }
          ]
        }
      }
    });
  });

  test('combines options of multiple varying modifiers, later modifiers win', async () => {
    const result = await parse(
      resolverDocument({
        modifiers: {
          'color-scheme': {
            contexts: {
              light: [{ $ref: './cs-light.json' }],
              dark: [{ $ref: './cs-dark.json' }]
            }
          },
          density: {
            contexts: {
              comfortable: [{ $ref: './d-comfortable.json' }],
              compact: [{ $ref: './d-compact.json' }]
            }
          }
        },
        resolutionOrder: [
          { $ref: '#/sets/base' },
          { $ref: '#/modifiers/color-scheme' },
          { $ref: '#/modifiers/density' }
        ]
      }),
      {
        'base.tokens.json': { text: { normal: { $type: 'color', $value: 'a' } } },
        'cs-light.json': { text: { normal: { $type: 'color', $value: 'a' } } },
        'cs-dark.json': { text: { normal: { $type: 'color', $value: 'd' } } },
        'd-comfortable.json': { text: { normal: { $type: 'color', $value: 'a' } } },
        'd-compact.json': { text: { normal: { $type: 'color', $value: 'c' } } }
      }
    );

    // the value is resolved by @terrazzo/parser per permutation, density comes
    // after color-scheme in resolutionOrder and masks it, so the token only
    // depends on density and carries just that feature
    expect((result.text as Record<string, unknown>).normal).toMatchObject({
      $value: [
        { value: 'a', features: { density: 'comfortable' } },
        { value: 'c', features: { density: 'compact' } }
      ]
    });
  });

  test('keeps tokens scalar when no context varies them', async () => {
    const result = await parse(
      resolverDocument({
        modifiers: {
          'color-scheme': {
            contexts: {
              light: [{ $ref: './light.json' }],
              dark: [{ $ref: './dark.json' }]
            }
          }
        },
        resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/color-scheme' }]
      }),
      {
        'base.tokens.json': TOKEN,
        'light.json': TOKEN,
        'dark.json': TOKEN
      }
    );

    expect(result.color).toStrictEqual({ brand: { $type: 'color', $value: '#ff0000' } });
  });

  test('takes tokens from the default contexts into the base value', async () => {
    const result = await parse(
      resolverDocument({
        modifiers: {
          'color-scheme': {
            contexts: {
              light: [{ $ref: './light.json' }],
              dark: [{ $ref: './dark.json' }]
            },
            default: 'light'
          }
        },
        resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/color-scheme' }]
      }),
      {
        'base.tokens.json': { text: { normal: { $type: 'color', $value: '#000000' } } },
        'light.json': { text: { normal: { $type: 'color', $value: '#ffffff' } } },
        'dark.json': { text: { normal: { $type: 'color', $value: '#000000' } } }
      }
    );

    // the default context is part of the default permutation, dark varies it
    expect(result.text).toStrictEqual({
      normal: {
        $type: 'color',
        $value: [
          { value: '#ffffff', features: { 'color-scheme': 'light' } },
          { value: '#000000', features: { 'color-scheme': 'dark' } }
        ]
      }
    });
  });

  test('emits entries only for permutations that declare a context-only token', async () => {
    const result = await parse(
      resolverDocument({
        modifiers: {
          'color-scheme': {
            contexts: {
              light: [{ $ref: './light.json' }],
              dark: [{ $ref: './dark.json' }]
            },
            default: 'light'
          }
        },
        resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/color-scheme' }]
      }),
      {
        'base.tokens.json': TOKEN,
        'light.json': {},
        'dark.json': { color: { extra: { $type: 'color', $value: '#0000ff' } } }
      }
    );

    expect(result.color).toStrictEqual({
      brand: { $type: 'color', $value: '#ff0000' },
      extra: {
        $type: 'color',
        $value: [{ value: '#0000ff', features: { 'color-scheme': 'dark' } }]
      }
    });
  });

  test('derives token types from group declarations', async () => {
    const result = await parse(
      resolverDocument({
        modifiers: {
          'color-scheme': {
            contexts: {
              light: [{ $ref: './light.json' }],
              dark: [{ $ref: './dark.json' }]
            },
            default: 'light'
          }
        },
        resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/color-scheme' }]
      }),
      {
        'base.tokens.json': { color: { $type: 'color', brand: { $value: '#ff0000' } } },
        'light.json': { color: { $type: 'color', extra: { $value: '#00ff00' } } },
        'dark.json': { color: { extra: { $value: '#0000ff' } } }
      }
    );

    expect((result.color as Record<string, unknown>).extra).toMatchObject({
      $type: 'color',
      $value: [
        { value: '#00ff00', features: { 'color-scheme': 'light' } },
        { value: '#0000ff', features: { 'color-scheme': 'dark' } }
      ]
    });
  });

  test('records transforms of constrained entries', async () => {
    const result = await parse(
      resolverDocument({
        modifiers: {
          density: {
            contexts: {
              comfortable: [{ $ref: './comfortable.json' }],
              compact: [{ $ref: './compact.json' }]
            }
          }
        },
        resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/density' }]
      }),
      {
        'base.tokens.json': {
          color: { $type: 'color', red: { $value: '#ff0000' }, blue: { $value: '#0000ff' } },
          palette: { base: { $type: 'color', $value: '{color.red}' } }
        },
        'comfortable.json': {
          palette: { base: { $type: 'color', $value: '{color.red}' } }
        },
        'compact.json': {
          palette: {
            base: {
              $type: 'color',
              $value: '{color.blue}',
              $extensions: { 'io.theemo': { transforms: { alpha: -10 } } }
            }
          }
        }
      }
    );

    expect((result.palette as Record<string, unknown>).base).toStrictEqual({
      $type: 'color',
      $value: [
        { value: '{color.red}', features: { density: 'comfortable' } },
        { value: '{color.blue}', transforms: { alpha: -10 }, features: { density: 'compact' } }
      ]
    });
  });

  test('rejects documents that are not DTCG resolver documents', async () => {
    await expect(
      parse({ $schema: 'https://www.designtokens.org/schemas/2025.10/format.json', ...TOKEN })
    ).rejects.toThrow(/not a DTCG resolver document/u);
  });

  test('rejects resolver-like documents without resolutionOrder', async () => {
    await expect(parse({ version: '2025.10', sets: {} })).rejects.toThrow();
  });

  test('throws for references to files that do not exist', async () => {
    await expect(
      parse(
        {
          version: '2025.10',
          sets: { base: { sources: [{ $ref: './nope.tokens.json' }] } },
          resolutionOrder: [{ $ref: '#/sets/base' }]
        },
        {}
      )
    ).rejects.toThrow(/nope\.tokens\.json/u);
  });
});

describe('dtcgResolver', () => {
  let directory: string;

  beforeEach(() => {
    directory = tmpdir();
  });

  afterEach(() => {
    fs.rmSync(directory, { force: true, recursive: true });
  });

  test('returns the resolver document as the only source', () => {
    const file = path.join(directory, 'theme.resolver.json');

    fs.writeFileSync(file, JSON.stringify({ version: '2025.10' }));

    expect(dtcgResolver(file)).toStrictEqual([file]);
  });

  test('throws for files that are not resolver documents', () => {
    expect(() => dtcgResolver(path.join(directory, 'theme.json'))).toThrow(
      /must end with \.resolver\.json/u
    );
  });

  test('throws for missing resolver documents', () => {
    expect(() => dtcgResolver(path.join(directory, 'nope.resolver.json'))).toThrow(
      /does not exist/u
    );
  });
});
