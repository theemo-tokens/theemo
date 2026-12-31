import path from 'node:path';
import { argv } from 'node:process';
import { fileURLToPath } from 'node:url';

import { Command } from 'commander';
import { cosmiconfig } from 'cosmiconfig';
import dotenv from 'dotenv';
import { readPackageUp } from 'read-pkg-up';

import { debugBusy, debugConfigError } from '@theemo/sync';

import { watchConfig } from './config.js';
import Theemo from './theemo.js';

import type { LoadedConfig, TheemoConfig } from './config.js';

dotenv.config();

async function loadPackage() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const foundPkg = await readPackageUp({ cwd: __dirname });

  if (foundPkg) {
    return foundPkg.packageJson;
  }

  return;
}

async function loadConfig(program: Command): Promise<LoadedConfig> {
  const explorer = cosmiconfig('theemo', {
    searchPlaces: [
      '.config/theemo.js',
      '.config/theemo.cjs',
      '.config/theemo.mjs',
      'theemo.config.js',
      'theemo.config.cjs',
      'theemo.config.mjs'
    ]
  });
  const result = await explorer.search();

  if (result === null) {
    return program.error(
      'Cannot find config for theemo. Please provide a config for theemo to function properly'
    );
  }

  return { config: result.config as TheemoConfig, filepath: result.filepath };
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

// a UI triggered run has priority, a config re-run waits for it to finish
async function waitUntilIdle(): Promise<void> {
  if (!debugBusy()) {
    return;
  }

  await sleep(250);

  return waitUntilIdle();
}

async function loadTheemo(program: Command): Promise<Theemo> {
  const found = await loadConfig(program);

  return new Theemo(found.config);
}

export async function cli(): Promise<void> {
  // setup program
  const program = new Command();
  const pkg = await loadPackage();

  if (pkg) {
    program.version(pkg.version).name(pkg.name);
  }

  program.usage('command');

  program
    .command('sync')
    .description('sync from your source into your token manager tool')
    .option('--debug', 'serve the sync debug UI and keep it running')
    .action(async (options: { debug?: boolean }) => {
      const found = await loadConfig(program);
      const theemo = new Theemo(found.config);
      const debug = options.debug === true || found.config.sync?.debug === true;

      await theemo.sync(options.debug ? { debug: true } : undefined);

      if (!debug) {
        return;
      }

      // live session: the debug server keeps the process alive, so editing
      // the config reloads it and records a fresh run in the same session
      watchConfig(
        found.filepath,
        async (config) => {
          await waitUntilIdle();
          debugConfigError();
          console.log('[theemo] config changed, running sync with the reloaded config');

          await new Theemo(config).sync({ debug: true });
        },
        (error) => {
          console.error('[theemo] failed to reload the config, the last known config stays in use');
          debugConfigError(error instanceof Error ? error.message : String(error));
        }
      );
    });

  program
    .command('build')
    .description('builds an adaptive CSS theme file')
    .action(async () => {
      const theemo = await loadTheemo(program);

      theemo.build();
    });

  program.parse(argv);
}

// eslint-disable-next-line unicorn/prefer-top-level-await
void cli();
