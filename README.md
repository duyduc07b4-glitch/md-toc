# md-toc

**Generate and refresh a Markdown table of contents between `<!-- toc -->` markers — with GitHub-accurate anchors.**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
![Node](https://img.shields.io/badge/node-%3E%3D18-brightgreen)
![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)

Every long README drifts: someone renames a heading, the hand-written table of contents quietly points at anchors that no longer exist, and nobody notices until a reader clicks a dead link. `md-toc` owns that block for you. Put two marker comments in your document and the list between them is regenerated from the actual headings — with anchors computed exactly the way GitHub computes them, including the tricky cases:

- **Duplicate headings** get `-1`, `-2`, … suffixes, counted across the whole document just like GitHub does (an H1 can consume the bare slug of a later H2).
- **Punctuation** is stripped and spaces become hyphens: `What's New in v2.0?` → `#whats-new-in-v20`.
- **Japanese and Vietnamese headings** keep their characters: `日本語 の見出し` → `#日本語-の見出し`, `Hướng dẫn cài đặt` → `#hướng-dẫn-cài-đặt`.
- **Headings inside fenced code blocks** (``` or ~~~) are ignored, so your Markdown examples don't leak into the TOC.
- **Inline formatting** (`**bold**`, `` `code` ``, links) is reduced to its rendered text for both the label and the anchor.

Zero dependencies, plain Node.js ≥ 18.

## Quick start

Add the markers to your Markdown file:

```md
# My Project

<!-- toc -->
<!-- /toc -->

## Getting Started
### Install
## Usage
```

Then run:

```sh
npx md-toc README.md
# README.md: table of contents updated
```

The file now contains:

```md
<!-- toc -->
- [Getting Started](#getting-started)
  - [Install](#install)
- [Usage](#usage)
<!-- /toc -->
```

## CI gate

Fail the build when the TOC drifts from the headings:

```sh
npx md-toc --check README.md docs/*.md
# docs/guide.md: table of contents is out of date
#   - - [Wrong](#wrong)
#   + - [Alpha](#alpha)
```

`--check` writes nothing, prints a summary diff (lines removed / lines added) for each stale file, and exits 1 if any file is out of date.

## Usage

```
md-toc [options] <file.md> [more files ...]
```

| Option | Meaning |
|---|---|
| `--min-depth N` | Shallowest heading level to list (default `2`) |
| `--max-depth N` | Deepest heading level to list (default `3`) |
| `--check` | Write nothing; exit 1 with a summary diff for stale files |
| `--stdout` | Print the updated document instead of writing the file |
| `-h, --help` | Show help |
| `-v, --version` | Show version |

Exit codes: `0` success / everything up to date, `1` a `--check` found a stale TOC, `2` usage error, unreadable file, or missing markers.

## Anchor rules (GitHub-compatible)

For each heading, the anchor is the rendered heading text, lowercased, with every character that is not a letter, mark, number, underscore, hyphen or space removed, and each space replaced by a hyphen. Duplicate anchors are disambiguated with numeric suffixes in document order. Only ATX headings (`#` … `######`) are scanned; Setext (underline-style) headings are not supported.

## License

MIT — see [LICENSE](LICENSE).
