import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLI = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'cli.js');

function runCli(args) {
  return spawnSync('node', [CLI, ...args], { encoding: 'utf8' });
}

function tempDoc(content) {
  const dir = mkdtempSync(join(tmpdir(), 'md-toc-'));
  const file = join(dir, 'doc.md');
  writeFileSync(file, content);
  return { dir, file };
}

const STALE = [
  '# Guide',
  '',
  '<!-- toc -->',
  '- [Wrong](#wrong)',
  '<!-- /toc -->',
  '',
  '## Alpha',
  '',
  '## Beta',
  '',
].join('\n');

test('CLI updates a file in place', () => {
  const { dir, file } = tempDoc(STALE);
  try {
    const res = runCli([file]);
    assert.equal(res.status, 0, res.stderr);
    const out = readFileSync(file, 'utf8');
    assert.ok(out.includes('- [Alpha](#alpha)'));
    assert.ok(out.includes('- [Beta](#beta)'));
    assert.ok(!out.includes('[Wrong](#wrong)'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI --check exits 1 with a summary diff when the TOC is stale', () => {
  const { dir, file } = tempDoc(STALE);
  try {
    const res = runCli(['--check', file]);
    assert.equal(res.status, 1);
    assert.match(res.stderr, /out of date/);
    assert.match(res.stderr, /- - \[Wrong\]\(#wrong\)/);
    assert.match(res.stderr, /\+ - \[Alpha\]\(#alpha\)/);
    // --check must not modify the file
    assert.equal(readFileSync(file, 'utf8'), STALE);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI --check exits 0 when the TOC is fresh', () => {
  const { dir, file } = tempDoc(STALE);
  try {
    runCli([file]);
    const res = runCli(['--check', file]);
    assert.equal(res.status, 0, res.stderr);
    assert.match(res.stdout, /up to date/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI --stdout prints without writing', () => {
  const { dir, file } = tempDoc(STALE);
  try {
    const res = runCli(['--stdout', file]);
    assert.equal(res.status, 0, res.stderr);
    assert.ok(res.stdout.includes('- [Alpha](#alpha)'));
    assert.equal(readFileSync(file, 'utf8'), STALE);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI honors --min-depth/--max-depth', () => {
  const { dir, file } = tempDoc(STALE);
  try {
    const res = runCli(['--stdout', '--min-depth', '1', file]);
    assert.equal(res.status, 0, res.stderr);
    assert.ok(res.stdout.includes('- [Guide](#guide)'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI fails cleanly when markers are missing', () => {
  const { dir, file } = tempDoc('## No markers\n');
  try {
    const res = runCli([file]);
    assert.equal(res.status, 2);
    assert.match(res.stderr, /markers not found/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('CLI --version and --help work', () => {
  const v = execFileSync('node', [CLI, '--version'], { encoding: 'utf8' });
  assert.match(v, /^0\.1\.0/);
  const h = execFileSync('node', [CLI, '--help'], { encoding: 'utf8' });
  assert.match(h, /--check/);
});
