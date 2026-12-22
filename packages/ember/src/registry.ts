import { buildRegistry } from 'ember-strict-application-resolver/build-registry';

import TheemoService from './services/theemo.ts';

/**
 * The service registry for apps using the Ember strict resolver.
 *
 * Consumers spread it into their application modules map:
 *
 * ```ts
 * import { theemoRegistry } from '@theemo/ember/registry';
 *
 * class App extends EmberApp {
 *   modules = {
 *     ...theemoRegistry(),
 *   };
 * }
 * ```
 *
 * With `ember-resolver` the app module prefix is passed instead:
 * `...theemoRegistry('name-of-app')`.
 */
export const theemoRegistry: ReturnType<typeof buildRegistry> = buildRegistry({
  './services/theemo': TheemoService
});
