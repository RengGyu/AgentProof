/** Complete source text with normalized line endings. Evidence windows use
 * their own line-joined format, where a final empty segment is a real line. */
export function sourceFileLines(content: string): string[] {
    if (content === '') return [];
    const lines = content.split('\n');
    if (lines.at(-1) === '') lines.pop();
    return lines;
}
