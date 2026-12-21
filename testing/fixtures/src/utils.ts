import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { packageDirectorySync } from 'pkg-dir';

const here = dirname(fileURLToPath(import.meta.url));
const root = packageDirectorySync({ cwd: here });

export const FIXTURES_HOME: string = join(
  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
  root!,
  'src'
);
