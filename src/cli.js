#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { updateDocument, summarizeDiff } from './toc.js';

const VERSION = '0.1.0';

const HELP = `md-toc ${VERSION} — generate and refresh a Markdown table of contents
between <!-- toc --> and <!-- /toc --> markers, with GitHub-style anchors
(CJK and Vietnamese headings included). Zero dependencies.

Usage:
  md-toc [options] <file.md> [more files ...]

Options:
  --min-depth N   Shallowest heading level to list (default 2)
  --max-depth N   Deepest heading level to list (default 3)
  --check         Write nothing; exit 1 and print a summary diff for
                  every file whose TOC is out of date (CI gate)
  --stdout        Print the updated document instead of writing the file
  -h, --help      Show this help
  -v, --version   Show version

Anchors follow GitHub's rules: lowercase, punctuation removed, spaces
become hyphens, duplicate headings get -1, -2, ... suffixes. Headings
inside fenced code blocks are ignored.
`;

function parseArgs(argv) {
  const opts = { files: [], check: false, stdout: false, minDepth: 2, maxDepth: 3 };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--check') opts.check = true;
    else if (arg === '--stdout') opts.stdout = true;
    else if (arg === '--min-depth') opts.minDepth = Number(argv[++i]);
    else if (arg === '--max-depth') opts.maxDepth = Number(argv[++i]);
    else if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '-v' || arg === '--version') opts.version = true;
    else if (arg.startsWith('-')) throw new Error(`unknown option: ${arg}`);
    else opts.files.push(arg);
  }
  if (!Number.isInteger(opts.minDepth) || opts.minDepth < 1 || opts.minDepth > 6) {
    throw new Error('--min-depth must be an integer 1..6');
  }
  if (!Number.isInteger(opts.maxDepth) || opts.maxDepth < 1 || opts.maxDepth > 6) {
    throw new Error('--max-depth must be an integer 1..6');
  }
  if (opts.maxDepth < opts.minDepth) {
    throw new Error('--max-depth must be >= --min-depth');
  }
  return opts;
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`md-toc: ${err.message}`);
    process.exit(2);
  }
  if (opts.help) {
    console.log(HELP);
    return;
  }
  if (opts.version) {
    console.log(VERSION);
    return;
  }
  if (opts.files.length === 0) {
    console.error('md-toc: no input files\n\n' + HELP);
    process.exit(2);
  }

  let exitCode = 0;
  for (const file of opts.files) {
    let original;
    try {
      original = readFileSync(file, 'utf8');
    } catch (err) {
      console.error(`md-toc: cannot read ${file}: ${err.message}`);
      exitCode = 2;
      continue;
    }
    let result;
    try {
      result = updateDocument(original, opts);
    } catch (err) {
      console.error(`md-toc: ${file}: ${err.message}`);
      exitCode = 2;
      continue;
    }

    if (opts.check) {
      if (result.changed) {
        exitCode = 1;
        console.error(`${file}: table of contents is out of date`);
        const { removed, added } = summarizeDiff(result.oldTocLines, result.tocLines);
        for (const l of removed) console.error(`  - ${l}`);
        for (const l of added) console.error(`  + ${l}`);
      } else {
        console.log(`${file}: table of contents is up to date`);
      }
    } else if (opts.stdout) {
      process.stdout.write(result.content);
    } else if (result.changed) {
      writeFileSync(file, result.content);
      console.log(`${file}: table of contents updated`);
    } else {
      console.log(`${file}: table of contents already up to date`);
    }
  }
  process.exit(exitCode);
}

main();
