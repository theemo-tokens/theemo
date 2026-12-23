/**
 * Represents a reference
 *
 * Value is surrounded by curly braces: `{another.token}`
 */
export type ReferenceValue<
  Pre extends string = '{',
  Post extends string = '}'
> = `${Pre}${string}${Post}`;

export type LinkValue = string;

/**
 * An untyped, unknown value
 */
export type UnknownValue = unknown;

/**
 * Value containing text
 */
export type StringValue = string;

//
//
// Primitive Values
//
//

export type BooleanValue = boolean;

export type ColorSpace =
  | 'a98-rgb'
  | 'display-p3'
  | 'hsl'
  | 'hwb'
  | 'lab'
  | 'lab-d65'
  | 'lch'
  | 'okhsv'
  | 'oklab'
  | 'oklch'
  | 'prophoto-rgb'
  | 'rec2020'
  | 'srgb-linear'
  | 'srgb'
  | 'xyz'
  | 'xyz-d50'
  | 'xyz-d65';

/**
 * Represents a color
 *
 * @see [DTCG Spec](https://www.designtokens.org/tr/2025.10/format/#color)
 */
export type ColorValue =
  | string
  | {
      colorSpace: ColorSpace;
      components: unknown[];
      alpha?: string | number;
      hex?: string;
    };

/**
 * Represents a dimension
 *
 * @see [DTCG Spec](https://www.designtokens.org/tr/2025.10/format/#dimension)
 */
export type DimensionValue = {
  value: number;
  unit: 'px' | 'rem';
};

/**
 * Represents a font family
 *
 * @see [DTCG Spec](https://www.designtokens.org/tr/2025.10/format/#font-family)
 */
export type FontFamilyValue = string | string[];

/**
 * Represents a font weight.
 *
 * The value must either be a number value in the range `[1, 1000]`
 *
 * @see [Open Type Spec](https://learn.microsoft.com/en-us/typography/opentype/spec/dvaraxistag_wght)
 */
type FontWeightNumericValue = number;

/**
 * Represents font weights
 */
export type FontWeightAlias =
  // 100
  | 'thin'
  | 'hairline'
  // 200
  | 'extra-light'
  | 'ultra-light'
  // 300
  | 'light'
  // 400
  | 'normal'
  | 'regular'
  | 'book'
  // 500
  | 'medium'
  // 600
  | 'semi-bold'
  | 'demi-bold'
  // 700
  | 'bold'
  // 800
  | 'extra-bold'
  | 'ultra-bold'
  // 900
  | 'black'
  | 'heavy'
  // 950
  | 'extra-black'
  | 'ultra-black';

/**
 * @see [DTCG Spec](https://www.designtokens.org/tr/2025.10/format/#font-weight)
 */
export type FontWeightValue = FontWeightAlias | FontWeightNumericValue;

/**
 * Represents a duration
 *
 * @see [DTCG Spec](https://www.designtokens.org/tr/2025.10/format/#duration)
 */
export type DurationValue = {
  value: number;
  unit: 'ms' | 's';
};

/**
 * Represents a cubic bezier
 *
 * @see [DTCG Spec](https://www.designtokens.org/tr/2025.10/format/#cubic-bezier)
 */
export type CubicBezierValue = [number, number, number, number];

/**
 * Represents a number
 *
 * @see [DTCG Spec](https://www.designtokens.org/tr/2025.10/format/#number)
 */
export type NumberValue = number;

//
//
// Composite Values
//
//

/**
 * Stroke style as single string
 *
 * @see [DTCG Spec](https://www.designtokens.org/tr/2025.10/format/#string-value)
 * @see [CSS Spec](https://drafts.csswg.org/css-backgrounds/#typedef-line-style)
 */
type StrokeStyleSingle =
  | 'solid'
  | 'dashed'
  | 'dotted'
  | 'double'
  | 'groove'
  | 'ridge'
  | 'outset'
  | 'inset';

/**
 * Stroke style consistents of multiple parameters
 */
type StrokeStyleComplex = {
  dashArray: DimensionValue[] | ReferenceValue;

  /**
   * Form for the end of the lines
   *
   * @see [SVG Spec](https://www.w3.org/TR/SVG11/painting.html#StrokeLinecapProperty)
   */
  lineCap: 'round' | 'butt' | 'square';
};

/**
 * Represents a stroke style
 *
 * @see [DTCG Spec](https://www.designtokens.org/tr/2025.10/format/#stroke-style)
 */
export type StrokeStyleValue = StrokeStyleSingle | StrokeStyleComplex;

/**
 * Represents a stroke
 *
 * @see [DTCG Spec](https://www.designtokens.org/tr/2025.10/format/#border)
 */
export type BorderValue = {
  /** The color of the stroke */
  color: ColorValue | ReferenceValue;

  /** The width of the line */
  width: DimensionValue | ReferenceValue;

  /** The style of the stroke */
  style: StrokeStyleValue | ReferenceValue;
};

/**
 * Represents a transition
 *
 * @see [DTCG Spec](https://www.designtokens.org/tr/2025.10/format/#transition)
 */
export type TransitionValue = {
  /** Duration of the transition */
  duration: DurationValue | ReferenceValue;

  /** Delay when the transition */
  delay: DurationValue | ReferenceValue;

  /** The form of the transition */
  timingFunction: CubicBezierValue | ReferenceValue;
};

/**
 * Represents one shadow
 */
export type ShadowValueSingular = {
  color: ColorValue | ReferenceValue;
  offsetX: DimensionValue | ReferenceValue;
  offsetY: DimensionValue | ReferenceValue;
  blur: DimensionValue | ReferenceValue;
  spread: DimensionValue | ReferenceValue;
};

/**
 * Represents a shadow
 *
 * @see [DTCG Spec](https://www.designtokens.org/tr/2025.10/format/#shadow)
 */
export type ShadowValue = ShadowValueSingular | ShadowValueSingular[];

/**
 * Represents a gradient position
 *
 * The number must be within [0, 1]
 *
 *
 */
type GradientPosition = NumberValue | ReferenceValue;

/**
 * Represents a gradient
 *
 * @see [DTCG Spec](https://www.designtokens.org/tr/2025.10/format/#gradient)
 */
export type GradientValue = {
  /** The color for the gradient */
  color: ColorValue | ReferenceValue;
  /** The stop for the color */
  position: GradientPosition;
}[];

// typography

/**
 * Represents a text transform
 */
export type TextTransformValue =
  | 'none'
  | 'capitalize'
  | 'uppercase'
  | 'lowercase'
  | 'full-width'
  | 'full-size-kana';

/**
 * Typography
 *
 * @see [DTCG Spec](https://www.designtokens.org/tr/2025.10/format/#typography)
 */
export type TypographyValue = {
  /** Family for the font */
  fontFamily: FontFamilyValue | ReferenceValue;

  /** Size for the font */
  fontSize: DimensionValue | ReferenceValue;

  /** Weight for the font */
  fontWeight: FontWeightValue | ReferenceValue;

  /** Spacing between the letters */
  letterSpacing: DimensionValue | ReferenceValue;

  /** height of the line */
  lineHeight: NumberValue | ReferenceValue;

  /** Transformations for the text */
  textTransform: TextTransformValue;
};
