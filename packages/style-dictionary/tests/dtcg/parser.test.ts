import path from 'node:path';

import { describe, expect, test } from 'vitest';

import { dtcgParser } from '../../src/dtcg/parser.js';

const parse = (filePath: string, contents: unknown) =>
  dtcgParser.parser({ filePath, contents: JSON.stringify(contents) });

describe('dtcgParser', () => {
  const pattern = new RegExp(dtcgParser.pattern.source, 'u');

  test('claims modifier context files and resolver documents', () => {
    expect(
      pattern.test(path.join('dtcg', 'modifiers', 'density', 'compact.tokens.json'))
    ).toBeTruthy();
    expect(pattern.test('dtcg/super-theemo.resolver.json')).toBeTruthy();
    expect(pattern.test('dtcg/palette.tokens.json')).toBeFalsy();
    expect(pattern.test('dtcg/modifiers/density/notes.json')).toBeFalsy();
  });

  test('namespaces modifier files by feature and option', () => {
    const result = parse('dtcg/modifiers/color-scheme/dark.tokens.json', {
      $schema: 'https://www.designtokens.org/schemas/2025.10/format.json',
      text: { normal: { $type: 'color', $value: '{palette.letters.light}' } }
    });

    expect(result).toStrictEqual({
      theemoDtcg: {
        $modifiers: {
          'color-scheme': {
            dark: {
              text: { normal: { $type: 'color', $value: '{palette.letters.light}' } }
            }
          }
        }
      }
    });
  });

  test('keeps references untouched', () => {
    const result = parse('dtcg/modifiers/density/compact.tokens.json', {
      spacing: { density: { $type: 'number', $value: 0.8 } }
    }) as {
      theemoDtcg: {
        $modifiers: Record<string, Record<string, { spacing: { density: { $value: unknown } } }>>;
      };
    };

    expect(result.theemoDtcg.$modifiers.density.compact.spacing.density.$value).toBe(0.8);
  });

  test('captures the resolver document', () => {
    const document = {
      version: '2025.10',
      sets: {},
      resolutionOrder: []
    };
    const result = parse('dtcg/super-theemo.resolver.json', document);

    expect(result).toStrictEqual({ theemoDtcg: { $document: document } });
  });
});
