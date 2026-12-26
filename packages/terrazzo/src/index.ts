export { theemoInterpreter } from './interpreter';
export { transformTheemoValue } from './value';

export {
  findContextValue,
  isContextualByPermutation,
  isContextualToken,
  isContextualValue,
  isCSSProperty,
  isNoContextualToken,
  isNoCSSProperty,
  matchesContexts
} from './context';

export type { Contexts, ContextualEntry, Permutation, TerrazzoTransformOptions } from './context';
