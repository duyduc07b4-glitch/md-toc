---
name: md-toc
description: Generate and refresh the table of contents of a Markdown file between toc marker comments, with anchors computed exactly the way GitHub computes them, including duplicate-heading suffixes, punctuation stripping and Japanese or Vietnamese headings. Use when a README or doc has a hand-maintained table of contents that may have drifted, or as a CI gate that fails when it has. Never use it on files without the marker comments, for Setext underline-style headings, or to generate a table of contents outside the marked block.
---

# md-toc

`md-toc` owns one block of a Markdown document — the table of
contents between `<!-- toc -->` and `<!-- /toc -->` marker
comments — and regenerates it from the actual headings, with
anchors computed exactly the way GitHub computes them. It
handles the cases hand-written TOCs get wrong: duplicate
headings receive `-1`, `-2`, … suffixes counted across the
whole document, punctuation is stripped (`What's New in v2.0?`
becomes `#whats-new-in-v20`), Japanese and Vietnamese headings
keep their characters, headings inside fenced code blocks are
ignored, and inline formatting is reduced to its rendered text.

Requires Node.js ≥ 18. Zero dependencies, fully offline. Not on
npm — run it in place from a clone of the repository (the
`npx md-toc` form in the README only works once the package is
published; from a clone use the `node src/cli.js` form below).

## When to use

- Refreshing the table of contents of a README or guide after
  headings were added, renamed or reordered.
- Gating documentation changes in CI — `--check` writes
  nothing, prints a summary diff for each stale file and
  exits 1 if any file is out of date.
- Previewing the regenerated document without touching the
  file, with `--stdout`.
- Limiting the listed heading levels with `--min-depth` and
  `--max-depth` (defaults 2 and 3).

## When NOT to use

- Files without the marker comments — md-toc never inserts a
  TOC block on its own; a file missing the markers is an
  error (exit 2), not something it repairs.
- Setext (underline-style) headings — only ATX headings
  (`#` … `######`) are scanned.
- Anchors for renderers other than GitHub — the slug rules
  implemented are GitHub's; other Markdown hosts may differ.

## Commands

Run from the repository clone:

```bash
node src/cli.js README.md                       # regenerate the TOC in place
node src/cli.js --check README.md docs/*.md     # CI gate; exit 1 with a diff for stale files
node src/cli.js --stdout notes.md               # print the updated document, write nothing
node src/cli.js --min-depth 1 --max-depth 4 README.md
node src/cli.js -h                              # help
node src/cli.js -v                              # version (0.1.0)
```

The document must contain the markers on their own lines:

```md
<!-- toc -->
<!-- /toc -->
```

Exit codes, verified below: `0` success, or everything up to
date under `--check`; `1` a `--check` found a stale TOC;
`2` usage error, unreadable file, or missing markers.

## Verified behavior (smoke-tested 30/11/2026, fictional data)

- Updating a fictional guide in place regenerated the block
  between the markers and exited 0: two identical `Usage`
  headings produced `#usage` and `#usage-1`, a Japanese
  heading kept its characters (`#日本語-の見出し`), the
  heading `What's New in v2.0?` became `#whats-new-in-v20`,
  and a heading inside a fenced code block was ignored.
- `--check` on the freshly updated file reported it up to
  date and exited 0; after one heading was renamed it printed
  the removed and added TOC lines and exited 1.
- `--stdout --max-depth 2` printed the document with the H3
  heading omitted from the TOC and left the file on disk
  unchanged.
- A file without markers and a nonexistent file both exited
  2 with a clear error message on stderr.
- Library calls verified: `githubSlug("What's New in v2.0?")`
  returned `whats-new-in-v20`, and `updateDocument` returned
  the regenerated content with `changed: true`.

## Library use

```js
import { updateDocument, githubSlug } from './src/toc.js';

githubSlug("What's New in v2.0?");   // 'whats-new-in-v20'
const result = updateDocument(markdownText, { minDepth: 2, maxDepth: 3 });
// result.content — the document with a regenerated TOC
// result.changed — whether the TOC block differed
```

## Limitations

Honest list:

- Only the marked block is managed; everything outside the
  markers is left byte for byte as it was, and a document
  without markers is an error.
- Only ATX headings are scanned — Setext headings never
  appear in the TOC.
- Anchors follow GitHub's rules only; a different Markdown
  host may compute different slugs for the same heading.
