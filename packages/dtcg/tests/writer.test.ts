import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { TokenCollection } from '@theemo/tokens';
import type { Token } from '@theemo/tokens';

import { defaultGetModifier, dtcgWriter } from '../src/index';

function tmpdir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'theemo-dtcg-'));
}

function collection(...tokens: Token[]): TokenCollection {
  return new TokenCollection(tokens);
}

describe('dtcgWriter', () => {
  let directory: string;
  let previousCwd: string;

  function setPackage(pkg: Record<string, unknown>) {
    fs.writeFileSync(path.join(directory, 'package.json'), JSON.stringify(pkg));
  }

  beforeEach(() => {
    previousCwd = process.cwd();
    directory = tmpdir();
    setPackage({ theemo: { name: 'theemo' } });
    process.chdir(directory);
  });

  afterEach(() => {
    process.chdir(previousCwd);
    fs.rmSync(directory, { force: true, recursive: true });
  });

  function read(file: string) {
    return JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8')) as Record<
      string,
      unknown
    >;
  }

  test('writes token values as they are', () => {
    const writer = dtcgWriter({ directory });

    writer.write(
      collection(
        {
          name: 'color.brand',
          $type: 'color',
          $value: '#2a50d5'
        },
        {
          name: 'color.border',
          $type: 'color',
          $value: '{color.brand}'
        },
        {
          name: 'size.base',
          $type: 'dimension',
          $value: { value: 16, unit: 'px' }
        },
        {
          name: 'label',
          $type: 'string',
          $value: 'hello'
        },
        {
          name: 'shape.popover',
          $type: 'shadow',
          $value: [
            {
              color: { colorSpace: 'srgb', components: [0, 0, 0], alpha: 0.25, hex: '#000000' },
              offsetX: { value: 0, unit: 'px' },
              offsetY: { value: 6, unit: 'px' },
              blur: { value: 6, unit: 'px' },
              spread: { value: 0, unit: 'px' }
            }
          ]
        }
      )
    );

    const file = read('color.tokens.json').color as Record<string, unknown>;
    const color = file.brand as Record<string, unknown>;

    expect(color.$type).toBe('color');
    expect(color.$value).toBe('#2a50d5');
    expect(color.$extensions).toBeUndefined();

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
      }
    ]);
  });

  test('writes transforms of computed values into the theemo extensions, unapplied', () => {
    const writer = dtcgWriter({ directory });

    writer.write(
      collection({
        name: 'palette.derived',
        $type: 'color',
        $value: { value: '#112055', transforms: { lightness: -30 } }
      })
    );

    const token = (read('palette.tokens.json').palette as Record<string, unknown>)
      .derived as Record<string, unknown>;

    // the base value is kept, the transforms describe how to compute from it
    expect(token.$value).toBe('#112055');
    expect(token.$extensions).toEqual({
      'io.theemo': { transforms: { lightness: -30 } }
    });
  });

  test('writes constrained values as modifier contexts', () => {
    const writer = dtcgWriter({ directory });

    writer.write(
      collection({
        name: 'intent.action.background',
        $type: 'color',
        $value: [
          { value: '#2a50d5', features: { 'color-scheme': 'light' } },
          {
            value: '#112055',
            transforms: { lightness: -30 },
            features: { 'color-scheme': 'dark' }
          }
        ]
      } as unknown as Token)
    );

    const base = read('intent.tokens.json').intent as Record<string, Record<string, unknown>>;
    const action = base.action as Record<string, Record<string, unknown>>;

    // the base value mirrors the first entry, transforms live with the entry
    expect(action.background.$value).toBe('#2a50d5');
    expect(action.background.$extensions).toBeUndefined();

    const light = read('modifiers/color-scheme/light.tokens.json');
    const dark = read('modifiers/color-scheme/dark.tokens.json');

    expect(
      ((light.intent as Record<string, unknown>).action as Record<string, unknown>).background
    ).toStrictEqual({ $type: 'color', $value: '#2a50d5' });

    expect(
      ((dark.intent as Record<string, unknown>).action as Record<string, unknown>).background
    ).toStrictEqual({
      $type: 'color',
      $value: '#112055',
      $extensions: { 'io.theemo': { transforms: { lightness: -30 } } }
    });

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

  test('writes scope constraints as scope modifier contexts', () => {
    const writer = dtcgWriter({ directory });

    writer.write(
      collection({
        name: 'hero.background',
        $type: 'color',
        $value: [
          { value: 'darkblue', scope: 'invert' },
          { value: 'lightblue', scope: 'page' }
        ]
      } as unknown as Token)
    );

    const hero = read('hero.tokens.json').hero as Record<string, Record<string, unknown>>;

    expect(hero.background.$value).toBe('darkblue');
    expect(hero.background.$extensions).toBeUndefined();

    const invert = read('modifiers/scope/invert.tokens.json').hero as Record<
      string,
      Record<string, unknown>
    >;

    expect(invert.background).toStrictEqual({ $type: 'color', $value: 'darkblue' });

    const resolver = read('theemo.resolver.json');

    expect(resolver.modifiers).toMatchObject({
      scope: {
        contexts: {
          invert: [{ $ref: './modifiers/scope/invert.tokens.json' }],
          page: [{ $ref: './modifiers/scope/page.tokens.json' }]
        },
        default: 'invert'
      }
    });
  });

  test('skips constrained values which have no modifier equivalent', () => {
    // silence the expected warning
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {
      // noop
    });
    const writer = dtcgWriter({ directory });

    writer.write(
      collection({
        name: 'surface.background',
        $type: 'color',
        $value: [{ value: '#ffffff', features: { 'color-scheme': 'light', density: 'compact' } }]
      } as unknown as Token)
    );

    const surface = (read('surface.tokens.json').surface as Record<string, unknown>)
      .background as Record<string, unknown>;

    expect(surface.$value).toBe('#ffffff');
    expect(surface.$extensions).toBeUndefined();
    expect(fs.existsSync(path.join(directory, 'modifiers'))).toBe(false);
    expect(read('theemo.resolver.json').modifiers).toBeUndefined();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  test('supports customizing how constraints map to modifiers', () => {
    const writer = dtcgWriter({
      directory,
      getModifier(constraint) {
        const features = constraint.features;

        if (features?.['color-scheme'] === 'dark' && features.density === 'compact') {
          return { modifier: 'theme', context: 'dark-compact' };
        }

        return defaultGetModifier(constraint);
      }
    });

    writer.write(
      collection({
        name: 'surface.background',
        $type: 'color',
        $value: [
          { value: '#ffffff', features: { 'color-scheme': 'light' } },
          { value: '#000000', features: { 'color-scheme': 'dark', density: 'compact' } }
        ]
      } as unknown as Token)
    );

    const theme = read('modifiers/theme/dark-compact.tokens.json').surface as Record<
      string,
      Record<string, unknown>
    >;

    expect(theme.background).toStrictEqual({ $type: 'color', $value: '#000000' });
  });

  test('keeps $description and $deprecated', () => {
    const writer = dtcgWriter({ directory });

    writer.write(
      collection({
        name: 'retired.token',
        $type: 'color',
        $value: '#d9d9d9',
        $description: 'gone soon',
        $deprecated: 'use color.brand'
      })
    );

    const retired = read('retired.tokens.json').retired as Record<string, unknown>;
    const token = retired.token as Record<string, unknown>;

    expect(token.$description).toBe('gone soon');
    expect(token.$deprecated).toBe('use color.brand');
  });

  test('supports customizing the layout', () => {
    setPackage({ theemo: { name: 'playground' } });
    const writer = dtcgWriter({
      directory,
      setForToken: () => 'foundation',
      fileForToken: () => 'all',
      dataForToken: (token) => ({ topic: token.name.split('.')[0] })
    });

    writer.write(collection({ name: 'color.brand', $type: 'color', $value: '#2a50d5' }));

    const foundation = read('foundation/all.tokens.json');

    expect(
      (foundation.color as Record<string, Record<string, Record<string, unknown>>>).brand
    ).toStrictEqual({
      $type: 'color',
      $value: '#2a50d5',
      topic: 'color'
    });

    const resolver = read('playground.resolver.json');

    expect(resolver.name).toBe('playground');
    const sets = resolver.sets as Record<string, { sources: unknown[] }>;

    expect(sets.foundation.sources).toEqual([{ $ref: './foundation/all.tokens.json' }]);
    expect(resolver.resolutionOrder).toEqual([{ $ref: '#/sets/foundation' }]);
  });

  test('takes the name from package.json theemo field', () => {
    setPackage({ name: 'my-theme', theemo: { name: 'aurora' } });

    const writer = dtcgWriter({ directory });

    writer.write(collection({ name: 'color.brand', $type: 'color', $value: '#2a50d5' }));

    expect(read('aurora.resolver.json').name).toBe('aurora');
  });

  test('falls back to theemo and hints how to change it', () => {
    setPackage({ name: 'my-theme' });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {
      // noop
    });

    const writer = dtcgWriter({ directory });

    writer.write(collection({ name: 'color.brand', $type: 'color', $value: '#2a50d5' }));

    const resolver = read('theemo.resolver.json');

    expect(resolver.name).toBe('theemo');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('package.json'));
    warn.mockRestore();
  });
});
