import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  githubSlug,
  plainText,
  extractHeadings,
  generateToc,
  updateDocument,
} from '../src/toc.js';

const DOC = [
  '# Title',
  '',
  '<!-- toc -->',
  '<!-- /toc -->',
  '',
  '## Getting Started',
  '',
  'Some text.',
  '',
  '### Install',
  '',
  '## Usage',
  '',
  '#### Too Deep',
  '',
].join('\n');

test('generates a TOC with correct entries and anchors', () => {
  const toc = generateToc(DOC);
  assert.deepEqual(toc, [
    '- [Getting Started](#getting-started)',
    '  - [Install](#install)',
    '- [Usage](#usage)',
  ]);
});

test('default depth is H2-H3: H1 and H4 are excluded', () => {
  const toc = generateToc(DOC);
  assert.ok(!toc.some((l) => l.includes('Title')));
  assert.ok(!toc.some((l) => l.includes('Too Deep')));
});

test('custom depth range is honored', () => {
  const toc = generateToc(DOC, { minDepth: 1, maxDepth: 4 });
  assert.ok(toc[0].startsWith('- [Title](#title)'));
  assert.ok(toc.some((l) => l.includes('[Too Deep](#too-deep)')));
});

test('updates the document in place and leaves the rest untouched', () => {
  const { content, changed } = updateDocument(DOC);
  assert.equal(changed, true);
  const expected = [
    '# Title',
    '',
    '<!-- toc -->',
    '- [Getting Started](#getting-started)',
    '  - [Install](#install)',
    '- [Usage](#usage)',
    '<!-- /toc -->',
    '',
    '## Getting Started',
    '',
    'Some text.',
    '',
    '### Install',
    '',
    '## Usage',
    '',
    '#### Too Deep',
    '',
  ].join('\n');
  assert.equal(content, expected);
});

test('updating an up-to-date document reports no change', () => {
  const once = updateDocument(DOC).content;
  const twice = updateDocument(once);
  assert.equal(twice.changed, false);
  assert.equal(twice.content, once);
});

test('a stale TOC region is fully replaced', () => {
  const stale = DOC.replace('<!-- /toc -->', '- [Old](#old)\n<!-- /toc -->');
  const { content } = updateDocument(stale);
  assert.ok(!content.includes('[Old](#old)'));
  assert.ok(content.includes('[Usage](#usage)'));
});

test('duplicate headings get -1, -2 anchor suffixes', () => {
  const doc = ['## Setup', '', '## Setup', '', '## Setup', ''].join('\n');
  assert.deepEqual(generateToc(doc), [
    '- [Setup](#setup)',
    '- [Setup](#setup-1)',
    '- [Setup](#setup-2)',
  ]);
});

test('a literal "Setup 1" heading after duplicates slugs to setup-1-1', () => {
  const doc = ['## Setup', '', '## Setup', '', '## Setup 1', ''].join('\n');
  const toc = generateToc(doc);
  assert.equal(toc[2], '- [Setup 1](#setup-1-1)');
});

test('duplicates outside the listed depth still consume suffixes (GitHub behavior)', () => {
  const doc = ['# Setup', '', '## Setup', ''].join('\n');
  assert.deepEqual(generateToc(doc), ['- [Setup](#setup-1)']);
});

test('headings inside fenced code blocks are ignored', () => {
  const doc = [
    '## Real',
    '',
    '```md',
    '## Not A Heading',
    '```',
    '',
    '~~~',
    '### Also Not A Heading',
    '~~~',
    '',
    '## Also Real',
    '',
  ].join('\n');
  assert.deepEqual(generateToc(doc), [
    '- [Real](#real)',
    '- [Also Real](#also-real)',
  ]);
});

test('an unclosed fence swallows the rest of the document', () => {
  const doc = ['## Real', '', '```', '## Hidden', ''].join('\n');
  assert.deepEqual(generateToc(doc), ['- [Real](#real)']);
});

test('GitHub anchor rules: punctuation removed, spaces become hyphens', () => {
  assert.equal(githubSlug('Hello, World!'), 'hello-world');
  assert.equal(githubSlug("What's New in v2.0?"), 'whats-new-in-v20');
  assert.equal(githubSlug('C++ & C# Guide'), 'c--c-guide');
  assert.equal(githubSlug('snake_case stays'), 'snake_case-stays');
});

test('Japanese headings keep their characters in the anchor', () => {
  assert.equal(githubSlug('日本語 の見出し'), '日本語-の見出し');
  assert.equal(githubSlug('インストール手順'), 'インストール手順');
});

test('Vietnamese headings keep diacritics in the anchor', () => {
  assert.equal(githubSlug('Hướng dẫn cài đặt'), 'hướng-dẫn-cài-đặt');
  assert.equal(githubSlug('Mục lục'), 'mục-lục');
});

test('inline formatting is stripped for text and anchor', () => {
  assert.equal(plainText('**Bold** and `code`'), 'Bold and code');
  assert.equal(githubSlug('[Link Text](https://example.com)'), 'link-text');
  const doc = ['## **Bold** and `code`', ''].join('\n');
  assert.deepEqual(generateToc(doc), ['- [Bold and code](#bold-and-code)']);
});

test('closing ATX hashes are not part of the heading text', () => {
  const headings = extractHeadings(['## Closed Heading ##']);
  assert.equal(headings[0].text, 'Closed Heading');
});

test('# without a following space is not a heading', () => {
  const headings = extractHeadings(['#5 bolt', '#hashtag']);
  assert.equal(headings.length, 0);
});

test('missing markers raise a clear error', () => {
  assert.throws(() => updateDocument('## No markers here\n'), /markers not found/);
});
