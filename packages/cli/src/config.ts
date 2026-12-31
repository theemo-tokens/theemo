import { watch } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import dotenv from 'dotenv';

import type { BuildConfig } from '@theemo/build';
import type { SyncConfig } from '@theemo/sync';

/**
 * The main config to control all commands for theemo:
 *
 * - `sync`
 * - `build`
 */
export interface TheemoConfig {
  /**
   * Config for the sync command
   *
   * @see [Sync Documentation](https://theemo.io/sync)
   */
  sync?: SyncConfig;

  /**
   * Config for the build command
   *
   * @see [Theming Documentation](https://theemo.io/theming)
   */
  build?: BuildConfig;
}

/**
 * Theemo config with auto-completion support for your IDE
 *
 * @param config your config =)
 * @returns the config for `@theemo/cli`
 */
export function defineConfig(config: TheemoConfig): TheemoConfig {
  return config;
}

/** The config and the file it was found in. */
export interface LoadedConfig {
  config: TheemoConfig;
  filepath: string;
}

function unwrapExport(loaded: unknown): TheemoConfig {
  if (typeof loaded === 'object' && loaded !== null && 'default' in loaded) {
    return (loaded as { default: TheemoConfig }).default;
  }

  return loaded as TheemoConfig;
}

// keeps cache busting unique even for reloads within the same millisecond
let reloadCount = 0;

/**
 * Re-evaluate the config file from disk.
 *
 * A plain `import()` answers with the cached module, so ESM configs get a
 * unique query that makes Node load them as a fresh source, `.cjs` configs
 * instead bypass the require cache. `.env` is read again, variables that were
 * not set before become available.
 *
 * @param filepath the config file of the initial load
 * @returns the newly evaluated config
 */
export async function reloadConfig(filepath: string): Promise<TheemoConfig> {
  dotenv.config();

  if (filepath.endsWith('.cjs')) {
    const require = createRequire(pathToFileURL(filepath));
    const resolved = require.resolve(filepath);

    // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
    delete require.cache[resolved];

    return unwrapExport(require(filepath));
  }

  const url = new URL(pathToFileURL(filepath).href);

  url.searchParams.set('theemo-reload', String(++reloadCount));

  return unwrapExport(await import(url.href));
}

// keep watchers referenced for the lifetime of the process
const watchers = new Set<ReturnType<typeof watch>>();

/**
 * Reload and forward the config file whenever it is written, the live part
 * of a debug session.
 *
 * - the containing directory is watched, so editors replacing the file on
 *   save keep working
 * - rapid saves are debounced
 * - a change arriving while a reload/re-run is underway is queued as exactly
 *   one follow-up, the newest config always wins
 * - a config that fails to load is reported through `onError`, the caller
 *   keeps using the last good one
 *
 * @param filepath the config file to watch
 * @param configLoaded receives the reloaded config, awaited before the next change runs
 * @param configErrored receives reload failures
 */
export function watchConfig(
  filepath: string,
  configLoaded: (config: TheemoConfig) => Promise<void>,
  configErrored: (error: unknown) => void
): void {
  const directory = path.dirname(filepath);
  const file = path.basename(filepath);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  let again = false;

  const drain = async (): Promise<void> => {
    if (running) {
      again = true;

      return;
    }

    running = true;

    try {
      let config: TheemoConfig;

      try {
        config = await reloadConfig(filepath);
      } catch (error) {
        configErrored(error);

        return;
      }

      await configLoaded(config);
    } finally {
      running = false;

      if (again) {
        again = false;
        await drain();
      }
    }
  };

  watchers.add(
    watch(directory, (_event, changed) => {
      if (changed !== file) {
        return;
      }

      if (timer) {
        clearTimeout(timer);
      }

      timer = setTimeout(() => {
        void drain();
      }, 200);
    })
  );
}
