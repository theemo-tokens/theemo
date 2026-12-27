import type { WriterTool } from '@theemo/sync';

import StyleDictionaryWriter from './writer';

import type { StyleDictionaryWriterConfig } from './config';

/**
 * Writes tokens to style dictionary
 *
 * @deprecated
 * @param config the writer config
 * @returns Style Dictionary Writer
 */
export function styleDictionaryWriter(config: StyleDictionaryWriterConfig): WriterTool {
  // oxlint-disable-next-line typescript/no-deprecated
  return new StyleDictionaryWriter(config);
}
