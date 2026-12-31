import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { SyncDebugSource, SyncRun } from './types';
import type { DevframeDefinition } from 'devframe';

/** The devframe id, also the RPC and shared-state namespace. */
export const SYNC_DEBUG_ID = 'theemo-sync-debug';

/** Options to create the sync debug devframe. */
export interface SyncDebugDevframeOptions {
  /** The tracker holding the recorded runs */
  source: SyncDebugSource;
  /** Executes a fresh sync run when the debug UI requests one */
  run(): Promise<void>;
}

/** Shape of the shared state synced to every connected UI. */
export interface SyncDebugState {
  runs: SyncRun[];
  busy: boolean;
  /** Set when the config file failed to reload, cleared on the next success. */
  configError?: string;
}

/**
 * The built debug UI SPA, resolved against the module so it works from the
 * bundled `dist/index.js` and from source alike.
 */
function debugUiAssets(): string {
  for (const candidate of ['../dist/debug-ui', '../../dist/debug-ui']) {
    const dir = fileURLToPath(new URL(candidate, import.meta.url));

    if (existsSync(dir)) {
      return dir;
    }
  }

  return fileURLToPath(new URL('../dist/debug-ui', import.meta.url));
}

/**
 * Whether the built debug UI SPA can be served (its index.html exists). The
 * node watcher of `pnpm dev` cleans `dist/` when it starts, which removes
 * `dist/debug-ui` and would leave the devframe server serving 404s.
 *
 * @internal
 */
export function debugUiAssetsReady(): boolean {
  return existsSync(join(debugUiAssets(), 'index.html'));
}

/**
 * Copy the tracker state into a detached, JSON-safe tree, so later mutations
 * of the live tracker cannot leak into shared state references.
 */
function snapshot(source: SyncDebugSource): SyncDebugState {
  return structuredClone({
    runs: source.getRuns(),
    busy: source.isBusy(),
    configError: source.getConfigError()
  });
}

/**
 * The sync debug devframe definition, served standalone by
 * `startSyncDebug()`.
 *
 * @param options tracker source and run trigger
 * @returns the devframe definition
 */
export async function createSyncDebugDevframe(
  options: SyncDebugDevframeOptions
): Promise<DevframeDefinition> {
  const require = createRequire(import.meta.url);
  const pkg = require('../package.json') as {
    version: string;
    name: string;
    homepage?: string;
  };

  // lazy on purpose: devframe must not load when sync runs without debug
  const { defineDevframe } = await import('devframe');

  return defineDevframe({
    id: SYNC_DEBUG_ID,
    name: 'Theemo Sync Debug',
    version: pkg.version,
    packageName: pkg.name,
    importMetaUrl: import.meta.url,
    homepage: 'https://theemo.io',
    description: 'Inspect how tokens flow and change during a theemo sync run.',
    icon: 'ph:tree-structure-duotone',
    // devframe's own API key, our SPA lives in dist/debug-ui
    clientAssets: debugUiAssets(),
    cli: {
      command: 'theemo-sync-debug',
      port: 9876,
      open: true,
      // a local-only debug tool for a single developer, no trust handshake
      auth: false
    },
    async setup(ctx) {
      const my = ctx.scope(SYNC_DEBUG_ID);
      const state = await my.rpc.sharedState<SyncDebugState>('state', {
        initialValue: snapshot(options.source)
      });

      let timer: ReturnType<typeof setTimeout> | undefined;

      const flush = (): void => {
        timer = undefined;
        const next = snapshot(options.source);

        state.mutate((draft) => {
          draft.runs = next.runs;
          draft.busy = next.busy;
          draft.configError = next.configError;
        });
      };

      // Annotations arrive in large numbers during a run, coalesce pushes.
      options.source.subscribe(() => {
        timer ??= setTimeout(flush, 60);
      });

      my.rpc.register({
        name: 'run-sync',
        type: 'action',
        jsonSerializable: true,
        handler: async () => {
          await options.run();

          return { ok: true };
        }
      });
    }
  });
}
