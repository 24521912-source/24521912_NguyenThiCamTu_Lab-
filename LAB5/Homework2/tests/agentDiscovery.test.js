import {
  readFileSync,
} from 'node:fs';

import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  WEBMCP_TOOL_NAMES,
} from '../src/agent/webmcpRegistry.js';

const llmsText = readFileSync(
  new URL(
    '../public/llms.txt',
    import.meta.url,
  ),

  'utf8',
);

const robotsText = readFileSync(
  new URL(
    '../public/robots.txt',
    import.meta.url,
  ),

  'utf8',
);

describe('Agent discovery documents', () => {
  it('documents all three registered tools and no additional tool definitions', () => {
    const declaredNames =
      [...llmsText.matchAll(
        /^Tool: ([a-zA-Z0-9]+)\r?$/gm,
      )].map(
        (match) => match[1],
      );

    expect(declaredNames)
      .toEqual(WEBMCP_TOOL_NAMES);
  });

  it('documents actual API contracts and security policies', () => {
    expect(llmsText)
      .toContain('/api/v2/reels');

    expect(llmsText)
      .toContain(
        '/api/v2/reels/:id/telemetry',
      );

    expect(llmsText)
      .toContain(
        '/api/v2/reels/:id/timeline',
      );

    expect(llmsText)
      .toContain(
        '100 requests per 60-second',
      );

    expect(llmsText)
      .toContain(
        'requestUserInteraction',
      );

    expect(llmsText)
      .toContain(
        'There is no backend mutation endpoint.',
      );

    expect(llmsText)
      .toContain(
        'not an external language model',
      );

    expect(llmsText)
      .toContain(
        'synthetic demonstration data',
      );
  });

  it('defines a restrictive crawler policy', () => {
    expect(
      robotsText
        .trim()
        .split(/\r?\n/),
    ).toEqual([
      'User-agent: *',
      'Allow: /llms.txt$',
      'Allow: /robots.txt$',
      'Disallow: /',
    ]);
  });
});