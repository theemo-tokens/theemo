import type { ConstrainedValue } from './constraints';
import type { THEEMO_EXTENSION, TheemoExtension } from './theemo-extension';
import type {
  BooleanValue,
  BorderValue,
  ColorValue,
  CubicBezierValue,
  DimensionValue,
  DurationValue,
  FontFamilyValue,
  FontWeightValue,
  GradientValue,
  LinkValue,
  NumberValue,
  ReferenceValue,
  ShadowValue,
  StringValue,
  StrokeStyleValue,
  TransitionValue,
  TypographyValue
} from './values';

export type TokenValueRegistry = {
  boolean: BooleanValue;
  border: BorderValue;
  color: ColorValue;
  cubicBezier: CubicBezierValue;
  dimension: DimensionValue;
  duration: DurationValue;
  fontFamily: FontFamilyValue;
  fontWeight: FontWeightValue;
  gradient: GradientValue;
  link: LinkValue;
  number: NumberValue;
  shadow: ShadowValue;
  string: StringValue;
  strokeStyle: StrokeStyleValue;
  transition: TransitionValue;
  typography: TypographyValue;
};

export type TokenType = keyof TokenValueRegistry;
export type ValueFor<Type extends TokenType> = TokenValueRegistry[Type];

export type TokenValue<T extends TokenType> = ValueFor<T> | ConstrainedValue<T> | ReferenceValue;

/**
 * Token, with all properties shared amongst various token types used
 * throughout theemo.
 *
 * @remarks
 *
 * Definitions for token:
 *
 * > "The single source of truth to name and store a design decision, distributed so teams can use it across design tools and coding languages." (Design Tokens Community Group)
 *
 * > "Design Tokens are a methodology. IMHO, saying "design tokens are just variables" is like saying "responsive design is just media queries". It's a technology-agnostic architecture and process for scaling design across multiple platforms and devices, including native, and more." (Jina Anne)
 *
 * > "Design Tokens, Decisions Propagated Through a System" (Nathan Curtis)
 */
interface BaseToken<Type extends TokenType> {
  /**
   * The tokens name
   *
   * @see [Design Tokens Format Module](https://tr.designtokens.org/format/#name-and-value)
   * @see [DTCG Glossary (Design Token Name)](https://www.designtokens.org/glossary/#design-token-name)
   */
  name: string;

  /**
   * The description for the token
   *
   * @see [Design Tokens Format Module](https://tr.designtokens.org/format/#description)
   */
  $description?: string;

  /**
   * The type helps token translation tools to generate the respective value in
   * the appropriate format.
   *
   * @remarks
   *
   * Resources:
   *
   * @see [Design Tokens Format Module](https://tr.designtokens.org/format/#types)
   * @see [DTCG Glossary (Design Token Type)](https://www.designtokens.org/glossary/#design-token-type)
   */
  $type?: Type;

  /**
   * The tokens computed value
   *
   * @remarks
   *
   * References:
   *
   * @see [DTCG Glossary (Design Token Value)](https://www.designtokens.org/glossary/#design-token-value)
   */
  $value?: TokenValue<Type>;

  $extensions?: { [THEEMO_EXTENSION]?: TheemoExtension } & Record<string, unknown>;

  /**
   * The $deprecated property MAY be used to mark a token as deprecated, and optionally explain the reason. Reasons to deprecate tokens include but are not limited to the following:
   *
   * - A future update to the design system will remove this token
   * - Removing the token now may break existing support
   * - This token is discouraged from future use
   *
   * @see [DTCG Format Module](https://www.designtokens.org/tr/2025.10/format/#deprecated)
   */
  $deprecated?: boolean | string;
}

type BooleanToken = BaseToken<'boolean'>;
type BorderToken = BaseToken<'border'>;
type ColorToken = BaseToken<'color'>;
type CubicBezierToken = BaseToken<'cubicBezier'>;
type DimensionToken = BaseToken<'dimension'>;
type DurationToken = BaseToken<'duration'>;
type FontFamilyToken = BaseToken<'fontFamily'>;
type FontWeightToken = BaseToken<'fontWeight'>;
type GradientToken = BaseToken<'gradient'>;
type LinkToken = BaseToken<'link'>;
type NumberToken = BaseToken<'number'>;
type ShadowToken = BaseToken<'shadow'>;
type StringToken = BaseToken<'string'>;
type StrokeStyleToken = BaseToken<'strokeStyle'>;
type TransitionToken = BaseToken<'transition'>;
type TypographyToken = BaseToken<'typography'>;

export type Token =
  | BooleanToken
  | BorderToken
  | ColorToken
  | CubicBezierToken
  | DimensionToken
  | DurationToken
  | FontFamilyToken
  | FontWeightToken
  | GradientToken
  | LinkToken
  | NumberToken
  | ShadowToken
  | StringToken
  | StrokeStyleToken
  | TransitionToken
  | TypographyToken;
