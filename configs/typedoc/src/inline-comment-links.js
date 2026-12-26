/**
 * Typedoc plugin that renders the caption of `{@link target | ...}` as inline
 * markdown, rather than escaped plain text.
 *
 * TypeDoc stores the caption of a link tag as one raw string. The markdown
 * plugin normally runs that string through its full escape set, so backticks,
 * asterisks and underscores inside a caption show up as literal characters
 * instead of code spans or emphasis. This override keeps only the characters
 * escaped that would break the link label itself, the markdown table cells the
 * plugin generates, and the Vue template compilation VitePress runs over the
 * output. Everything else reaches the page as authored markdown.
 */
import { MarkdownTheme, MarkdownThemeContext } from 'typedoc-plugin-markdown';

// Structural escapes only: a raw backslash, square bracket, pipe, angle
// bracket or brace would corrupt the link syntax, a table row, or be read as
// an HTML/Vue tag. Backticks, `*` and `_` stay intact so inline markdown works.
function renderLabel(text) {
  return text
    .replaceAll('\\', String.raw`\\`)
    .replaceAll('[', String.raw`\[`)
    .replaceAll(']', String.raw`\]`)
    .replaceAll('|', String.raw`\|`)
    .replaceAll('>', String.raw`\>`)
    .replaceAll('<', String.raw`\<`)
    .replaceAll('{', String.raw`\{`)
    .replaceAll('}', String.raw`\}`);
}

// Full escaping, kept for the paths the stock helper uses it on, unknown
// inline tags and the @linkcode fallback for text containing pipes.
function escapeChars(str) {
  return str
    .replaceAll('\\', String.raw`\\`)
    .replaceAll('>', String.raw`\>`)
    .replaceAll('<', String.raw`\<`)
    .replaceAll('{', String.raw`\{`)
    .replaceAll('}', String.raw`\}`)
    .replaceAll('_', String.raw`\_`)
    .replaceAll('`', String.raw`\``)
    .replaceAll('|', String.raw`\|`)
    .replaceAll('[', String.raw`\[`)
    .replaceAll(']', String.raw`\]`)
    .replaceAll('*', String.raw`\*`);
}

function backTicks(text) {
  if (/(\||\\)/g.test(text)) {
    return escapeChars(text);
  }
  if (/`/g.test(text)) {
    return '`` ' + text + ' ``';
  }
  return '`' + text + '`';
}

function link(label, url) {
  const parsedUrl = url?.trim() || '';
  const safeLabel = label.trim();
  return parsedUrl.length > 0 ? `[${safeLabel}](${parsedUrl})` : safeLabel;
}

// Mirrors get-comment-parts.js from typedoc-plugin-markdown 4.14.1, only the
// @link and @linkplain label uses renderLabel instead of escapeChars.
function getCommentParts(model) {
  const md = [];
  for (const part of model) {
    switch (part.kind) {
      case 'text':
      case 'code': {
        md.push(part.text);
        break;
      }
      case 'inline-tag': {
        switch (part.tag) {
          case '@label':
          case '@inheritdoc': {
            break;
          }
          case '@link':
          case '@linkcode':
          case '@linkplain': {
            if (part.target) {
              let url;
              if (typeof part.target === 'string') {
                url = part.target;
              } else if ('id' in part.target) {
                if (this.router.hasUrl(part.target)) {
                  url = this.urlTo(part.target);
                }
                if (url === undefined && this.options.getValue('validation').rewrittenLink) {
                  this.theme.application.logger.warn(
                    `"${this.page.model.getFriendlyFullName()}" links to "${part.target.getFriendlyFullName()}", but the link cannot be resolved. TypeDoc requires valid TSDoc declaration references for clickable links.`
                  );
                }
              }
              const text = part.tag === '@linkcode' ? backTicks(part.text) : renderLabel(part.text);
              md.push(url ? link(text, url) : text);
            } else {
              md.push(renderLabel(part.text));
            }
            break;
          }
          default: {
            md.push(escapeChars(part.text));
            break;
          }
        }
        break;
      }
      case 'relative-link': {
        switch (typeof part.target) {
          case 'number': {
            const reflection = this.page.project.files.resolve(
              part.target,
              this.page.model.project
            );
            let url;
            if (typeof reflection === 'object' && this.router.hasUrl(reflection)) {
              url = this.urlTo(reflection);
            }
            if (url === undefined) {
              const fileName = this.page.project.files.getName(part.target);
              if (fileName) {
                const anchor = part.targetAnchor ? `#${part.targetAnchor}` : '';
                // Encoded so that a file name with spaces is still a valid
                // link destination.
                url = this.relativeURL(`_media/${encodeURI(fileName)}${anchor}`);
              }
            }
            if (url) {
              md.push(url);
              break;
            }
            // fall through
          }
          case 'undefined': {
            md.push(part.text);
            break;
          }
        }
        break;
      }
      default: {
        md.push('');
      }
    }
  }
  return md.join('');
}

class InlineLabelContext extends MarkdownThemeContext {
  constructor(...args) {
    super(...args);
    // The base class assigns its resource objects in field initializers, which
    // run during super(). The stock resources are arrow wrappers that bind the
    // context as `this`, so the replacement must bind it too.
    this.helpers.getCommentParts = getCommentParts.bind(this);
  }
}

class InlineLabelTheme extends MarkdownTheme {
  getRenderContext(page) {
    return new InlineLabelContext(this, page, this.application.options);
  }
}

export function load(app) {
  // typedoc-plugin-markdown registers MarkdownTheme under the name "markdown"
  // while loading, defineTheme refuses a second registration of a name
  app.renderer.themes.delete('markdown');
  app.renderer.defineTheme('markdown', InlineLabelTheme);
}
