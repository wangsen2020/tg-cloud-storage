// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { renderSafeMarkdown } from '../src/options/utils/markdown';

describe('renderSafeMarkdown', () => {
  it('renders GFM headings, tables, code blocks, and strips unsafe scripts', () => {
    const md = `# TG Cloud Guide

| Format | Support |
| --- | --- |
| Markdown | Full |

\`\`\`ts
const x = 1;
\`\`\`

<script>alert('xss')</script>
`;

    const html = renderSafeMarkdown(md);
    expect(html).toContain('<h1>TG Cloud Guide</h1>');
    expect(html).toContain('<table>');
    expect(html).toContain('<td>Markdown</td>');
    expect(html).toContain('<pre><code');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain("alert('xss')");
  });
});
