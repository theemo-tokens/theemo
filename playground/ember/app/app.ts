import './styles/app.css';

import { theemoRegistry } from '@theemo/ember/registry';
import { entries as pageTitleEntries } from 'ember-page-title/service-registry';
import EmberApp from 'ember-strict-application-resolver';

import Router from './router';

export default class App extends EmberApp {
  modules = {
    './router': { default: Router },

    ...import.meta.glob('./templates/**/*', { eager: true }),

    // theemo
    ...theemoRegistry(),

    // external addons
    ...pageTitleEntries()
  };
}
