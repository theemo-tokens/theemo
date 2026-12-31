import type { TokenCollection } from '@theemo/tokens';

import { ensureDebugSession } from './debug/devtools';
import { Lexer } from './lexer/index.js';
import { Reader } from './reader/index.js';
import { Writer } from './writer/index.js';

import type { SyncConfig } from './config.js';
import type { SyncTracker } from './debug/tracker';

async function read(config: SyncConfig) {
  const reader = new Reader(config.reader);

  return reader.read();
}

function analyze(config: SyncConfig, tokens: TokenCollection) {
  const lexer = new Lexer(config.lexer ?? {});

  return lexer.analyze(tokens);
}

function write(config: SyncConfig, tokens: TokenCollection) {
  const writer = new Writer(config.writer);

  writer.write(tokens);
}

async function runSync(config: SyncConfig, tracker?: SyncTracker): Promise<void> {
  if (tracker) {
    tracker.startRun(config);
  }

  try {
    const raw = await read(config);
    const tokens = analyze(config, raw);

    write(config, tokens);

    tracker?.endRun();
  } catch (error) {
    tracker?.endRun(error);

    throw error;
  }
}

export async function sync(config: SyncConfig): Promise<void> {
  if (!config.debug) {
    return runSync(config);
  }

  // The debug UI can trigger further runs, which land as new runs in the
  // same session. The server keeps the process alive until it is closed.
  const execute = (): Promise<void> =>
    ensureDebugSession(execute).then((tracker) => runSync(config, tracker));

  await execute();
}
