import { setActiveTracker } from './context';
import { startSyncDebug } from './server';
import { SyncTracker } from './tracker';

import type { SyncDebugHandle } from './server';

let handle: SyncDebugHandle | undefined;
let starting: Promise<SyncDebugHandle> | undefined;
let tracker: SyncTracker | undefined;
let currentRun: () => Promise<void> = async () => {
  // replaced by ensureDebugSession before any run happens
};

/**
 * Make sure a debug session (tracker + devtools server) exists and return its
 * tracker. The server starts once and survives repeated `sync()` calls; the
 * run function is updated to the latest config every time.
 *
 * @param run executes a recorded sync run, also used for UI triggered runs
 * @returns the tracker of this debug session
 */
export async function ensureDebugSession(run: () => Promise<void>): Promise<SyncTracker> {
  currentRun = run;
  tracker ??= new SyncTracker();

  if (!handle) {
    // concurrent calls join the one start attempt
    starting ??= startSyncDebug({ source: tracker, run: () => currentRun() });
    handle = await starting;
  }

  setActiveTracker(tracker);

  return tracker;
}
