import fs from 'node:fs';
import path from 'node:path';

import adapter from '@sveltejs/adapter-auto';
import { getResolvedTheemoPackages, transformIndexHtml } from '@theemo/vite/-internal';

import {
  DEFAULT_OPTIONS,
  type PackageTheme,
  type TheemoOptions,
  type TheemoPackage
} from '@theemo/theme';
import { theemo as theemoVite } from '@theemo/vite';

import type { Handle } from '@sveltejs/kit/hooks';
import type { Config } from '@sveltejs/kit/vite';
import type { LoggingFunction } from 'rolldown';
import type { HtmlTagDescriptor, Plugin } from 'vite';

type Options = Parameters<typeof theemoVite>[0];
type PluginOptions = Required<TheemoOptions>;

interface ResolvedTheme extends PackageTheme {
  filePath?: string;
}

type ResolvedTheemoPackage = TheemoPackage & {
  theemo?: ResolvedTheme;
};

interface TheemoHook {
  currentHook: string;
  packages?: ResolvedTheemoPackage[];
  options?: Options;
}

interface GlobalThis {
  __theemoHook?: TheemoHook;
}

// taken from /@sveltejs/kit/src/utils/filesystem.js
function resolveEntry(entry: string) {
  if (fs.existsSync(entry)) {
    const stats = fs.statSync(entry);
    const index = path.join(entry, 'index');

    if (stats.isDirectory() && fs.existsSync(index)) {
      return resolveEntry(index);
    }

    return entry;
  } else {
    const dir = path.dirname(entry);

    if (fs.existsSync(dir)) {
      const base = path.basename(entry);
      const files = fs.readdirSync(dir);
      const found = files.find((file) => file.replace(/\.(js|ts)$/, '') === base);

      if (found) return path.join(dir, found);
    }
  }

  return;
}

const HOOK_FRAGMENT_PATH = '.svelte-kit/generated/theemo-hook.server.mjs';

/**
 * The SvelteKit config theemo needs. Takes no arguments.
 *
 * It registers a generated server hook that runs theemo before your own
 * `handle`, and defaults to `@sveltejs/adapter-auto`. Pass it to `sveltekit()`
 * directly, or merge your own SvelteKit config over it with `mergeConfig`
 * from vite. Your `adapter` replaces the default. Keep your own server hooks
 * at the default `src/hooks.server` location, theemo chains them. Never set
 * `files.hooks.server` yourself, that field belongs to theemo.
 *
 * @returns the theemo part of your svelte config
 */
export function theemoSveltekit(): Config {
  (globalThis as GlobalThis).__theemoHook = {
    currentHook: HOOK_FRAGMENT_PATH
  };

  return {
    adapter: adapter(),
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    files: {
      hooks: {
        // eslint-disable-next-line @typescript-eslint/no-deprecated
        server: HOOK_FRAGMENT_PATH
      }
    }
  };
}

// Typed structurally so it accepts the plugin context resolve of any bundler
// implementation behind Vite (rollup or rolldown) without importing their types.
function makeResolver(resolve: (source: string) => Promise<{ id: string } | null>) {
  return async (source: string): Promise<string | null> => {
    const result = await resolve(source);

    // eslint-disable-next-line unicorn/no-null
    return result ? result.id : null;
  };
}

function generateServerHook(
  packages: ResolvedTheemoPackage[],
  options: Options & { fingerprint?: boolean },
  previousHook: string | undefined
): string {
  const serverHooksContent = ['// this file is auto-generated'];

  if (previousHook) {
    serverHooksContent.push(
      `import { sequence } from '@sveltejs/kit/hooks';`,
      `import * as userHooks from ${JSON.stringify(previousHook)};`,
      `import { makeHandler } from '@theemo/svelte/kit';`,
      `export const handle = sequence(makeHandler(${JSON.stringify(packages)}, ${JSON.stringify(options)}), userHooks.handle);`,
      `export default { ...userHooks, handle };`
    );
  } else {
    serverHooksContent.push(
      `import { makeHandler } from '@theemo/svelte/kit';`,
      `export const handle = makeHandler(${JSON.stringify(packages)}, ${JSON.stringify(options)});`
    );
  }

  return serverHooksContent.join('\n');
}

function writeServerHook(contents: string, filePath: string) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, contents);
}

function getHookConfig(): TheemoHook {
  const hookConfig = (globalThis as GlobalThis).__theemoHook;

  if (!hookConfig) {
    throw new Error(
      `[Theemo] Hook weren't hooked. Did you forget theemoSveltekit() in the sveltekit() config?`
    );
  }

  return hookConfig;
}

function hookServerHookPlugin(options: Options): Plugin {
  let buildEnvironment = false;
  let root = '';
  let theemoPackages: ResolvedTheemoPackage[] = [];

  return {
    name: '@theemo/svelte:hook-sveltekit',
    enforce: 'pre',

    config(_config, env) {
      buildEnvironment = env.command === 'build';
      getHookConfig();
    },

    configResolved(config) {
      root = config.root;
    },

    async buildStart() {
      theemoPackages = await getResolvedTheemoPackages(
        makeResolver((source: string) => this.resolve(source)),
        this.warn.bind(this) as LoggingFunction
      );

      // Build environments (client and server) run buildStart on the same
      // plugin instance, so everything is derived fresh from the resolved
      // root instead of mutated state.
      const currentHook = path.resolve(root, getHookConfig().currentHook);
      // The user hook lives at the default location. It gets chained into the
      // generated hook, so the user's own handle keeps running.
      const userHookEntry = resolveEntry(path.join(root, 'src/hooks.server'));
      const userHook =
        userHookEntry && fs.existsSync(userHookEntry)
          ? path.relative(path.dirname(currentHook), userHookEntry).replaceAll('\\', '/')
          : undefined;

      const serverHooksContent = generateServerHook(
        theemoPackages,
        { ...options, fingerprint: buildEnvironment },
        userHook
      );

      writeServerHook(serverHooksContent, currentHook);
    }
  };
}

export function makeHandler(packages: ResolvedTheemoPackage[], options: Options): Handle {
  return async ({ event, resolve }) => {
    return await resolve(event, {
      transformPageChunk: async ({ html }) => {
        const opts = {
          ...DEFAULT_OPTIONS,
          ...options
        } as PluginOptions;
        const transforms = (await transformIndexHtml(html, opts, packages)) as {
          html: string;
          tags: HtmlTagDescriptor[];
        };

        // transform tags
        const head = [];

        for (const tag of transforms.tags) {
          const attrs = Object.entries(tag.attrs ?? {})
            .map(([k, v]) => `${k}="${v as string}"`)
            .join(' ');

          head.push(`<${tag.tag} ${attrs} />`);
        }

        return html.replace('</head>', head.join('\n') + '</head>');
      }
    });
  };
}

/**
 * Adds theemo to your vite
 * @param options Theemo options
 * @returns Theemo vite plugins
 */
export function theemoPlugin(options: Options): Plugin[] {
  return [...theemoVite(options), hookServerHookPlugin(options)];
}
