# Ember

Theemo integration for Ember (with vite) to manage themes.

## Installation

```sh
pnpm add -D @theemo/ember @theemo/vite
```

## Configuration

Add `@theemo/vite` to load all themes

```ts [vite.config.ts]
import { ember, extensions } from '@embroider/vite';
import { babel } from '@rollup/plugin-babel';
import { defineConfig } from 'vite';
import { theemo } from '@theemo/vite';

export default defineConfig({
  plugins: [
    ember(),
    babel({
      babelHelpers: 'inline',
      extensions
    }),
    theemo({
      defaultTheme: '<your-default-theme-name>'
    })
  ]
});
```

## Usage

`@theemo/ember` is a plain TypeScript package. The service is not
auto-registered, so hand it to the resolver through the registry.

With `ember-strict-application-resolver`, spread the registry into the
`modules` field:

```ts [app/app.ts]
import { theemoRegistry } from '@theemo/ember/registry';
import EmberApp from 'ember-strict-application-resolver';

export default class App extends EmberApp {
  modules = {
    ...theemoRegistry()
  };
}
```

For apps on `ember-resolver` (for example Embroider compat builds), pass the
app module prefix and merge into `withModules`:

```ts [app/app.ts]
import Application from '@ember/application';
import { theemoRegistry } from '@theemo/ember/registry';
import compatModules from '@embroider/virtual/compat-modules';
import loadInitializers from 'ember-load-initializers';
import Resolver from 'ember-resolver';

import config from './config/environment';

export default class App extends Application {
  modulePrefix = config.modulePrefix;
  podModulePrefix = config.podModulePrefix;
  Resolver = Resolver.withModules({
    ...compatModules,
    ...theemoRegistry(config.modulePrefix)
  });
}

loadInitializers(App, config.modulePrefix, compatModules);
```

You can then manage themes with the `TheemoService`.

```glimmer-ts [components/theme-manager.gts]
import Component from '@glimmer/component';
import { service } from '@ember/service';

import type { TheemoService } from '@theemo/ember';

export default class ThemeManager extends Component {
  @service declare theemo: TheemoService;

  <template>
    <h1>Themes</h1>

    <div id="themes">
      {{#each this.theemo.themes as |theme|}}
        <button type="button" {{on "click" (fn this.theemo.switchTheme theme.name)}}>
          {{theme.name}}
        </button>
      {{/each}}
    </div>
  </template>
}
```

## References

- [Example on Playground](https://github.com/theemo-tokens/theemo/tree/main/playground/ember)
- [API](/api/@theemo/ember/)
