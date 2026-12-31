import type { ReaderTool, WriterTool } from '@theemo/sync';

import DtcgReader from './reader';
import DtcgWriter from './writer';

import type { DtcgReaderConfig, DtcgWriterConfig } from './config';

/**
 * DTCG as a `ReaderTool`, reading [DTCG format
 * files](https://www.designtokens.org/tr/2025.10/format/) (and optionally a
 * [resolver](https://www.designtokens.org/tr/2025.10/resolver/)) into a
 * theemo token collection.
 *
 * @param config the reader config
 * @returns DTCG Reader
 */
export function dtcgReader(config: DtcgReaderConfig = {}): ReaderTool {
  return {
    name: 'DTCG',
    async read() {
      const reader = new DtcgReader(config);

      return reader.read();
    }
  };
}

/**
 * DTCG as a `WriterTool`, writing a theemo token collection as DTCG format
 * files, with a resolver describing sets and modifiers.
 *
 * @param config the writer config
 * @returns DTCG Writer
 */
export function dtcgWriter(config: DtcgWriterConfig = {}): WriterTool {
  return {
    name: 'DTCG',
    write(tokens) {
      const writer = new DtcgWriter(config);

      writer.write(tokens);
    }
  };
}
