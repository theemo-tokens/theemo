import fs from 'node:fs';
import path from 'node:path';

import { MODIFIER_FILE, RESOLVER_FILE } from './parser.js';

/**
 * A single source step of a resolver document, the polyfill supports file
 * references only, no inline token objects.
 *
 * @see {@link dtcgResolver | Reads these documents}
 */
export interface DtcgResolverSource {
  /** JSON pointer into the document (`#/sets/*`, `#/modifiers/*`) or a path to a `*.tokens.json` file */
  $ref?: string;
}

/**
 * A named group of token files applied together, resolved in `sources` order.
 */
export interface DtcgResolverSet {
  /** token files making up the set, later ones win */
  sources?: DtcgResolverSource[];
}

/**
 * A modifier with one or more named contexts, each pointing at its own token
 * files. Contexts vary the same tokens, they are not layered like sets.
 *
 * @see [Resolver module modifiers](https://www.designtokens.org/tr/2025.10/resolver/#modifiers)
 */
export interface DtcgResolverModifier {
  /** context name to token files, must live at `modifiers/<modifier>/<context>.tokens.json` */
  contexts?: Record<string, DtcgResolverSource[] | undefined>;
  /** context applied when an output declares none, defaults to the first one */
  default?: string;
}

/**
 * Shape of a `*.resolver.json` DTCG Resolver Module document.
 *
 * @see {@link dtcgResolver | Reads this document and lists the token files}
 * @see {@link dtcgInterpreter | Folds the modifier contexts into token values}
 */
export interface DtcgResolverDocument {
  /** human readable name of the resolved theme */
  name?: string;
  /** document version, not interpreted by the polyfill */
  version?: string;
  /** named sets, each a group of token files applied together */
  sets?: Record<string, DtcgResolverSet>;
  /** named modifiers, each varying tokens across its contexts */
  modifiers?: Record<string, DtcgResolverModifier>;
  /** steps (`#/sets/*` or `#/modifiers/*`) applied in order, later ones win */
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
 * ```js [config.js]
 * export default {
 *   source: dtcgResolver('dtcg/super-theemo.resolver.json'),
 *   parsers: ['theemo/dtcg/resolver'],
 *   preprocessors: ['theemo/token-interpreter', 'theemo/token']
 * };
 * ```
 *
 * @see {@link dtcgParser | Routes these files away from the token tree}
 * @see {@link dtcgInterpreter | Folds the modifier contexts into token values}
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
    const options = Object.entries(modifier?.contexts ?? {});

    if (!modifier) {
      throw new Error(`[theemo/dtcg] modifier "${name}" of ${resolverFile} is not declared`);
    }

    if (options.length === 0) {
      throw new Error(`[theemo/dtcg] modifier "${name}" of ${resolverFile} declares no contexts`);
    }

    if (options.length === 1) {
      throw new Error(
        `[theemo/dtcg] modifier "${name}" of ${resolverFile} declares a single context, use a set`
      );
    }

    if (modifier.default && !Object.hasOwn(modifier.contexts ?? {}, modifier.default)) {
      throw new Error(
        `[theemo/dtcg] modifier "${name}" default "${modifier.default}" of ${resolverFile} is not a declared context`
      );
    }

    for (const [option, sources] of options) {
      for (const source of sources ?? []) {
        const file = toFile(source);
        const modifierMatch = MODIFIER_FILE.exec(file);

        // the parser namespaces files by their path, the document must not
        // point somewhere else, otherwise modifier files would silently
        // mismatch
        if (!modifierMatch || modifierMatch[1] !== name || modifierMatch[2] !== option) {
          throw new Error(
            `[theemo/dtcg] "${file}" must be located at modifiers/${name}/${option}.tokens.json to be interpreted by the resolver polyfill`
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
