# SvelteKit

When using `sv` CLI to start your project.

[Sveltekit Example on
Playground](https://github.com/theemo-tokens/theemo/tree/main/playground/sveltekit)

## Installation

```sh
pnpm add -D @theemo/svelte
```

## Configuration

Pass `theemoSveltekit()` as the config of the `sveltekit()` plugin. It returns
the config theemo needs, a generated server hook that makes theemo run before
your own `handle`, plus a `@sveltejs/adapter-auto` default.

```ts [vite.config.ts]
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import { theemoPlugin, theemoSveltekit } from '@theemo/svelte/kit';

export default defineConfig({
  plugins: [
    sveltekit(theemoSveltekit()),
    theemoPlugin({
      defaultTheme: 'ocean'
    })
  ]
});
```

### With your own SvelteKit config

Composing a sveltekit config with theemo on board is up to you.
Use `mergeConfig` from vite and hand the result to `sveltekit()`.

```ts [vite.config.ts]
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, mergeConfig } from 'vite';
import { theemoPlugin, theemoSveltekit } from '@theemo/svelte/kit';

export default defineConfig({
  plugins: [
    sveltekit(
      mergeConfig(
        theemoSveltekit(), 
        {
          alias: {
            '@components': 'src/components'
          }
        }
      )
    ),
    theemoPlugin({
      defaultTheme: 'ocean'
    })
  ]
});
```

## Usage

### With Context

There are two exports in `@theemo/svelte` for providing and injecting `Theemo`.
Provide theemo from your `App.svelte`:

```html [src/routes/+layout.svelte]
<script lang="ts">
  import { setTheemoContext } from '@theemo/svelte';

  setTheemoContext();
</script>
```

then later down the component tree, you can use it to switch themes:

```html [src/lib/theme-switcher.svelte]
<script setup lang="ts">
  import { getTheemoContext } from '@theemo/svelte';
  
  const theemo = getTheemoContext();

  theemo.switchTheme('ocean');
</script>
```

### Manually

You can also use the `Theemo` class and manually instantiate it, if one instance
is what you need.

```ts
import { Theemo } from '@theemo/svelte';

const theemo = new Theemo();
theemo.switchTheme('ocean');
```

> [!IMPORTANT]
> At best, `Theemo` stays a single instance to avoid two classes try to manage
> themes

## References

- [Example on Playground](https://github.com/theemo-tokens/theemo/tree/main/playground/sveltekit)
- [API](/api/@theemo/svelte/)
