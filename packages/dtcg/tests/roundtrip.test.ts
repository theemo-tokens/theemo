import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, test } from 'vitest';

import { TokenCollection } from '@theemo/tokens';
import type { Token } from '@theemo/tokens';

import { dtcgReader, dtcgWriter } from '../src/index';

function byName(list: Token[]): Token[] {
  return [...list].toSorted((a, b) => a.name.localeCompare(b.name));
}

function listFiles(root: string): string[] {
  return fs
    .readdirSync(root, { recursive: true })
    .filter(
      (file): file is string =>
        typeof file === 'string' && fs.statSync(path.join(root, file)).isFile()
    )
    .toSorted((a, b) => a.localeCompare(b));
}

function tmpdir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'theemo-dtcg-'));
}

function collection(...tokens: Token[]): TokenCollection {
  return new TokenCollection(tokens);
}

describe('round trip', () => {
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

  test('reads back what was written', async () => {
    const original = [
      { name: 'color.brand', type: 'color', value: '#2a50d5' },
      { name: 'color.border', type: 'color', value: '{color.brand}' },
      { name: 'size.base', type: 'dimension', value: '16px' },
      { name: 'timing.fast', type: 'duration', value: '200ms' },
      { name: 'label', type: 'content', value: 'hello' },
      { name: 'weight', type: 'number', value: 400 },
      { name: 'font', type: 'fontFamily', value: 'Inter, sans-serif' },
      {
        name: 'type.heading',
        type: 'typography',
        value: {
          fontFamily: 'Inter',
          fontSize: '20px',
          fontWeight: 600,
          letterSpacing: '0px',
          lineHeight: 1.21,
          textTransform: 'none'
        }
      },
      {
        name: 'shape.container',
        type: 'shadow',
        value: {
          color: 'rgba(0, 0, 0, 0.25)',
          offsetX: '0px',
          offsetY: '4px',
          blur: '4px',
          spread: '0px'
        }
      },
      {
        name: 'intent.action.background',
        type: 'color',
        value: [
          { value: '#2a50d5', features: { 'color-scheme': 'light' } },
          { value: '#2a50d5', features: { 'color-scheme': 'dark' } }
        ]
      },
      {
        name: 'intent.action.border',
        type: 'color',
        value: [
          { value: '{intent.action.background}', features: { 'color-scheme': 'light' } },
          { value: '{intent.action.background}', features: { 'color-scheme': 'dark' } }
        ]
      },
      {
        name: 'surface.elevated',
        type: 'color',
        value: [
          { value: '#ffffff', features: { 'color-scheme': 'light' } },
          { value: '#333333', features: { 'color-scheme': 'dark' } },
          { value: '#000000', features: { 'color-scheme': 'dark', density: 'compact' } }
        ]
      },
      {
        name: 'derived.text',
        type: 'color',
        value: [
          {
            value: { value: '#112055', transforms: { lightness: -30 } },
            features: { 'color-scheme': 'light' }
          },
          { value: '#80e5d6', features: { 'color-scheme': 'dark' } }
        ]
      },
      {
        name: 'palette.derived',
        type: 'color',
        value: { value: '#112055', transforms: { lightness: -30 } }
      },
      { name: 'retired.token', type: 'color', value: '#d9d9d9', deprecated: 'use color.brand' }
    ] as unknown as Token[];

    dtcgWriter({ directory: 'out' }).write(collection(...original));

    const read = await dtcgReader({ files: 'out/**/*.json' }).read();

    // theme entries that hold the same value in every context collapse to a
    // plain value, the modifiers are the only source of truth for features
    const expected = original.map((token) => {
      if (token.name === 'intent.action.background') {
        return { ...token, value: '#2a50d5' };
      }

      if (token.name === 'intent.action.border') {
        return { ...token, value: '{intent.action.background}' };
      }

      return token;
    });

    expect(byName(read as unknown as Token[])).toEqual(byName(expected));
  });

  test('is stable when written again', async () => {
    const original = [
      { name: 'color.brand', type: 'color', value: '#2a50d5' },
      {
        name: 'surface.background',
        type: 'color',
        value: [
          { value: '#ffffff', features: { 'color-scheme': 'light' } },
          { value: '#333333', features: { 'color-scheme': 'dark' } }
        ]
      }
    ] as unknown as Token[];

    dtcgWriter({ directory: 'first' }).write(collection(...original));
    const reread = await dtcgReader({ files: 'first/**/*.json' }).read();

    dtcgWriter({ directory: 'second' }).write(reread);

    const firstFiles = listFiles('first');
    const secondFiles = listFiles('second');

    expect(secondFiles).toEqual(firstFiles);

    for (const file of firstFiles) {
      const first = path.join(process.cwd(), 'first', file);
      const second = path.join(process.cwd(), 'second', file);

      expect(fs.readFileSync(second, 'utf8')).toBe(fs.readFileSync(first, 'utf8'));
    }
  });
});
