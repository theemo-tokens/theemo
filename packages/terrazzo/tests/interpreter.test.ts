import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { defineConfig, Logger, parse } from '@terrazzo/parser';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

import {
  isContextualByPermutation,
  isContextualToken,
  isCSSProperty,
  matchesContexts
} from '../src/context.js';
import { theemoInterpreter } from '../src/interpreter.js';

import type { TokenNormalized } from '@terrazzo/parser';

function tmpdir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'theemo-tz-'));
}

const write = (file: string, contents: unknown) => {
  const target = path.join(process.cwd(), file);

  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, JSON.stringify(contents));
};

async function setup() {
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

  const resolverPath = path.resolve('theme.resolver.json');
  const logger = new Logger({ level: 'error' });
  const config = defineConfig(
    { tokens: [resolverPath], plugins: [] },
    {
      cwd: new URL(`file://${process.cwd()}/`),
      logger
    }
  );

  const parsed = await parse(
    [{ filename: new URL(`file://${resolverPath}`), src: fs.readFileSync(resolverPath, 'utf8') }],
    { config, logger, skipLint: true }
  );

  await theemoInterpreter().transform?.({
    context: { logger },
    tokens: parsed.tokens,
    sources: parsed.sources,
    resolver: parsed.resolver,
    getTransforms: () => [],
    setTransform: () => void 0
  });

  return parsed.tokens;
}

describe('theemoInterpreter', () => {
  let directory: string;
  let previousCwd: string;
  let tokens: Record<string, TokenNormalized>;

  beforeEach(async () => {
    previousCwd = process.cwd();
    directory = tmpdir();
    process.chdir(directory);
    tokens = await setup();
  });

  afterEach(() => {
    process.chdir(previousCwd);
    fs.rmSync(directory, { force: true, recursive: true });
  });

  test('annotates tokens that change across contexts', () => {
    expect(isContextualToken(tokens['text.normal'])).toBeTruthy();
    expect(isContextualToken(tokens['size.step'])).toBeTruthy();
  });

  test('leaves untouched tokens plain', () => {
    expect(isContextualToken(tokens['color.dark'])).toBeFalsy();
    expect(isContextualToken(tokens['color.ramp'])).toBeFalsy();
    expect(isContextualToken(tokens['size.base'])).toBeFalsy();
  });

  test('matchesContexts reads the annotated entries', () => {
    expect(
      matchesContexts(tokens['text.normal'], { 'color-scheme': ['light', 'dark'] })
    ).toBeTruthy();
    expect(matchesContexts(tokens['text.normal'], { density: 'compact' })).toBeFalsy();
    expect(matchesContexts(tokens['size.step'], { density: 'compact' })).toBeTruthy();
  });

  test('isContextualByPermutation ignores modifiers the permutation does not declare', () => {
    const compact = { density: 'compact' };

    expect(isContextualByPermutation(tokens['size.step'], compact)).toBeTruthy();
    // the permutation names no color-scheme, the light/dark entries never apply
    expect(isContextualByPermutation(tokens['text.normal'], compact)).toBeFalsy();
  });

  test('isCSSProperty selects literals without transforms or contexts', () => {
    expect(isCSSProperty(tokens['color.dark'])).toBeTruthy();
    expect(isCSSProperty(tokens['size.base'])).toBeTruthy();
    expect(isCSSProperty(tokens['color.brand'])).toBeFalsy();
    expect(isCSSProperty(tokens['color.ramp'])).toBeFalsy();
    expect(isCSSProperty(tokens['text.normal'])).toBeFalsy();
  });
});
