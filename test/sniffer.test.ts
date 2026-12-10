import { describe, expect, it } from 'vitest';
import { collectPageResources } from '../src/content/sniffer';

describe('collectPageResources', () => {
  it('extracts images, videos, documents, background images and skips 1x1 pixels and duplicates', () => {
    document.body.innerHTML = `
      <img src="https://cdn.example.com/photo1.jpg" width="800" height="600" />
      <img src="https://cdn.example.com/photo1.jpg" />
      <img src="https://cdn.example.com/pixel.gif" width="1" height="1" />
      <img data-src="https://cdn.example.com/lazy-diagram.png" />
      <picture>
        <source srcset="https://cdn.example.com/hero@2x.webp 2x, https://cdn.example.com/hero@1x.webp 1x" />
      </picture>
      <div style="background-image: url('https://cdn.example.com/banner-bg.png')"></div>
      <video poster="https://cdn.example.com/poster.jpg">
        <source src="https://cdn.example.com/lecture.mp4" type="video/mp4" />
      </video>
      <a href="https://arxiv.org/pdf/2501.00001.pdf">Paper PDF</a>
      <a href="https://example.com/slides.pptx">Slides</a>
      <a href="https://example.com/about.html">Ignored HTML Page</a>
    `;

    const items = collectPageResources(document, window);
    const urls = items.map((i) => i.url);

    expect(urls).toContain('https://cdn.example.com/photo1.jpg');
    expect(urls).toContain('https://cdn.example.com/lazy-diagram.png');
    expect(urls).toContain('https://cdn.example.com/hero@2x.webp');
    expect(urls).toContain('https://cdn.example.com/banner-bg.png');
    expect(urls).toContain('https://cdn.example.com/lecture.mp4');
    expect(urls).toContain('https://arxiv.org/pdf/2501.00001.pdf');
    expect(urls).toContain('https://example.com/slides.pptx');

    expect(urls).not.toContain('https://cdn.example.com/pixel.gif');
    expect(urls).not.toContain('https://example.com/about.html');

    // Deduplicated photo1.jpg
    expect(urls.filter((u) => u === 'https://cdn.example.com/photo1.jpg')).toHaveLength(1);

    const pdf = items.find((i) => i.url.endsWith('.pdf'));
    expect(pdf?.category).toBe('document');

    const video = items.find((i) => i.url.endsWith('.mp4'));
    expect(video?.category).toBe('video');
  });
});
