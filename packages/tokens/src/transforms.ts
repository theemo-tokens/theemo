import type { TokenType } from './token';

/**
 * Color transformations
 */
export type ColorTransform = Partial<Record<'hue' | 'saturation' | 'lightness' | 'alpha', number>>;

type TransformRegistry = {
  color: ColorTransform;
};

export type TransformableType = keyof TransformRegistry;

export type TransformFor<T extends TokenType> = T extends TransformableType
  ? TransformRegistry[T]
  : never;
