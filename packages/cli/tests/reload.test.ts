import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, test } from 'vitest';

import { mkdtemp, writeFile } from 'node:fs/promises';

import { reloadConfig } from '../src/config.js';

describe('reloadConfig', () => {
  test('picks up a rewritten ESM config', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'theemo-reload-'));
    const file = path.join(dir, 'theemo.config.mjs');

    await writeFile(file, 'export default { marker: 1 }', 'utf8');
    expect(await reloadConfig(file)).toEqual({ marker: 1 });

    await writeFile(file, 'export default { marker: 2 }', 'utf8');
    expect(await reloadConfig(file)).toEqual({ marker: 2 });
  });

  test('picks up a rewritten CJS config', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'theemo-reload-'));
    const file = path.join(dir, 'theemo.config.cjs');

    await writeFile(file, 'module.exports = { marker: 1 }', 'utf8');
    expect(await reloadConfig(file)).toEqual({ marker: 1 });

    await writeFile(file, 'module.exports = { marker: 2 }', 'utf8');
    expect(await reloadConfig(file)).toEqual({ marker: 2 });
  });

  test('rejects when the config no longer parses', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'theemo-reload-'));
    const file = path.join(dir, 'theemo.config.mjs');

    await writeFile(file, 'export default { marker: 1 }', 'utf8');
    await reloadConfig(file);

    await writeFile(file, 'export default { marker: ', 'utf8');
    await expect(reloadConfig(file)).rejects.toThrow();
  });
});
