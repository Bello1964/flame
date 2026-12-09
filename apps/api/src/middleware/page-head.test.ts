import { describe, expect, it } from 'vitest';
import { clip, renderHead } from './page-head.js';

describe('renderHead', () => {
  it('escapes text so a title or description can never break out of the head', () => {
    const html = renderHead(
      {
        title: 'A "quoted" <title> & more',
        description: "It's </script><script>alert(1)</script>",
        canonicalPath: '/methodology/editions/x',
        breadcrumbs: [{ name: '</script><script>alert(1)</script>', path: '/' }],
      },
      'https://flameops.app',
    );
    expect(html).toContain('<title>A &quot;quoted&quot; &lt;title&gt; &amp; more</title>');
    expect(html).toContain(
      'content="It&#39;s &lt;/script&gt;&lt;script&gt;alert(1)&lt;/script&gt;"',
    );
    expect(html).not.toContain('<script>alert(1)');
    expect(html).toContain('\\u003c/script>\\u003cscript>alert(1)\\u003c/script>');
  });
});

describe('clip', () => {
  it('keeps short text and shortens long text on a word boundary, with an ellipsis', () => {
    expect(clip('Short  summary.\n')).toBe('Short summary.');
    const long = 'word '.repeat(60);
    const clipped = clip(long);
    expect(clipped.length).toBeLessThanOrEqual(160);
    expect(clipped.endsWith('word…')).toBe(true);
  });
});
