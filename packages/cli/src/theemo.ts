import { build } from '@theemo/build';
import type { BuildConfig } from '@theemo/build';
import { sync } from '@theemo/sync';
import type { SyncConfig } from '@theemo/sync';

import type { TheemoConfig } from './config';

export default class Theemo {
  private config: TheemoConfig;

  constructor(config: TheemoConfig) {
    this.config = config;
  }

  /**
   * Executes the sync command
   *
   * @param overrides config merged over the sync config from the config file
   */
  async sync(overrides?: Partial<SyncConfig>): Promise<void> {
    if (this.config.sync) {
      await sync({ ...this.config.sync, ...overrides });
    }
  }

  build(config?: BuildConfig): void {
    const usedConfig = config ?? this.config.build;

    if (usedConfig) {
      build(usedConfig);
    }
  }
}
