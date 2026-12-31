import { describe, expect, test } from 'vitest';

import { TokenCollection } from '@theemo/tokens';
import type { Token } from '@theemo/tokens';

import { createTokenDebug, debugConfigError, setActiveTracker } from '../src/debug/context.js';
import { serializeValue, tokenBaseline } from '../src/debug/serialize.js';
import { SyncTracker } from '../src/debug/tracker.js';
import { Lexer } from '../src/lexer/index.js';
import { Reader } from '../src/reader/index.js';
import { Writer } from '../src/writer/index.js';

function loadTokens() {
  return 1;
}

describe('serialize', () => {
  test('redacts secrets, caps huge values, keeps functions readable', () => {
    const serialized = serializeValue({
      secret: 'fig_token',
      read: loadTokens,
      big: 'x'.repeat(5000)
    }) as Record<string, unknown>;

    expect(serialized.secret).toBe('[redacted]');
    expect(serialized.read).toBe('[Function loadTokens]');
    expect(String(serialized.big).length).toBeLessThan(2100);
  });

  test('tokenBaseline keeps the entire object, capped', () => {
    const baseline = tokenBaseline({
      name: 'color.primary',
      $type: 'color',
      $value: '#ff0000',
      tier: 'purpose',
      huge: Array.from({ length: 100 }, (_unused, index) => ({ index, pad: 'x'.repeat(20) }))
    });

    expect(baseline).toMatchObject({
      name: 'color.primary',
      $type: 'color',
      $value: '#ff0000',
      tier: 'purpose'
    });

    // user data stays visible, oversized arrays are capped not dropped
    expect(baseline.huge).toBeInstanceOf(Array);
    expect(baseline.huge).toHaveLength(61); // 60 kept + truncation marker
  });

  test('tokenBaseline skips keys carrying nothing', () => {
    // dataForToken() callbacks often return { transient: token.transient },
    // which puts undefined values on the written token
    expect(tokenBaseline({ name: 'a', $value: undefined, transient: undefined })).toEqual({
      name: 'a'
    });
  });
});

describe('SyncTracker', () => {
  test('runs are recorded newest first and capped', () => {
    const tracker = new SyncTracker();

    for (let run = 0; run < 25; run++) {
      tracker.startRun({});
      tracker.endRun();
    }

    const runs = tracker.getRuns();

    expect(runs).toHaveLength(20);
    expect(runs[0].id).toBe(25);
  });

  test('a run cannot start while another is active', () => {
    const tracker = new SyncTracker();

    tracker.startRun({});

    expect(() => tracker.startRun({})).toThrow(/already in progress/u);
  });

  test('token annotations default before to the last state and drop no-ops', () => {
    const tracker = new SyncTracker();

    setActiveTracker(tracker);
    tracker.startRun({});

    const debugReader = createTokenDebug('reader:x', { tool: 'x', phase: 'read' });
    const debugLexer = createTokenDebug('lexer', { tool: 'lexer', phase: 'lex' });

    debugReader({ name: 'a', label: 'produced', after: { name: 'a', $value: 1 } });
    debugReader({ name: 'a', label: 'produced again identical', after: { name: 'a', $value: 1 } });
    debugLexer({
      name: 'a',
      step: 'normalize',
      label: 'value changed',
      after: { name: 'a', $value: 2 }
    });

    tracker.endRun();
    setActiveTracker(undefined);

    const [run] = tracker.getRuns();
    const traces = run.traces.a;

    expect(traces).toHaveLength(2);
    expect(traces[0].before).toBeUndefined();
    expect(traces[1].before).toEqual(traces[0].after);
    expect(traces[1].after).toEqual({ name: 'a', $value: 2 });
  });

  test('annotations carry their write location', () => {
    const tracker = new SyncTracker();

    setActiveTracker(tracker);
    tracker.startRun({});
    const debugWrite = createTokenDebug('x:write', { tool: 'x', phase: 'write' });

    debugWrite({
      name: 'a',
      label: 'written to a file',
      after: { name: 'a', $value: 1 },
      location: 'tokens/a.json'
    });
    tracker.endRun();
    setActiveTracker(undefined);

    const [run] = tracker.getRuns();

    expect(run.traces.a[0]).toMatchObject({ step: 'x:write', location: 'tokens/a.json' });
  });

  test('the session carries a config reload error', () => {
    const tracker = new SyncTracker();

    expect(tracker.getConfigError()).toBeUndefined();

    setActiveTracker(tracker);
    debugConfigError('theemo.config.js: Unexpected end of input');
    expect(tracker.getConfigError()).toBe('theemo.config.js: Unexpected end of input');

    debugConfigError();
    expect(tracker.getConfigError()).toBeUndefined();
    setActiveTracker(undefined);
  });

  test('annotations outside a run are dropped', () => {
    const tracker = new SyncTracker();

    setActiveTracker(tracker);

    createTokenDebug('x', { tool: 'x', phase: 'read' })({
      name: 'a',
      label: 'no run',
      after: { name: 'a' }
    });

    expect(tracker.getRuns()).toHaveLength(0);

    setActiveTracker(undefined);
  });

  test('endRun marks the run as failed', () => {
    const tracker = new SyncTracker();

    setActiveTracker(tracker);
    tracker.startRun({});
    createTokenDebug('reader:x', { tool: 'x', phase: 'read' })({
      name: 'a',
      label: 'reading',
      after: { name: 'a', $value: 1 }
    });
    tracker.endRun(new Error('boom'));
    setActiveTracker(undefined);

    const [run] = tracker.getRuns();

    expect(run.status).toBe('error');
    expect(run.error).toMatch(/boom/u);
    // the step from the trace survives, runs fail, steps are point in time
    expect(run.steps[0]).toMatchObject({ id: 'reader:x', label: 'reading' });
  });
});

// fake tools annotate through bound debugs, like real ones do
const debugFakeRead = createTokenDebug('fake', { tool: 'fake', phase: 'read' });
const debugFakeWrite = createTokenDebug('fake', { tool: 'fake', phase: 'write' });

function makeTokens() {
  return new TokenCollection([
    { name: 'color.a', $type: 'color', $value: 'red' },
    { name: 'color.b', $type: 'color', $value: '#00ff00' },
    { name: 'internal.c', $type: 'color', $value: '#000000' }
  ] as Token[]);
}

function makeConfig() {
  const tokens = makeTokens();

  return {
    reader: {
      sources: {
        name: 'fake',
        read() {
          debugFakeRead({
            name: 'color.a',
            step: 'alias',
            label: 'fake tool aliased the color',
            after: { name: 'color.a', $type: 'color', $value: 'red' }
          });

          return Promise.resolve(tokens);
        }
      }
    },
    lexer: {
      normalizeToken(token: Token) {
        if (token.name === 'color.b') {
          return { ...token, $value: '#00FF00' } as Token;
        }

        return token;
      },
      filterToken(token: Token) {
        return !token.name.startsWith('internal.');
      }
    },
    writer: {
      targets: {
        name: 'fake',
        write(_tokens: TokenCollection) {
          debugFakeWrite({
            name: 'color.a',
            step: 'file',
            label: 'written to colors.json',
            after: { name: 'color.a', $value: 'red' }
          });
        }
      }
    }
  };
}

describe('pipeline instrumentation', () => {
  test('reader, lexer and writer record steps and token changes', async () => {
    const tracker = new SyncTracker();
    const config = makeConfig();

    setActiveTracker(tracker);
    tracker.startRun(config);

    const raw = await new Reader(config.reader).read();
    const analyzed = new Lexer(config.lexer).analyze(raw);

    new Writer(config.writer).write(analyzed);
    tracker.endRun();
    setActiveTracker(undefined);

    const [run] = tracker.getRuns();
    const stepIds = run.steps.map((step) => step.id);

    // tools own their steps now, Reader/Writer record no boundary steps
    expect(stepIds).toEqual(
      expect.arrayContaining(['fake:alias', 'lexer:normalize', 'lexer:filter', 'fake:file'])
    );

    expect(stepIds).not.toContain('reader:fake');
    expect(stepIds).not.toContain('writer:fake');

    // classifyToken is not configured, the stage is pass-through without step
    expect(stepIds).not.toContain('lexer:classify');

    // the tool annotation created the token trace, no generic baseline above it
    expect(run.traces['color.a'][0].step).toBe('fake:alias');
    expect(run.traces['color.a'][0].after).toMatchObject({ $value: 'red' });

    // normalize changed only color.b
    const normalized = run.traces['color.b'].filter((t) => t.step === 'lexer:normalize');

    expect(normalized).toHaveLength(1);
    expect(normalized[0]).toMatchObject({
      before: { $value: '#00ff00' },
      after: { $value: '#00FF00' }
    });

    // color.a untouched by normalize -> no trace there
    expect(run.traces['color.a'].some((t) => t.step === 'lexer:normalize')).toBe(false);

    // filter removed internal.c and it never reaches the writer
    expect(run.traces['internal.c']).toHaveLength(1);
    expect(run.traces['internal.c'][0]).toMatchObject({
      step: 'lexer:filter',
      removed: true
    });
    expect(run.traces['internal.c'].some((t) => t.step === 'fake:file')).toBe(false);
  });

  test('without an active tracker the pipeline behaves identically', async () => {
    const config = makeConfig();

    const raw = await new Reader(config.reader).read();

    expect(raw.size).toBe(3);

    const analyzed = new Lexer(config.lexer).analyze(raw);

    new Writer(config.writer).write(analyzed);

    expect(analyzed.size).toBe(2);
  });
});
