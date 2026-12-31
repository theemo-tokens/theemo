import { TokenCollection } from '@theemo/tokens';
import type { ColorTransform, ComputedValue, ConstrainedValue, TokenType } from '@theemo/tokens';

import { debugSnapshot, debugToken, getOriginFromHook } from '../debug.js';
import { mapVariablesWithCollection, parseVariables } from '../figma-variables.js';

import type { Variable, VariableCollection } from '../-figma-variable-types.js';
import type { FigmaParserConfigWithDefaults } from '../defaults.js';
import type { Plugin } from '../plugin.js';
import type { FigmaToken, FigmaTokenDraft } from '../token.js';
import type { GetFileResult } from 'figma-api/lib/api-types.js';

export type PaintTransforms = Partial<
  Record<'hue' | 'saturation' | 'lightness' | 'opacity', number>
>;

function paintToColorTransforms(paint: PaintTransforms): ColorTransform {
  const colorTransforms: ColorTransform = {
    ...paint
  };

  if (paint.opacity) {
    // @ts-expect-error opacity is invalidly copied over
    delete colorTransforms.opacity;
    colorTransforms.alpha = paint.opacity;
  }

  return colorTransforms;
}

function matches(haystack: Record<string, unknown>, needle: Record<string, unknown>) {
  Object.keys(needle).every(
    (key) =>
      Object.hasOwn(haystack, key) &&
      (typeof haystack[key] === 'object' && typeof needle[key] === 'object'
        ? matches(haystack[key] as Record<string, unknown>, needle[key] as Record<string, unknown>)
        : haystack[key] === needle[key])
  );
}

export type Transforms = PaintTransforms; // or NumericTransforms

export interface StyleConfig {
  styleId: string;
  /** Id of the referenced style */
  referenceId: string;
}

export interface VariableConfig {
  variableId: string;
  modeId: string;
  /** Id of the referenced variable */
  referenceId: string;
  transforms: Transforms;
}

export interface Config {
  styles: StyleConfig[];
  variables: VariableConfig[];
}

const CONFIG = '.theemo/config';

function getKeyFromStyleId(id: string) {
  return id.replace('S:', '').replace(',', '');
}

function getStyleIdFromKey(key: string) {
  return `S:${key},`;
}

interface PluginData {
  variables: string;
  variableCollections: string;
  version: string;
}

type Variables = Record<string, Variable>;
type VariableCollections = Record<string, VariableCollection>;

export class TheemoPlugin implements Plugin {
  // private declare file: GetFileResult;
  declare private parserConfig: FigmaParserConfigWithDefaults;

  // config found in `.theemo/config`
  private styleConfig: StyleConfig[] = [];
  private variableConfig: VariableConfig[] = [];

  readonly name = 'Theemo';

  setup(config: FigmaParserConfigWithDefaults): void {
    this.parserConfig = config;
  }

  getPluginData(): string {
    return '791262205400516364';
  }

  parse(file: GetFileResult): TokenCollection<FigmaToken> {
    const configStyle = Object.values(file.styles).find((style) => style.name === CONFIG);

    if (configStyle) {
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      const theemoConfig = JSON.parse(configStyle.description ?? '{}') as Config;

      this.styleConfig = theemoConfig.styles;
      this.variableConfig = theemoConfig.variables;
    }

    return this.parseVariables(file);
  }

  private parseVariables(file: GetFileResult): TokenCollection<FigmaToken> {
    let tokens = new TokenCollection<FigmaToken>();
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const pluginData = file.document.pluginData[this.getPluginData()] as PluginData | undefined;

    if (pluginData) {
      const variables = (JSON.parse(pluginData.variables) ?? {}) as Variables;
      const collections = (JSON.parse(pluginData.variableCollections) ?? {}) as VariableCollections;
      const figmaVariables = mapVariablesWithCollection(
        Object.values(variables),
        Object.values(collections)
      );

      tokens = tokens.merge(parseVariables(figmaVariables, file, this.parserConfig));

      // add transforms
      for (const token of tokens) {
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        const variable = token.figma.variable!;

        debugToken({
          name: token.name,
          step: 'parse:variables',
          stepLabel: 'Parse Variables',
          label: `Created from variable "${variable.name}" in collection "${variable.collection.name}"`,
          after: debugSnapshot(token),
          details: {
            variable: { id: variable.id, name: variable.name },
            collection: { id: variable.collection.id, name: variable.collection.name },
            modes: variable.collection.modes.map((modeObject) => modeObject.name)
          },
          hooks: [
            {
              hook: 'parser.isTokenByVariable',
              origin: getOriginFromHook('isTokenByVariable', this.parserConfig.isTokenByVariable),
              returns: true
            },
            {
              hook: 'parser.getNameFromVariable',
              origin: getOriginFromHook(
                'getNameFromVariable',
                this.parserConfig.getNameFromVariable
              ),
              returns: token.name
            },
            {
              hook: 'parser.considerMode',
              origin: getOriginFromHook('considerMode', this.parserConfig.considerMode),
              returns: Object.fromEntries(
                variable.collection.modes.map((modeObject) => [
                  modeObject.name,
                  this.parserConfig.considerMode(modeObject.name)
                ])
              )
            },
            // the constraints each considered mode maps to, they shape the
            // constrained $value of this token
            // getConstraints has no default: if it runs, it is the user's
            ...(this.parserConfig.getConstraints
              ? [
                  {
                    hook: 'parser.getConstraints',
                    origin: 'user' as const,
                    returns: Object.fromEntries(
                      variable.collection.modes
                        .filter((modeObject) => this.parserConfig.considerMode(modeObject.name))
                        .map((modeObject) => [
                          modeObject.name,
                          this.parserConfig.getConstraints?.(modeObject.name, variable) ?? {}
                        ])
                    )
                  }
                ]
              : [])
          ]
        });

        const varConfig = this.variableConfig.find((varConf) => varConf.variableId === variable.id);

        // found a theemo variable config for this token
        if (varConfig) {
          const before = debugSnapshot(token);
          const mode = variable.collection.modes.find(
            (modeObject) => modeObject.modeId === varConfig.modeId
          );

          // found the mode in question
          if (mode) {
            let foundIndex: number | boolean = false;
            let value: Partial<ComputedValue<TokenType>> | undefined;

            // value is a computed value
            if (typeof token.$value === 'object') {
              value = token.$value as ComputedValue<TokenType>;
            }

            // value is constrained, find by matching constraints
            else if (Array.isArray(token.$value)) {
              const constraints = this.parserConfig.getConstraints?.(mode.name, variable);

              if (!constraints || Object.keys(constraints).length === 0) {
                console.log('No Constraints found for', variable.name, 'with mode:', mode.name);
              } else {
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                value = (token.$value as ConstrainedValue<TokenType>[]).find(
                  (val) => typeof val === 'object' && matches(val, constraints)
                )!;

                foundIndex = token.$value.indexOf(value);
              }
            }

            // anyway
            else {
              value = {
                value: token.$value
              };
            }

            // found the matching value
            if (value) {
              // attach transforms
              // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
              if (varConfig.transforms) {
                (value as ComputedValue<TokenType>).transforms = paintToColorTransforms(
                  varConfig.transforms
                );
              }

              // set value to a reference
              if (varConfig.referenceId) {
                const ref = figmaVariables.find((refVar) => refVar.id === varConfig.referenceId);

                // ref found and matched token
                if (ref && this.parserConfig.isTokenByVariable(ref)) {
                  (value as ComputedValue<TokenType>).value =
                    `{${this.parserConfig.getNameFromVariable(ref)}}`;
                }
              }

              if (Array.isArray(token.$value) && foundIndex !== false) {
                // the narrowed array is the same object, the element write lands
                // on the token
                (token.$value as ConstrainedValue<TokenType>[])[foundIndex] =
                  value as ConstrainedValue<TokenType>;
              } else {
                (token as FigmaTokenDraft).$value = value as ComputedValue<TokenType>;
              }
            }

            debugToken({
              name: token.name,
              step: 'theemo:transforms',
              stepLabel: 'Theemo: Extend',
              label: `Theemo applies mode "${mode.name}"`,
              before,
              after: debugSnapshot(token),
              details: {
                source: `.theemo/config style, variable ${varConfig.variableId}`,
                mode: mode.name,
                referenceId: varConfig.referenceId,
                transforms: varConfig.transforms
              }
            });
          }
        }
      }
    }

    return tokens;
  }

  resolve(token: FigmaToken, tokens: TokenCollection<FigmaToken>): FigmaToken {
    if (!token.figma.style) {
      return token;
    }

    // find style in `.theemo/config`
    const styleId = getStyleIdFromKey(token.figma.style.key);
    const refConfig = this.styleConfig.find((style) => style.styleId === styleId);

    if (refConfig) {
      // find referenced style
      const refKey = getKeyFromStyleId(refConfig.referenceId);
      const refStyle = Object.values(token.figma.file.styles).find((style) => style.key === refKey);

      if (refStyle) {
        // find token for referenced style
        const referenceToken = tokens.find((t) => t.figma.style?.name === refStyle.name);

        if (referenceToken) {
          const before = debugSnapshot(token);

          token.$value = `{${referenceToken.name}}`;

          debugToken({
            name: token.name,
            step: 'theemo:resolve',
            stepLabel: 'Theemo: Add Reference for Style',
            label: `Theemo referenced this token to style "${refStyle.name}"`,
            before,
            after: debugSnapshot(token),
            details: {
              source: `.theemo/config style, alias of ${refConfig.referenceId}`,
              reference: referenceToken.name
            }
          });
        }
      }
    }

    return token;
  }
}

/**
 * Theemo plugin for the Figma reader.
 *
 * Helps to sync variables (when not on the enterprise plan)
 */
export function theemoPlugin(): Plugin {
  return new TheemoPlugin();
}
