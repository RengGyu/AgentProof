import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { containsSecretPattern, redactSecrets, redactSecretsPreservingLines, redactSourceSecretsPreservingLines as redactSource } from './redact';
import { buildPurposeSources } from './purpose-spec';
import { createPurposeCollector } from './purpose-evidence';
import { createPurposeRepository } from './purpose-repository';
import { createGitHubPurposeReader } from './purpose-github';
import type { PullRequestInput } from './types';

const maskSource = (text: string) => redactSource(text, 'src/cursor.py');
const endings = ['\n', '\r\n'];
it.each([
  'if.token: return-synthetic-value-8492',
  'if password: return-synthetic-value-8492',
  'while api_token: yield-synthetic-value-8492',
  'if password: return(synthetic-value-8492)',
])('retains generic-text protection at keyword boundaries: %s', source => {
  for (const redact of [redactSecrets, redactSecretsPreservingLines]) {
    expect(redact(source)).not.toContain('synthetic-value-8492');
    expect(redact(source)).toContain('[redacted]');
  }
});
const headers = [
  'while cursor.token:', 'if session.secret:', 'elif account.password:',
  'for item in response.tokens:', 'with client.token:', 'async with client.token:',
  'except errors.InvalidToken:', 'case access_token:',
];
it.each(['README.md', 'config.yaml', 'source.ts', 'source.py.txt'])('keeps non-Python source broad at the explicit path boundary: %s', path => {
  const text = 'if token: return(synthetic-value-8492)';
  expect(redactSource(text, path)).toBe(redactSecretsPreservingLines(text));
  expect(redactSource(text, path)).not.toContain('synthetic-value-8492');
});
it.each(['if.token: return-synthetic-value-8492', 'if password: return-synthetic-value-8492', 'while api_token: yield-synthetic-value-8492'])(
  'keeps invalid keyword syntax masked even at the Python-source boundary: %s', text => {
    expect(maskSource(text)).not.toContain('synthetic-value-8492');
  });
describe.each(endings)('source masking with line ending %j', newline => {
  it.each(headers)('preserves a suite header and the adjacent indented statement: %s', header => {
    const source = ['def consume():', `    ${header}`, '        if ready:', '            advance()'].join(newline);
    expect(maskSource(source)).toBe(source);
  });

  it.each([
    'if {password: "synthetic_fixture_value_8492"}:\n    pass',
    'while {api_token: "synthetic_fixture_value_8492"}:\n    pass',
    'if password: synthetic_fixture_value_8492',
    'if password: "synthetic_fixture_value_8492"',
    'while {api_token:\n    "synthetic_fixture_value_8492"}:\n    pass',
    'if ready: config = {password: "synthetic_fixture_value_8492"}',
  ])('does not exempt a mapping entry or ambiguous prose as a suite: %j', template => {
    const source = template.replaceAll('\n', newline);
    for (const redact of [redactSecrets, redactSecretsPreservingLines, maskSource]) {
      expect(redact(source)).not.toContain('synthetic_fixture_value_8492');
      expect(redact(source)).toContain('[redacted]');
    }
  });

  it.each([
    'while cursor.ready() and cursor.token:',
    'if {"enabled": ready} and session.token:',
    'if values[1:] and session.token:',
  ])('recognizes the suite colon only after balanced condition syntax: %s', header => {
    const source = [header, '    advance()'].join(newline);
    expect(maskSource(source)).toBe(source);
  });

  it('preserves an inline suite while independently masking its credential assignment', () => {
    const source = ['if session.token: password = "synthetic-private-value"', 'advance()'].join(newline);
    const expected = ['if session.token: [redacted]', 'advance()'].join(newline);
    expect(maskSource(source)).toBe(expected);
  });

  it('revisits the next line after a suite colon so an adjacent secret is not skipped', () => {
    const source = ['while session.token:', '    api_key = "synthetic-private-value"', '    advance()'].join(newline);
    expect(maskSource(source)).toBe(['while session.token:', '    [redacted]', '    advance()'].join(newline));
    expect(redactSecrets(source)).not.toContain('synthetic-private-value');
  });

  it.each([
    'password =\n    "synthetic-private-value"',
    'token:\n    synthetic-private-value',
    '"api_key":\n    "synthetic-private-value"',
    'namespace.secret\n=\n    synthetic-private-value',
    'if ready:\n    password =\n        "synthetic-private-value"',
    'while ready:\n    token:\n        synthetic-private-value',
    'if token := "synthetic-private-value":\n    advance()',
    'password = "if session.token: synthetic-private-value"',
  ])('retains broad masking of actual assignments, including cross-line values: %j', template => {
    const source = template.replaceAll('\n', newline);
    const masked = maskSource(source);
    expect(masked).not.toContain('synthetic-private-value');
    expect(redactSecrets(source)).not.toContain('synthetic-private-value');
    expect(redactSecretsPreservingLines(source)).not.toContain('synthetic-private-value');
    expect(masked.match(/\r\n|\r|\n/g) ?? []).toEqual(source.match(/\r\n|\r|\n/g) ?? []);
    expect(masked).toContain('[redacted]');
  });

  it('still masks identifiable formats inside normal control flow', () => {
    const credential = 'ghp_' + 'a'.repeat(36);
    const source = [`if account.token: use("${credential}")`, '    advance()'].join(newline);
    expect(maskSource(source)).toBe(['if account.token: use("[redacted]")', '    advance()'].join(newline));
    expect(containsSecretPattern(source)).toBe(true);
  });

  it('retains every line break of a multiline private key next to normal code', () => {
    const source = ['-----BEGIN PRIVATE KEY-----', 'synthetic-private-value', '-----END PRIVATE KEY-----',
      'while cursor.token:', '    if ready:', '        advance()'].join(newline);
    expect(maskSource(source)).toBe(['[redacted]', '', '',
      'while cursor.token:', '    if ready:', '        advance()'].join(newline));
    expect(containsSecretPattern(source)).toBe(true);
  });
});

const head = 'a'.repeat(40), base = 'b'.repeat(40);
const input = {
  title: 'Preserve the cursor loop', description: '', taskText: '',
  url: 'https://github.com/acme/queue/pull/1', repositoryPrivate: false,
  changedFiles: [{ path: 'src/cursor.py', status: 'modified' }], checks: [], logs: [],
  sourceProvenance: { version: 1, origin: 'github_snapshot', headSha: head, baseSha: base,
    evidenceCapturedAt: '2026-11-10T00:00:00Z', inputFingerprint: {
      version: 1, algorithm: 'sha256', value: 'c'.repeat(64), coverage: 'github_metadata',
    } },
} as PullRequestInput;
const source = ['password =', '    "synthetic-private-value"', 'while cursor.token:', '    if ready:', '        advance()'].join('\n');
const digest = (value: string) => createHash('sha256').update(value).digest('hex');

it('keeps generic author-source protection and consistent hashes even when prose resembles code', () => {
  const prose = ['if.token: return-synthetic-value-8492', 'if password: return-synthetic-value-8492',
    'while api_token: yield-synthetic-value-8492', 'api_key=synthetic-private-value'].join('\n\n');
  const sources = buildPurposeSources({ ...input, description: prose });
  const text = sources.spans.filter(s => s.kind === 'pr_body').map(s => s.text).join('\n');
  expect(text).toContain('[redacted]');
  expect(text).not.toContain('synthetic-value-8492');
  expect(text).not.toContain('synthetic-private-value');
  expect(sources.spans.every(s => digest(s.text) === s.textHash)).toBe(true);
});

it('masks the complete collector blob before slicing, preserving exact control-flow line coordinates', async () => {
  const collector = createPurposeCollector(input, async req => ({ path: req.path, revision: req.revision, content: source, complete: true }));
  const evidence = await collector.read({ path: 'src/cursor.py', side: 'head', startLine: 2, endLine: 5, clauseId: 'clause', reason: 'Inspect the loop' });
  const raw = source.split('\n').slice(1).join('\n');
  expect(evidence).toMatchObject({ revision: head, startLine: 2, endLine: 5,
    content: '\nwhile cursor.token:\n    if ready:\n        advance()', rawHash: digest(raw) });
  expect(evidence!.contentHash).toBe(digest(evidence!.content));
  expect(evidence!.content).not.toContain('synthetic-private-value');
});

it.each(['README.md', 'settings.yaml'])('keeps generic text broad in the actual collector for %s', async path => {
  for (const content of ['if password: return synthetic_fixture_value_8492', 'if.token: return-synthetic-value-8492']) {
    const value = { ...input, changedFiles: [{ path, status: 'modified' as const }] };
    const collector = createPurposeCollector(value, async req => ({ path: req.path, revision: req.revision, content, complete: true }));
    const evidence = await collector.read({ path, side: 'head', startLine: 1, endLine: 1, clauseId: 'clause', reason: 'Inspect supplied text' });
    expect(evidence!.content).toBe(redactSecretsPreservingLines(content));
    expect(evidence!.content).toContain('[redacted]');
    expect(evidence!.content).not.toBe(content);
  }
});

it('keeps the raw GitHub reader and collector aligned across a masked window boundary without network', async () => {
  const fetchFn: typeof fetch = async (_url, init) => (init?.headers as Record<string, string>).Accept === 'application/vnd.github+json'
    ? Response.json({ type: 'file', path: 'src/cursor.py', size: Buffer.byteLength(source), sha: 'c'.repeat(40) }) : new Response(source);
  const collector = createPurposeCollector(input, createGitHubPurposeReader(input, { fetchFn }));
  const evidence = await collector.read({ path: 'src/cursor.py', side: 'head', startLine: 2, endLine: 5, clauseId: 'clause', reason: 'Inspect the loop' });
  expect(evidence).toMatchObject({ revision: head, startLine: 2, endLine: 5,
    content: '\nwhile cursor.token:\n    if ready:\n        advance()', rawHash: digest(source.split('\n').slice(1).join('\n')) });
  expect(evidence!.contentHash).toBe(digest(evidence!.content));
});

it.each(['src/cursor.py', 'README.md', 'settings.yaml'])('keeps exact-revision masking at the path boundary for %s', async path => {
  const blobSha = createHash('sha1').update('blob ' + Buffer.byteLength(source) + '\0' + source).digest('hex');
  const entry = { path, blobSha, size: Buffer.byteLength(source), mode: '100644' as const };
  const value = { ...input, changedFiles: [{ path, status: 'modified' as const }] };
  const repo = await createPurposeRepository(value, {
    manifest: async (_side, revision) => ({ repository: 'acme/queue', revision, treeSha: 'd'.repeat(40), complete: true, entries: [entry] }),
    readBlob: async (_entry, revision) => ({ path: entry.path, revision, blobSha, content: source, bytesRead: entry.size, complete: true }),
  }, { signal: new AbortController().signal });
  try {
    const target = repo.initial().changed.find(t => t.side === 'head')!;
    const result = await repo.execute({ kind: 'inspect', targetId: target.id, clauseId: 'clause', view: 'source', startLine: 2, endLine: 5, cursor: 0, literal: '' });
    const expected = path.endsWith('.py') ? '\nwhile cursor.token:\n    if ready:\n        advance()'
      : redactSecretsPreservingLines(source).split('\n').slice(1).join('\n');
    expect(result.evidence[0]).toMatchObject({ revision: head, startLine: 2, endLine: 5,
      content: expected, rawHash: digest(source.split('\n').slice(1).join('\n')) });
    expect(result.evidence[0].content).not.toContain('synthetic-private-value');
    expect(result.evidence[0].contentHash).toBe(digest(result.evidence[0].content));
  } finally { repo.dispose(); }
});

describe('type-annotated assignments', () => {
  const value = 'synthetic-value-8492';
  it.each([
    ['a.py', `password: str = "${value}"`],
    ['a.py', `api_key: Optional[str] = '${value}'`],
    ['a.py', `def connect(host, password: str = "${value}", retries=3):`],
    ['a.ts', `const password: string = "${value}";`],
    ['a.ts', `private apiKey: string | undefined = "${value}";`],
    ['README.md', `token: string = ${value}`],
  ])('masks the value after the annotation in %s: %s', (path, text) => {
    for (const out of [redactSource(text, path), redactSecrets(text), redactSecretsPreservingLines(text)]) {
      expect(out).not.toContain(value);
      expect(out).toContain('[redacted]');
    }
  });
  it.each([
    ['a.ts', 'let branchToken: object | undefined'],
    ['a.ts', 'function f(token: string, limit = 3) {}'],
    ['a.ts', 'const check = (token: string) => token.length'],
    ['a.py', 'def f(token: str, limit: int = 3):'],
    ['a.py', 'if cursor.token == other:'],
  ])('does not extend the mask past an annotation without its own assignment in %s: %s', (path, text) => {
    expect(redactSource(text, path)).toBe(redactSourceBefore(text));
  });
  it('keeps line coordinates', () => {
    const text = ['first', `password: str = "${value}"`, 'last'].join('\n');
    expect(redactSource(text, 'a.py').split('\n')).toEqual(['first', '[redacted]', 'last']);
  });
});

describe('long single lines', () => {
  // Scanning one identifier run from each of its characters took seconds at 47 KB and minutes at this size.
  it('masks a secret after a 400 KB identifier run without rescanning the run', () => {
    const run = 'x'.repeat(400_000), secret = 'hunter2-' + 'value';
    const started = performance.now();
    const out = redactSource(`//${run}\nconst a = ${run};\npassword = "${secret}"\n`, 'src/bundle.min.js');
    expect(performance.now() - started).toBeLessThan(2000);
    expect(out).toBe(`//${run}\nconst a = ${run};\n[redacted]\n`);
    expect(redactSecretsPreservingLines(`${run}token=${secret}`)).toBe('[redacted]');
    // A run made only of secret words is still one name: looked up once, not once per word.
    const words = 'token'.repeat(40_000), again = performance.now();
    expect(redactSecrets(words)).toBe(words);
    expect(redactSecrets(`${words}="${secret}"`)).toBe('[redacted]');
    expect(performance.now() - again).toBeLessThan(2000);
  });
});

/** The pre-existing broad result for a line the annotation rule must leave alone. */
function redactSourceBefore(text: string): string {
  return text.replace(/["']?[A-Za-z0-9_.-]*(?:api[_-]?key|token|secret|password)[A-Za-z0-9_.-]*["']?\s*[:=]\s*(?:"[^"\r\n]*"|'[^'\r\n]*'|[^\s,;}\]]+)/gi, '[redacted]');
}
