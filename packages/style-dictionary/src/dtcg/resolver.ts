import fs from 'node:fs';
import path from 'node:path';

import { CONTEXT_FILE, RESOLVER_FILE } from './parser.js';

export interface DtcgResolverSource {
  $ref?: string;
}

export interface DtcgResolverSet {
  sources?: DtcgResolverSource[];
}

export interface DtcgResolverModifier {
  contexts?: Record<string, DtcgResolverSource[] | undefined>;
  default?: string;
}

export interface DtcgResolverDocument {
  name?: string;
  version?: string;
  sets?: Record<string, DtcgResolverSet>;
  modifiers?: Record<string, DtcgResolverModifier>;
  resolutionOrder?: DtcgResolverSource[];
}

const STEP_REF = /^#\/(sets|modifiers)\/(.+)$/u;

/**
 * Reads a DTCG Resolver Module document and returns the token files it
 * declares, in resolution order, for use as Style Dictionary `source`.
 *
 * The resolver module is not supported by Style Dictionary core (see
 * style-dictionary#1590), this is the polyfill reading the file list. Modifier
 * context files must live under `modifiers/<modifier>/<context>.tokens.json`,
 * the layout the `@theemo/dtcg` writer produces, since the accompanying parser
 * derives modifier and context from the file path.
 *
 * @example
 *
 * ```js
 * export default {
 *   source: dtcgResolver('dtcg/super-theemo.resolver.json'),
 *   parsers: ['theemo/dtcg/resolver'],
 *   preprocessors: ['theemo/dtcg/interpreter', 'theemo/token']
 * };
 * ```
 *
 * @param resolverFile path to a `*.resolver.json` document
 * @returns file paths to use as Style Dictionary `source`
 */
export function dtcgResolver(resolverFile: string): string[] {
  const document = JSON.parse(fs.readFileSync(resolverFile, 'utf8')) as DtcgResolverDocument;
  const directory = path.dirname(resolverFile);
  const files = [resolverFile];

  const toFile = (source: DtcgResolverSource): string => {
    if (!source.$ref) {
      throw new Error(
        `[theemo/dtcg] inline sources are not supported by the resolver polyfill, in ${resolverFile}`
      );
    }

    const file = path.join(directory, source.$ref).replaceAll('\\', '/');

    if (!fs.existsSync(file)) {
      throw new Error(
        `[theemo/dtcg] "${source.$ref}" referenced by ${resolverFile} does not exist`
      );
    }

    return file;
  };

  if (!Array.isArray(document.resolutionOrder) || document.resolutionOrder.length === 0) {
    throw new Error(`[theemo/dtcg] ${resolverFile} requires a non-empty resolutionOrder`);
  }

  for (const step of document.resolutionOrder) {
    const match = step.$ref?.match(STEP_REF);

    if (!match) {
      throw new Error(
        `[theemo/dtcg] resolutionOrder entry "${step.$ref}" must reference #/sets/* or #/modifiers/*`
      );
    }

    const [, kind, name] = match;

    if (kind === 'sets') {
      const set = document.sets?.[name];

      if (!set) {
        throw new Error(`[theemo/dtcg] set "${name}" of ${resolverFile} is not declared`);
      }

      for (const source of set.sources ?? []) {
        files.push(toFile(source));
      }

      continue;
    }

    const modifier = document.modifiers?.[name];
    const contexts = Object.entries(modifier?.contexts ?? {});

    if (!modifier) {
      throw new Error(`[theemo/dtcg] modifier "${name}" of ${resolverFile} is not declared`);
    }

    if (contexts.length === 0) {
      throw new Error(`[theemo/dtcg] modifier "${name}" of ${resolverFile} declares no contexts`);
    }

    if (contexts.length === 1) {
      throw new Error(
        `[theemo/dtcg] modifier "${name}" of ${resolverFile} declares a single context, use a set`
      );
    }

    if (modifier.default && !Object.hasOwn(modifier.contexts ?? {}, modifier.default)) {
      throw new Error(
        `[theemo/dtcg] modifier "${name}" default "${modifier.default}" of ${resolverFile} is not a declared context`
      );
    }

    for (const [context, sources] of contexts) {
      for (const source of sources ?? []) {
        const file = toFile(source);
        const contextMatch = CONTEXT_FILE.exec(file);

        // the parser namespaces files by their path, the document must not
        // point somewhere else, otherwise contexts would silently mismatch
        if (!contextMatch || contextMatch[1] !== name || contextMatch[2] !== context) {
          throw new Error(
            `[theemo/dtcg] "${file}" must be located at modifiers/${name}/${context}.tokens.json to be interpreted by the resolver polyfill`
          );
        }

        files.push(file);
      }
    }
  }

  // resolver documents are recognized by their extension, nothing else may
  // claim them, the interpreter removes them from the dictionary afterwards
  if (!RESOLVER_FILE.test(resolverFile)) {
    throw new Error(`[theemo/dtcg] ${resolverFile} must end with .resolver.json`);
  }

  return files;
}
