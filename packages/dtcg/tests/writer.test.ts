import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, test } from 'vitest';

import { TokenCollection } from '@theemo/tokens';
import type { Token } from '@theemo/tokens';

import { dtcgWriter } from '../src/index';

const c = (n: number) => Math.round((n / 255) * 1e6) / 1e6;

function tmpdir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'theemo-dtcg-'));
}

function collection(...tokens: Token[]): TokenCollection {
  return new TokenCollection(tokens);
}

describe('dtcgWriter', () => {
  let directory: string;

  beforeEach(() => {
    directory = tmpdir();
  });

  afterEach(() => {
    fs.rmSync(directory, { force: true, recursive: true });
  });

  function read(file: string) {
    return JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8')) as Record<
      string,
      unknown
    >;
  }

  test('writes spec compliant values', () => {
    const writer = dtcgWriter({ directory });

    writer.write(
      collection(
        {
          name: 'color.brand',
          type: 'color',
          value: '#2a50d5'
        },
        {
          name: 'color.border',
          type: 'color',
          value: '{color.brand}'
        },
        {
          name: 'size.base',
          type: 'dimension',
          value: '16px'
        },
        {
          name: 'label',
          type: 'content',
          value: 'hello'
        },
        {
          name: 'shape.popover',
          type: 'shadow',
          value: [
            {
              color: 'rgba(0, 0, 0, 0.25)',
              offsetX: '0px',
              offsetY: '6px',
              blur: '6px',
              spread: '0px'
            },
            {
              color: 'rgba(0, 0, 0, 0.25)',
              offsetX: '0px',
              offsetY: '3px',
              blur: '6px',
              spread: '0px'
            }
          ]
        }
      )
    );

    const file = read('color.tokens.json').color as Record<string, unknown>;
    const color = file.brand as Record<string, unknown>;

    expect(color.$type).toBe('color');
    expect(color.$value).toEqual({
      colorSpace: 'srgb',
      components: [c(42), c(80), c(213)],
      hex: '#2a50d5'
    });

    const border = file.border as Record<string, unknown>;

    expect(border.$value).toBe('{color.brand}');

    const size = (read('size.tokens.json').size as Record<string, unknown>).base as Record<
      string,
      unknown
    >;

    expect(size.$value).toEqual({ value: 16, unit: 'px' });

    const label = read('tokens.tokens.json').label as Record<string, unknown>;

    expect(label.$type).toBe('string');

    const shape = (read('shape.tokens.json').shape as Record<string, unknown>).popover as Record<
      string,
      unknown
    >;

    expect(shape.$type).toBe('shadow');
    expect(shape.$value).toEqual([
      {
        color: { colorSpace: 'srgb', components: [0, 0, 0], alpha: 0.25, hex: '#000000' },
        offsetX: { value: 0, unit: 'px' },
        offsetY: { value: 6, unit: 'px' },
        blur: { value: 6, unit: 'px' },
        spread: { value: 0, unit: 'px' }
      },
      {
        color: { colorSpace: 'srgb', components: [0, 0, 0], alpha: 0.25, hex: '#000000' },
        offsetX: { value: 0, unit: 'px' },
        offsetY: { value: 3, unit: 'px' },
        blur: { value: 6, unit: 'px' },
        spread: { value: 0, unit: 'px' }
      }
    ]);
  });

  test('writes constrained values as modifier contexts', () => {
    const writer = dtcgWriter({ directory });

    writer.write(
      collection({
        name: 'intent.action.background',
        type: 'color',
        value: [
          { value: '#2a50d5', features: { 'color-scheme': 'light' } },
          { value: '#80e5d6', features: { 'color-scheme': 'dark' } }
        ]
      })
    );

    const base = read('intent.tokens.json').intent as Record<string, Record<string, unknown>>;
    const action = base.action as Record<string, Record<string, unknown>>;

    expect(action.background.$value).toEqual({
      colorSpace: 'srgb',
      components: [c(42), c(80), c(213)],
      hex: '#2a50d5'
    });
    // the features live in the modifier contexts, not in extensions
    expect(action.background.$extensions).toBeUndefined();

    const light = read('modifiers/color-scheme/light.tokens.json');
    const dark = read('modifiers/color-scheme/dark.tokens.json');

    expect(
      ((light.intent as Record<string, unknown>).action as Record<string, unknown>).background
    ).toBeDefined();
    expect(
      ((dark.intent as Record<string, unknown>).action as Record<string, unknown>).background
    ).toBeDefined();

    const resolver = read('theemo.resolver.json');

    expect(resolver.version).toBe('2025.10');
    expect(resolver.modifiers).toMatchObject({
      'color-scheme': {
        contexts: {
          light: [{ $ref: './modifiers/color-scheme/light.tokens.json' }],
          dark: [{ $ref: './modifiers/color-scheme/dark.tokens.json' }]
        },
        default: 'light'
      }
    });
    expect(resolver.resolutionOrder).toEqual([
      { $ref: '#/sets/base' },
      { $ref: '#/modifiers/color-scheme' }
    ]);
  });

  test('keeps constraints which cannot be mapped to modifiers in extensions', () => {
    const writer = dtcgWriter({ directory });

    writer.write(
      collection({
        name: 'surface.background',
        type: 'color',
        value: [
          { value: '#ffffff', features: { 'color-scheme': 'light', density: 'compact' } },
          { value: '#333333', scope: 'card' }
        ]
      })
    );

    const surface = (read('surface.tokens.json').surface as Record<string, unknown>)
      .background as Record<string, unknown>;

    expect(surface.$extensions).toEqual({
      'io.theemo': {
        constraints: [
          {
            value: { colorSpace: 'srgb', components: [1, 1, 1], hex: '#ffffff' },
            features: { 'color-scheme': 'light', density: 'compact' }
          },
          {
            value: { colorSpace: 'srgb', components: [0.2, 0.2, 0.2], hex: '#333333' },
            scope: 'card'
          }
        ]
      }
    });
    expect(fs.existsSync(path.join(directory, 'modifiers'))).toBe(false);

    const resolver = read('theemo.resolver.json');

    expect(resolver.modifiers).toBeUndefined();
  });

  test('supports customizing the layout', () => {
    const writer = dtcgWriter({
      directory,
      name: 'playground',
      setForToken: () => 'foundation',
      fileForToken: () => 'all',
      dataForToken: (token) => ({ topic: token.name.split('.')[0] })
    });

    writer.write(collection({ name: 'color.brand', type: 'color', value: '#2a50d5' }));

    const foundation = read('foundation/all.tokens.json');

    expect(
      (foundation.color as Record<string, Record<string, Record<string, unknown>>>).brand
        .$extensions
    ).toEqual({
      'io.theemo': { data: { topic: 'color' } }
    });

    const resolver = read('playground.resolver.json');

    expect(resolver.name).toBe('playground');
    const sets = resolver.sets as Record<string, { sources: unknown[] }>;

    expect(sets.foundation.sources).toEqual([{ $ref: './foundation/all.tokens.json' }]);
    expect(resolver.resolutionOrder).toEqual([{ $ref: '#/sets/foundation' }]);
  });
});
