import { beforeEach, describe, expect, test, vi } from 'vitest';

const tokenAnnotations: unknown[] = [];

vi.mock('@theemo/sync', async (importActual) => ({
  ...(await importActual<object>()),
  // mirrors createTokenDebug: bound namespace, tool and phase per annotation
  createTokenDebug:
    (namespace: string, config: { tool: string; phase: string }) => (input: { step?: string }) =>
      tokenAnnotations.push({
        ...input,
        owner: config.tool,
        phase: config.phase,
        step: input.step === undefined ? namespace : `${namespace}:${input.step}`
      })
}));

const { default: FigmaReader } = await import('../src/reader.js');

import type { DebugTokenOptions } from '@theemo/sync';

import type { GetFileResult } from 'figma-api/lib/api-types.js';

const file = {
  name: 'Test file',
  styles: {
    'S:abc,': {
      name: 'color/primary',
      styleType: 'FILL',
      key: 'abc',
      description: 'The primary brand color'
    }
  },
  document: {
    id: '0:0',
    type: 'FRAME',
    name: 'Root',
    children: [
      {
        id: '1:1',
        type: 'RECTANGLE',
        name: 'swatch',
        styles: { fill: 'S:abc,' },
        fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 }, visible: true }],
        children: []
      },
      {
        id: '2:2',
        type: 'TEXT',
        name: '$ greeting',
        characters: 'hello',
        style: { fontFamilyInter: 1 },
        children: []
      }
    ]
  }
} as unknown as GetFileResult;

function steps(): string[] {
  return (tokenAnnotations as DebugTokenOptions[]).map((annotation) => annotation.step);
}

describe('Figma debug annotations', () => {
  beforeEach(() => {
    tokenAnnotations.length = 0;
  });

  test('style and text tokens are annotated with their origin', async () => {
    const reader = new FigmaReader({
      secret: 'unused',
      files: ['file-id'],
      plugins: [],
      parser: {
        isTokenByText: (node) => node.name.startsWith('$'),
        getPropertiesForToken: (token) => ({ topic: token.name.split('.')[0] })
      }
    });

    // eslint-disable-next-line dot-notation
    reader['load'] = vi.fn().mockResolvedValue(file);

    const tokens = await reader.read();

    expect(tokens.size).toBe(2);

    // origin of each parsed token, with the step label and hooks attached
    // (steps are created lazily by the first token they handle)
    expect(steps()).toEqual(
      expect.arrayContaining([
        'figma:reader:parse:styles',
        'figma:reader:parse:text',
        'figma:reader:classify:type',
        'figma:reader:classify:properties'
      ])
    );

    const styles = (tokenAnnotations as (DebugTokenOptions & { stepLabel?: string })[]).find(
      (a) => a.step === 'figma:reader:parse:styles'
    );

    expect(styles?.stepLabel).toBe('parseStyle()');
    expect(styles?.hooks?.map((h) => h.hook)).toEqual(
      expect.arrayContaining(['parser.isTokenByStyle', 'parser.getNameFromStyle'])
    );

    const styleToken = (tokenAnnotations as DebugTokenOptions[]).find(
      (annotation) => annotation.step === 'figma:reader:parse:styles'
    );

    expect(styleToken?.name).toBe('color.primary');
    expect(styleToken?.details).toMatchObject({
      style: { name: 'color/primary', type: 'FILL' }
    });
    expect(styleToken?.after).toMatchObject({ $value: '#ff0000' });

    // properties are annotated only where they are actually added
    expect(steps().filter((step) => step === 'figma:reader:classify:properties')).toHaveLength(2);

    const withProperties = (tokenAnnotations as DebugTokenOptions[]).find(
      (annotation) => annotation.step === 'figma:reader:classify:properties'
    );

    expect(withProperties?.after).toMatchObject({ topic: 'color' });
    expect(withProperties?.hooks?.[0]).toMatchObject({
      hook: 'parser.getPropertiesForToken',
      origin: 'user',
      returns: { topic: 'color' }
    });
  });

  test('steps without token handling never appear', async () => {
    const reader = new FigmaReader({
      secret: 'unused',
      files: ['file-id'],
      plugins: [],
      parser: {
        // no getPropertiesForToken, the properties step adds nothing
        isTokenByText: (node) => node.name.startsWith('$')
      }
    });

    // eslint-disable-next-line dot-notation
    reader['load'] = vi.fn().mockResolvedValue(file);

    await reader.read();

    expect(steps()).not.toContain('figma:reader:classify:properties');
    expect(steps()).toContain('figma:reader:parse:styles');
  });

  test('the theemo plugin annotates variable parsing and transforms', async () => {
    const { theemoPlugin } = await import('../src/plugins/theemo.js');

    const variableFile = {
      name: 'Variable file',
      styles: {},
      document: {
        id: '0:0',
        type: 'DOCUMENT',
        name: 'Doc',
        children: [],
        pluginData: {
          '791262205400516364': {
            version: '1',
            variables: JSON.stringify({
              'VariableID:1:1': {
                id: 'VariableID:1:1',
                name: 'color/primary',
                resolvedType: 'COLOR',
                hiddenFromPublishing: false,
                variableCollectionId: 'VariableCollectionId:1',
                valuesByMode: {
                  '1:0': { r: 1, g: 0, b: 0, a: 1 },
                  '1:1': { r: 0, g: 0, b: 1, a: 1 }
                }
              }
            }),
            variableCollections: JSON.stringify({
              'VariableCollectionId:1': {
                id: 'VariableCollectionId:1',
                name: 'Colors',
                defaultModeId: '1:0',
                modes: [
                  { modeId: '1:0', name: 'light' },
                  { modeId: '1:1', name: 'dark' }
                ],
                variableIds: ['VariableID:1:1']
              }
            })
          }
        }
      }
    } as unknown as GetFileResult;

    const reader = new FigmaReader({
      secret: 'unused',
      files: ['file-id'],
      plugins: [theemoPlugin()],
      parser: {
        considerMode: (mode) => ['light', 'dark'].includes(mode),
        getConstraints: (mode) => ({ features: { 'color-scheme': mode } })
      }
    });

    // eslint-disable-next-line dot-notation
    reader['load'] = vi.fn().mockResolvedValue(variableFile);

    const tokens = await reader.read();

    expect(steps()).toContain('figma:reader:parse:variables');

    const created = (tokenAnnotations as DebugTokenOptions[]).find(
      (annotation) => annotation.step === 'figma:reader:parse:variables'
    );

    expect(created?.name).toBe('color.primary');
    expect(created?.details).toMatchObject({
      collection: { name: 'Colors' },
      modes: ['light', 'dark']
    });
    expect(tokens.size).toBe(1);
  });
});
