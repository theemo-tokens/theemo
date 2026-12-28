import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { build, defineConfig, Logger, parse } from '@terrazzo/parser';
import css from '@terrazzo/plugin-css';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

import { matchesConstraints, transformTheemoValue } from '../src/index.js';
import { theemoTokenInterpreter } from '../src/interpreter.js';

function tmpdir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'theemo-tz-'));
}

const write = (file: string, contents: unknown) => {
  const target = path.join(process.cwd(), file);

  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, JSON.stringify(contents));
};

const DENSITY = 'density';
const DENSITY_COMPACT = { [DENSITY]: 'compact' };
const DENSITY_COMPACT_CONSTRAINTS = { features: DENSITY_COMPACT };

describe('css generation', () => {
  let directory: string;
  let previousCwd: string;

  beforeEach(() => {
    previousCwd = process.cwd();
    directory = tmpdir();
    process.chdir(directory);

    write('base.tokens.json', {
      $schema: 'https://www.designtokens.org/schemas/2025.10/format.json',
      color: {
        dark: { $type: 'color', $value: '#000000' },
        light: { $type: 'color', $value: '#f2f2f2' },
        brand: { $type: 'color', $value: '{color.dark}' },
        ramp: {
          $type: 'color',
          $value: '{color.brand}',
          $extensions: { 'io.theemo': { transforms: { lightness: -40 } } }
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
  });

  afterEach(() => {
    process.chdir(previousCwd);
    fs.rmSync(directory, { force: true, recursive: true });
  });

  test('emits one theme file with merges, transforms, blocks and @property', async () => {
    const resolverPath = path.resolve('theme.resolver.json');
    const logger = new Logger({ level: 'error' });

    const config = defineConfig(
      {
        tokens: [resolverPath],
        plugins: [
          theemoTokenInterpreter(),
          css({
            filename: 'theme.css',
            legacyHex: true,
            propertyDefinitions: true,
            transform: transformTheemoValue,
            permutations: [
              {
                input: {},
                prepare: (contents: string) =>
                  `:root {\n  ${contents}\n  color-scheme: light dark;\n}`
              },
              {
                input: DENSITY_COMPACT,
                transform: (token, options) =>
                  matchesConstraints(token, DENSITY_COMPACT_CONSTRAINTS)
                    ? transformTheemoValue(token, options)
                    : '',
                prepare: (contents: string) =>
                  `[data-theemo-${DENSITY}="compact"] {\n  ${contents}\n}`
              }
            ]
          })
        ]
      },
      { cwd: new URL(`file://${process.cwd()}/`), logger }
    );

    const { tokens, resolver, sources } = await parse(
      [{ filename: new URL(`file://${resolverPath}`), src: fs.readFileSync(resolverPath, 'utf8') }],
      { config, logger, skipLint: true }
    );
    const result = await build(tokens, { resolver, sources, config, logger });

    expect(result.outputFiles).toHaveLength(1);
    const contents = result.outputFiles[0].contents.toString();

    // @property for the literal, resolved dimension
    expect(contents).toContain('@property --color-dark {');
    expect(contents).toContain('initial-value: 1em');
    // references kept as var()
    expect(contents).toContain('--color-brand: var(--color-dark);');
    // color-scheme light and dark merged
    expect(contents).toContain('--text-normal: light-dark(var(--color-dark), var(--color-light));');
    // io.theemo transforms as runtime functions
    expect(contents).toContain('--color-ramp: hsl(from var(--color-brand) h s calc(l - 40));');
    // default value in :root, compact block carries only the varied token
    expect(contents).toContain('--size-step: 1;');
    expect(contents).toContain('[data-theemo-density="compact"] {\n  --size-step: 0.8;\n}');
    expect(contents).not.toContain('--size-step: 0.8;\n  --color');
    // color-scheme declaration
    expect(contents).toContain('color-scheme: light dark;');
  });
});
