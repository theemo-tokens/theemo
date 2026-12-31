import { connectDevframe } from 'devframe/client';
import { readonly, ref, shallowRef } from 'vue';

import type { SyncDebugState } from '#/debug/devframe';

interface DebugConnection {
  /** live mirror of the node side shared state */
  state: typeof state;
  /** connection status text shown in the header */
  status: typeof status;
  /** error of the last failed run attempt */
  runError: typeof runError;
  /** trigger a new sync run on the node side */
  run(): Promise<void>;
}

const state = shallowRef<SyncDebugState>({ runs: [], busy: false });
const status = ref('connecting');
const runError = ref('');

/**
 * Connect to the devframe node side and mirror its shared state into
 * reactive client state. Called once from App.vue on setup.
 */
export async function connect(): Promise<void> {
  try {
    const client = await connectDevframe();
    const scope = client.scope('theemo-sync-debug');
    // The client resolves before the async trust handshake finishes, so the
    // local mirror is empty until the server pushes. Passing initialValue
    // seeds a valid shape (shared.value() would otherwise be undefined on the
    // first read and the initial render would crash); the updated event
    // replaces it with the real runs once the client is trusted.
    const shared = await scope.rpc.sharedState('state', {
      initialValue: { runs: [], busy: false }
    });

    state.value = shared.value() as SyncDebugState;
    status.value = 'connected';

    shared.on('updated', (next) => {
      state.value = next as SyncDebugState;
    });

    client.events.on('connection:status', (value) => {
      status.value = String(value);
    });
  } catch (error) {
    status.value = 'disconnected';
    console.error('[theemo-sync-debug] failed to connect', error);
  }
}

/**
 * Ask the node side to execute another sync run, surfaces failures into
 * {@link runError} instead of throwing.
 */
export async function runSync(): Promise<void> {
  runError.value = '';

  try {
    const client = await connectDevframe();

    await client.call('theemo-sync-debug:run-sync');
  } catch (error) {
    runError.value = error instanceof Error ? error.message : String(error);
  }
}

export function useDebug(): DebugConnection {
  return {
    state: readonly(state) as typeof state,
    status: readonly(status) as typeof status,
    runError: readonly(runError) as typeof runError,
    run: runSync
  };
}
