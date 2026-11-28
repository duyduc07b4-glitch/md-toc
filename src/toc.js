// md-toc core — scan Markdown headings, build a table of contents with
// GitHub-style anchors, and insert/refresh it between <!-- toc --> markers.
// Zero dependencies; pure string processing.

const TOC_OPEN = /^\s*<!--\s*toc\s*-->\s*$/i;
const TOC_CLOSE = /^\s*<!--\s*\/toc\s*-->\s*$/i;

/**
 * Reduce inline Markdown to the plain text GitHub would render for a
 * heading: links/images collapse to their text, HTML tags vanish, and
 * code/emphasis markers are dropped. Underscores inside words survive
 * (snake_case renders literally).
 */
export function plainText(markdown) {
  let s = String(markdown);
  s = s.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1'); // image -> alt text
  s = s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1'); // inline link -> text
  s = s.replace(/\[([^\]]*)\]\[[^\]]*\]/g, '$1'); // reference link -> text
  s = s.replace(/<[^>]*>/g, ''); // HTML tags
  s = s.replace(/`+/g, ''); // code ticks
  s = s.replace(/\*\*/g, '').replace(/__/g, ''); // strong markers
  s = s.replace(/\*/g, ''); // emphasis asterisks
  s = s.replace(/~~/g, ''); // strikethrough
  return s.trim();
}

/**
 * GitHub's anchor slug for one heading: lowercase, drop everything that is
 * not a letter, mark, number, connector punctuation (underscore), hyphen
 * or space, then turn each space into a hyphen. Japanese kana/kanji and
 * Vietnamese diacritics are letters/marks, so they survive — exactly the
 * way GitHub treats them.
 */
export function githubSlug(text) {
  return plainText(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '')
    .replace(/ /g, '-');
}

/** Stateful slugger that reproduces GitHub's duplicate-heading suffixes. */
export class Slugger {
  constructor() {
    this.occurrences = new Map();
  }

  slug(text) {
    const base = githubSlug(text);
    let result = base;
    if (this.occurrences.has(result)) {
      let n = this.occurrences.get(base) ?? 0;
      do {
        n += 1;
        result = `${base}-${n}`;
      } while (this.occurrences.has(result));
      this.occurrences.set(base, n);
    }
    this.occurrences.set(result, 0);
    return result;
  }
}

/**
 * Extract ATX headings from an array of lines. Headings inside fenced
 * code blocks (``` or ~~~) and inside the TOC marker region are skipped.
 * Returns [{ depth, text, line }] with raw (un-slugged) text.
 */
export function extractHeadings(lines) {
  const headings = [];
  let fence = null;
  let inToc = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fenceMatch = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (fence) {
      if (
        fenceMatch &&
        fenceMatch[1][0] === fence.char &&
        fenceMatch[1].length >= fence.len
      ) {
        fence = null;
      }
      continue;
    }
    if (fenceMatch) {
      fence = { char: fenceMatch[1][0], len: fenceMatch[1].length };
      continue;
    }
    if (TOC_OPEN.test(line)) {
      inToc = true;
      continue;
    }
    if (TOC_CLOSE.test(line)) {
      inToc = false;
      continue;
    }
    if (inToc) continue;
    const m = line.match(/^ {0,3}(#{1,6})(?:[ \t]+(.*))?$/);
    if (m) {
      const text = (m[2] ?? '').replace(/[ \t]+#+[ \t]*$/, '').trim();
      if (text) headings.push({ depth: m[1].length, text, line: i });
    }
  }
  return headings;
}

/**
 * Build the TOC list lines for the given headings. Anchors are assigned
 * over ALL headings (GitHub numbers duplicates across the whole document,
 * including headings outside the TOC depth range), then only headings in
 * [minDepth, maxDepth] are listed.
 */
export function buildTocLines(headings, options = {}) {
  const minDepth = options.minDepth ?? 2;
  const maxDepth = options.maxDepth ?? 3;
  const slugger = new Slugger();
  const out = [];
  for (const h of headings) {
    const anchor = slugger.slug(h.text);
    if (h.depth < minDepth || h.depth > maxDepth) continue;
    const indent = '  '.repeat(h.depth - minDepth);
    out.push(`${indent}- [${plainText(h.text)}](#${anchor})`);
  }
  return out;
}

export function generateToc(content, options = {}) {
  const lines = String(content).split('\n');
  return buildTocLines(extractHeadings(lines), options);
}

/** Locate the marker pair in a lines array; returns { open, close } or null. */
export function findMarkers(lines) {
  let open = -1;
  let close = -1;
  for (let i = 0; i < lines.length; i++) {
    if (open === -1 && TOC_OPEN.test(lines[i])) open = i;
    else if (open !== -1 && TOC_CLOSE.test(lines[i])) {
      close = i;
      break;
    }
  }
  if (open === -1 || close === -1) return null;
  return { open, close };
}

/**
 * Return the document with the region between the TOC markers replaced by
 * a freshly generated TOC. Everything outside the markers is preserved.
 * Throws if the marker pair is missing.
 * Result: { content, changed, tocLines, oldTocLines }
 */
export function updateDocument(content, options = {}) {
  const text = String(content);
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r\n|\n/);
  const markers = findMarkers(lines);
  if (!markers) {
    throw new Error(
      'TOC markers not found — add <!-- toc --> and <!-- /toc --> lines where the table of contents should live'
    );
  }
  const tocLines = buildTocLines(extractHeadings(lines), options);
  const oldTocLines = lines.slice(markers.open + 1, markers.close);
  const next = [
    ...lines.slice(0, markers.open + 1),
    ...tocLines,
    ...lines.slice(markers.close),
  ];
  const newContent = next.join(eol);
  return { content: newContent, changed: newContent !== text, tocLines, oldTocLines };
}

/** Compact summary of the difference between an old and a new TOC block. */
export function summarizeDiff(oldLines, newLines) {
  const removed = oldLines.filter((l) => !newLines.includes(l));
  const added = newLines.filter((l) => !oldLines.includes(l));
  return { removed, added };
}
