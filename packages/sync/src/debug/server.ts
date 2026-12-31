import { execSync, spawn } from 'node:child_process';

import { createSyncDebugDevframe, debugUiAssetsReady } from './devframe';

import type { SyncDebugSource } from './types';

/** Handle of a running sync debug server. */
export interface SyncDebugHandle {
  /** Origin the UI is served from, e.g. `http://localhost:9876` */
  origin: string;
  /** Stops the server */
  close(): Promise<void>;
}

/** Options {@link startSyncDebug} accepts. */
export interface SyncDebugServerOptions {
  /** The tracker holding the recorded runs */
  source: SyncDebugSource;
  /** Executes a fresh sync run when the debug UI requests one */
  run(): Promise<void>;
}

/** Whether a local server answers (used to find a running debug-ui dev server). */
async function isAlive(origin: string): Promise<boolean> {
  try {
    const response = await fetch(`${origin}/`, { signal: AbortSignal.timeout(400) });

    return response.ok;
  } catch {
    return false;
  }
}

// Chromium apps that accept AppleScript tab control, in the order
// create-react-app/storybook use. Their dictionaries are Chrome-compatible,
// hence the "using terms from" wrapper in the script below.
const CHROMIUM_APPS = [
  'Google Chrome Canary',
  'Google Chrome Dev',
  'Google Chrome Beta',
  'Google Chrome',
  'Microsoft Edge',
  'Brave Browser',
  'Vivaldi',
  'Chromium'
];

// Reuse an existing tab for the URL (reloading it), else navigate an empty
// tab, else create one; mirrors react-dev-utils/openChrome.applescript.
const TAB_SCRIPT = `
property targetTab: null
property targetTabIndex: -1
property targetWindow: null
property theProgram: "Google Chrome"

on run argv
  set theURL to item 1 of argv
  set theProgram to item 2 of argv

  using terms from application "Google Chrome"
    tell application theProgram
      if (count every window) = 0 then
        make new window
      end if

      set found to my lookupTabWithUrl(theURL)
      if found then
        set targetWindow's active tab index to targetTabIndex
        tell targetTab to reload
        tell targetWindow to activate
        set index of targetWindow to 1
        return
      end if

      set found to my lookupTabWithUrl("chrome://newtab/")
      if found then
        set targetWindow's active tab index to targetTabIndex
        set URL of targetTab to theURL
        tell targetWindow to activate
        return
      end if

      tell window 1
        activate
        make new tab with properties {URL:theURL}
      end tell
    end tell
  end using terms from
end run

on lookupTabWithUrl(lookupUrl)
  using terms from application "Google Chrome"
    tell application theProgram
      set found to false
      set theTabIndex to -1
      repeat with theWindow in every window
        set theTabIndex to 0
        repeat with theTab in every tab of theWindow
          set theTabIndex to theTabIndex + 1
          if (theTab's URL as string) contains lookupUrl then
            set targetTab to theTab
            set targetTabIndex to theTabIndex
            set targetWindow to theWindow
            set found to true
            exit repeat
          end if
        end repeat

        if found then
          exit repeat
        end if
      end repeat
    end tell
  end using terms from
  return found
end lookupTabWithUrl
`;

function appRunning(app: string): boolean {
  try {
    execSync(`ps cax | grep "${app}"`, { stdio: 'ignore' });

    return true;
  } catch {
    return false;
  }
}

/**
 * Drive a running Chromium browser through AppleScript: focus and reload the
 * tab already on the UI, navigate an empty tab, or add one tab. No debug
 * flags needed; the first call asks macOS for automation permission. Returns
 * false when no Chromium browser is running (or scripting is unavailable).
 */
function reuseChromiumTab(url: string): boolean {
  if (process.platform !== 'darwin') {
    return false;
  }

  for (const app of CHROMIUM_APPS) {
    if (!appRunning(app)) {
      continue;
    }

    try {
      // the url is a plain http://localhost:<port> origin, no quoting needed
      execSync(`osascript - '${url}' '${app}'`, {
        input: TAB_SCRIPT,
        stdio: ['pipe', 'ignore', 'ignore'],
        timeout: 30_000
      });

      return true;
    } catch {
      // permission denied or dictionary trouble: try the next browser
    }
  }

  return false;
}

/**
 * Open a URL through the OS, optionally forcing an app (BROWSER value).
 * Mirrors what the `open` package storybook uses does per platform:
 * `open -a <app> url [--args …]` on macOS, the command itself on Linux
 * (BROWSER is a command by XDG convention), `start` on Windows.
 */
function openExternal(url: string, app?: string, appArgs: string[] = []): void {
  let command = app ?? 'xdg-open';
  let args = [...appArgs, url];

  if (process.platform === 'darwin') {
    command = 'open';
    args = app ? ['-a', app, url, ...(appArgs.length > 0 ? ['--args', ...appArgs] : [])] : [url];
  } else if (process.platform === 'win32') {
    command = 'cmd';
    args = ['/c', 'start', '""', ...(app ? [app] : []), url];
  }

  const child = spawn(command, args, { detached: true, stdio: 'ignore' });

  child.on('error', () => {
    console.log(
      `[theemo] could not launch "${command}" for ${url}, install xdg-utils or set BROWSER and open the URL manually`
    );
  });
  child.unref();
}

// storybook / create-react-app BROWSER environment variable contract
type BrowserEnv =
  | { action: 'none'; value?: undefined; args: string[] }
  | { action: 'script' | 'shell'; value: string; args: string[] }
  | { action: 'browser'; value?: string; args: string[] };

function resolveBrowserEnv(): BrowserEnv {
  const value = process.env.BROWSER;
  const args = process.env.BROWSER_ARGS ? process.env.BROWSER_ARGS.split(' ') : [];

  if (!value) {
    return { action: 'browser', args };
  }

  const lower = value.toLowerCase();

  if (lower === 'none') {
    return { action: 'none', args };
  }

  if (/\.(?:js|mjs|cjs|ts)$/.test(lower)) {
    return { action: 'script', value, args };
  }

  if (lower.endsWith('.sh')) {
    return { action: 'shell', value, args };
  }

  return { action: 'browser', value, args };
}

/** BROWSER pointing at a script: run it with the URL as the last argument. */
function runBrowserScript(scriptPath: string, url: string, shell: boolean): void {
  const extraArgs = process.argv.slice(2);
  const child = spawn(shell ? 'sh' : process.execPath, [scriptPath, ...extraArgs, url], {
    stdio: 'inherit'
  });

  child.on('error', (error) => {
    console.error(`[theemo] failed to run the script from BROWSER: ${error.message}`);
  });
  child.on('close', (code) => {
    if (code !== 0) {
      console.error(`[theemo] the BROWSER script ${scriptPath} exited with code ${code}`);
    }
  });
}

/**
 * Open the UI with the same BROWSER / BROWSER_ARGS semantics storybook
 * honors: `none` skips opening, a `.js|.mjs|.cjs|.ts` path runs a node
 * script, a `.sh` path runs a shell script (rejected on Windows), any other
 * value names the browser app to force, and an unset variable keeps the
 * default behavior: AppleScript tab reuse in a running Chromium browser,
 * else the system default browser.
 */
function openDebugUi(url: string): void {
  const { action, value, args } = resolveBrowserEnv();

  if (action === 'none') {
    return;
  }

  if (action === 'script') {
    runBrowserScript(value, url, false);

    return;
  }

  if (action === 'shell') {
    if (process.platform === 'win32') {
      console.error('[theemo] BROWSER shell scripts are not supported on Windows, use WSL');

      return;
    }

    runBrowserScript(value, url, true);

    return;
  }

  // storybook only runs the Chromium tab reuse when BROWSER is unset or
  // "google chrome"; BROWSER=open means the plain system default
  const preferChromium = value === undefined || value === 'google chrome';
  const app = value === 'open' ? undefined : value;

  if (preferChromium && reuseChromiumTab(url)) {
    return;
  }

  openExternal(url, app, args);
}

/**
 * Starts the devframe based sync debug UI as a standalone dev server on
 * localhost.
 *
 * Opening the browser prefers the debug-ui dev server (`pnpm dev` in
 * `@theemo/sync`, default http://localhost:5174) while it runs: that serves
 * the UI with HMR, and the node watcher of the same command cleans
 * `dist/debug-ui`, which would leave this server without pages to serve.
 * Without a live dev server the built SPA on this port is used. Opening the
 * URL prefers a running Chromium browser (like storybook does): AppleScript
 * focuses and reloads the tab already on the UI, navigates an empty tab, or
 * adds one; the OS default browser only gets used when no Chromium browser
 * runs. The first AppleScript call makes macOS ask for automation permission.
 *
 * Environment escapes for special setups:
 *
 * - `THEEMO_DEBUG_PORT` overrides the preferred port (default 9876, next free
 *   when taken)
 * - `THEEMO_DEV_PORT` overrides the expected debug-ui dev server port
 *   (default 5174, matching `debug-ui/vite.config.ts`)
 * - `BROWSER` follows storybook: `none` never opens, a `.js|.mjs|.cjs|.ts` or
 *   `.sh` path runs that script with the URL, any other value forces the
 *   browser app and skips Chromium tab reuse (use `BROWSER=open` for the
 *   system default); `BROWSER_ARGS` passes arguments along
 * - `THEEMO_DEBUG_OPEN=0` prevents opening the browser
 *
 * @param options tracker source and run trigger
 * @returns handle to the running server
 */
export async function startSyncDebug(options: SyncDebugServerOptions): Promise<SyncDebugHandle> {
  const devframe = await createSyncDebugDevframe(options);
  // lazy on purpose: devframe must not load when sync runs without debug
  const { createDevServer } = await import('devframe/adapters/dev');
  const envPort = Number(process.env.THEEMO_DEBUG_PORT);
  // devframe would open its own origin, which 404s while dist/debug-ui is
  // wiped or stale during `pnpm dev`, so the open is owned here
  const handle = await createDevServer(devframe, {
    // a local-only debug tool for a single developer, no trust handshake
    auth: false,
    // defaultPort still scans forward when the preferred port is taken
    defaultPort: Number.isInteger(envPort) && envPort > 0 ? envPort : undefined,
    openBrowser: false
  });

  const envDevPort = Number(process.env.THEEMO_DEV_PORT);
  const devOrigin = `http://localhost:${Number.isInteger(envDevPort) && envDevPort > 0 ? envDevPort : 5174}`;
  let target = handle.origin;

  if (await isAlive(devOrigin)) {
    target = devOrigin;
    console.log('[theemo] debug-ui dev server detected, the UI lives there');
  } else if (!debugUiAssetsReady()) {
    console.log(
      '[theemo] warning: the built debug UI is missing (dist/debug-ui), run "pnpm build" in @theemo/sync or start "pnpm dev" and reload'
    );
  }

  console.log(`[theemo] sync debug UI running at ${target}`);

  // storybook contract: BROWSER / BROWSER_ARGS decide, unset means prefer
  // tab reuse in a running Chromium browser, else the system default
  if (process.env.THEEMO_DEBUG_OPEN !== '0') {
    openDebugUi(target);
  }

  return {
    origin: handle.origin,
    close: () => handle.close()
  };
}
