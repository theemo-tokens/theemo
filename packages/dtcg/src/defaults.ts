import type { Token } from '@theemo/tokens';

import { getConstraints, getModifier } from './constraints';

import type { DtcgReaderConfig, DtcgWriterConfig } from './config';
import type { TokenNormalized } from '@terrazzo/parser';

/**
 * Reader config with the defaults being applied, the shape the reader works
 * internally with. `resolver` has no static default, it is either configured,
 * discovered among the files, or implicitly built.
 */
export type DtcgReaderConfigWithDefaults = Required<Omit<DtcgReaderConfig, 'resolver'>> &
  Pick<DtcgReaderConfig, 'resolver'>;

/**
 * Writer config with the defaults being applied, the shape the writer works
 * internally with. `resolverFile` has no static default, it is derived from
 * the design system name when the resolver is written.
 */
export type DtcgWriterConfigWithDefaults = Required<Omit<DtcgWriterConfig, 'resolverFile'>> &
  Pick<DtcgWriterConfig, 'resolverFile'>;

/**
 * @internal
 */
export const DEFAULT_READER_CONFIG: DtcgReaderConfigWithDefaults = {
  files: 'tokens/**/*.json',
  skipLint: true,
  logLevel: 'error',
  considerContext: () => true,
  getConstraints,
  getNameFromToken: (token: TokenNormalized) => token.id,
  getPropertiesForToken: () => ({})
};

/**
 * @internal
 */
export const DEFAULT_WRITER_CONFIG: DtcgWriterConfigWithDefaults = {
  directory: 'tokens',
  writeResolver: true,
  schema: true,
  setForToken: () => 'base',
  fileForToken: (token: Token) => (token.name.includes('.') ? token.name.split('.')[0] : 'tokens'),
  pathForToken: (token: Token) => token.name.split('.'),
  getModifier,
  dataForToken: () => ({})
};
