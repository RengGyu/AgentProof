/** Secret-like name followed by ':' or '=' and any value: masks broadly; detection additionally checks the value.
 * The name is one whole identifier run that contains a secret word. It is tried once, from the start of the run, and
 * the word is looked up once: retrying from later characters or after each word made one long line (minified code)
 * cost quadratic time without finding anything new. */
const GENERIC_ASSIGNMENT = /["']?(?<![A-Za-z0-9_.-])(?=[A-Za-z0-9_.-]*?(?:api[_-]?key|token|secret|password))[A-Za-z0-9_.-]+["']?\s*[:=]\s*(?:"[^"\r\n]*"|'[^'\r\n]*'|[^\s,;}\]]+)/gi;
const SECRET_PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
  /https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9/_-]+/g,
  /\bAWS_SECRET_ACCESS_KEY\s*[:=]\s*["']?[A-Za-z0-9/+=]{20,}["']?/gi,
  /authorization\s*:\s*bearer\s+[A-Za-z0-9._~+/-]+=*/gi,
  /\bbearer\s+[A-Za-z0-9._~+/-]{8,}=*/gi,
  GENERIC_ASSIGNMENT,
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{20,}/g,
  /github_pat_[A-Za-z0-9_]{20,}/g,
  /\bsk-[A-Za-z0-9_-]{8,}/g,
  /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g
];

/** A bare name at the end of a Python suite header is not a key/value assignment.
 * Keep this source-only distinction separate from the narrower stored-prose detector.
 * Ambiguous prose and expressions remain masked; this is not a Python parser.
 * Quoted keys, equals/walrus assignments and credential formats still get masked. */
function suiteColonLength(text: string, match: RegExpExecArray): number {
  const prefix = /^[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*[ \t]*:/.exec(match[0]);
  if (!prefix || /^\s*=/.test(match[0].slice(prefix[0].length))) return 0;
  const lineStart = Math.max(text.lastIndexOf('\n', match.index - 1), text.lastIndexOf('\r', match.index - 1)) + 1;
  const before = text.slice(lineStart, match.index);
  if (!/^[ \t]*(?:(?:async[ \t]+)?(?:for|with)|if|elif|while|except|match|case)[ \t]+/.test(before + prefix[0])) return 0;
  // A mapping colon inside the condition, or a later colon in an inline suite,
  // must not be mistaken for the header's terminating colon.
  const brackets: string[] = [];
  const closing: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  let quote = '', escaped = false;
  for (const char of before) {
    if (quote) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === quote) quote = '';
    } else if (char === '"' || char === "'") quote = char;
    else if ('([{'.includes(char)) brackets.push(char);
    else if (closing[char]) { if (brackets.pop() !== closing[char]) return 0; }
    else if (char === '#' || char === ':' && !brackets.length) return 0;
  }
  if (quote || brackets.length || /\blambda\b/.test(before)) return 0;
  const tail = text.slice(match.index + prefix[0].length);
  let body = /^[ \t]*([^\r\n]*)/.exec(tail)![1];
  if (!body || body.startsWith('#')) {
    const next = /^[ \t]*(?:#[^\r\n]*)?(?:\r\n|\r|\n)(?:[ \t]*(?:#[^\r\n]*)?(?:\r\n|\r|\n))*([ \t]+)([^\r\n]*)/.exec(tail);
    if (!next || next[1].length <= /^[ \t]*/.exec(before)![0].length) return 0;
    body = next[2];
  }
  // A bare value after "if password:" is ambiguous prose, not sufficient proof
  // of a suite. Require an identifiable statement/call/assignment body instead.
  const codeBody = /^(?:(?:pass|break|continue)[ \t]*(?:$|#|;)|(?:return|raise|yield|assert|del|import|from|global|nonlocal|await)(?:[ \t]+|$)|(?:if|elif|while|for|with|match|case|def|class|async)[ \t]+[^\r\n]+:|(?:try|finally|else)[ \t]*:|except(?:[ \t]+[^\r\n]+)?[ \t]*:|[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*[ \t]*(?:\(|=(?!=)|:=))/;
  return codeBody.test(body) ? prefix[0].length : 0;
}

/** The rest of a type annotation, then a single '=' (not ==, <=, =>) and its value. */
const ANNOTATED_VALUE = /^[\w.\[\]<>|&?"' \t]{0,80}(?<![=!<>])=(?![=>])[ \t]*(?:"[^"\r\n]*"|'[^'\r\n]*'|[^\s,;}\]]+)/;

function maskAssignments(text: string, replacement: (match: string) => string, sourceCode: boolean): string {
  // A Python walrus still assigns a value; consume ':=' together rather than
  // masking only the '=' and leaving its credential value behind.
  const [name, value] = GENERIC_ASSIGNMENT.source.split('\\s*[:=]\\s*');
  const source = `(${name}\\s*(?::=|[:=])\\s*)${value}`;
  const pattern = new RegExp(source, GENERIC_ASSIGNMENT.flags);
  const nested = new RegExp(`^(?:${source})`, 'i');
  let result = '', cursor = 0, match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    const suite = sourceCode ? suiteColonLength(text, match) : 0;
    if (suite) {
      // Do not consume the supposed value: it may itself start a real assignment
      // in an inline suite or on the next line.
      pattern.lastIndex = match.index + suite;
      continue;
    }
    // A broad prose match can consume the *name* of the next credential as its
    // apparent value. Mask the overlapping assignment too, without losing it.
    let end = pattern.lastIndex, valueStart = match.index + match[1].length;
    while (valueStart < end) {
      const next = nested.exec(text.slice(valueStart));
      if (!next) break;
      end = Math.max(end, valueStart + next[0].length);
      valueStart += next[1].length;
    }
    // "password: str = ..." puts a type between the name and its value. The match
    // above stops at the type, so mask the value assigned on the same line too.
    if (match[1].trimEnd().endsWith(':')) end += ANNOTATED_VALUE.exec(text.slice(end))?.[0].length ?? 0;
    result += text.slice(cursor, match.index) + replacement(text.slice(match.index, end));
    cursor = pattern.lastIndex = end;
  }
  return result + text.slice(cursor);
}

function maskSecrets(input: string, preserveLines: boolean, sourceCode = false): string {
  const replacement = (match: string) => '[redacted]' + (preserveLines ? (match.match(/\r\n|\r|\n/g) ?? []).join('') : '');
  return SECRET_PATTERNS.reduce((text, pattern) => pattern === GENERIC_ASSIGNMENT
    ? maskAssignments(text, replacement, sourceCode) : text.replace(pattern, replacement), input);
}

export function redactSecrets(input: string): string {
  return maskSecrets(input, false);
}

/** For exact file-line navigation: masking a multiline secret must not move later lines. */
export function redactSecretsPreservingLines(input: string): string {
  return maskSecrets(input, true);
}

/** Server-owned exact-revision source only. General PR/issue/requirement prose
 * must keep using the broad maskers above, even when it resembles Python code. */
export function redactSourceSecretsPreservingLines(input: string, path: string): string {
  return maskSecrets(input, true, /\.pyi?$/i.test(path));
}

/** Masking above stays deliberately broad for collected source. Detection (the gate for stored prose) checks:
 * every identifiable credential format, plus a name=value assignment for secret-like names only when the value
 * itself looks like a literal credential. Structural values, types, paths, plain URLs, numbers, calls and code
 * references are notation, not credentials. Short or prose-like secrets are a known detection limit. */
const CREDENTIAL_FORMATS = SECRET_PATTERNS.filter((pattern) => pattern !== GENERIC_ASSIGNMENT).map((pattern) => ({ source: pattern.source, flags: pattern.flags.replace("g", "") }));
// Same name/separator/value shape as GENERIC_ASSIGNMENT, with the value captured for inspection.
const ASSIGNMENT = GENERIC_ASSIGNMENT.source.replace("(?:\"[^\"", "(\"[^\"");
const TYPE_WORDS = /^(?:none|null|nil|true|false|undefined|optional|str|string|int|integer|float|number|bool|boolean|list|dict|tuple|set|frozenset|bytes|object|any|unknown|secretstr|secretbytes|path|pathlike)$/i;

function credentialLikeValue(raw: string): boolean {
  const value = raw.replace(/^\\?["']|\\?["']$/g, "");
  if (value.length < 6 || /\s/.test(value)) return false;
  if (TYPE_WORDS.test(value)) return false;
  if (/^[\[{(<]/.test(value) || /[[(]/.test(value)) return false; // structures, generics and calls
  if (/^(?:\.{0,2}\/|~\/)/.test(value)) return false; // paths
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) return /^[a-z][a-z0-9+.-]*:\/\/[^/@\s]+:[^/@\s]+@/i.test(value); // URLs only with userinfo
  if (/^[0-9][0-9_.,]*$/.test(value)) return false; // numbers
  if (/^[A-Za-z_][A-Za-z_]*(?:\.[A-Za-z_][A-Za-z_]*)+$/.test(value)) return false; // dotted code references without digits
  return true;
}

export function containsSecretPattern(input: string): boolean {
  // Fresh expressions per call: no shared lastIndex state across calls or orders.
  if (CREDENTIAL_FORMATS.some(({ source, flags }) => new RegExp(source, flags).test(input))) return true;
  for (const match of input.matchAll(new RegExp(ASSIGNMENT, "gi"))) if (credentialLikeValue(match[1])) return true;
  return false;
}

export function compactText(input: string, maxLength = 1400): string {
  const clean = redactSecrets(input.trim().replace(/\r\n/g, "\n"));

  if (clean.length <= maxLength) {
    return clean;
  }

  return `${clean.slice(0, maxLength - 80).trim()}\n...[truncated for privacy and token control]`;
}
