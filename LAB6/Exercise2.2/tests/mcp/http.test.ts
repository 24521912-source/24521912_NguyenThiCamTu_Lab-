import { describe, expect, it } from 'vitest';
import { loadMcpHttpEndpoints } from '../../src/config/env.ts';
import { assertApprovedEndpoint } from '../../src/mcp/http/index.ts';
import { PolicyViolation } from '../../src/security/policy.ts';

describe('Streamable HTTP endpoint policy', () => {
  const approved = ['http://127.0.0.1:8931/mcp', 'https://mcp.example.edu/mcp'];

  it('accepts explicitly configured loopback or HTTPS endpoints', () => {
    expect(assertApprovedEndpoint('http://127.0.0.1:8931/mcp', approved).href).toBe(approved[0]);
    expect(assertApprovedEndpoint('https://mcp.example.edu/mcp', approved).href).toBe(approved[1]);
  });

  it.each(['http://mcp.example.edu/mcp', 'https://user:pw@mcp.example.edu/mcp', 'https://other.example/mcp', 'http://127.0.0.1:9999/mcp', 'nonsense'])(
    'rejects %s',
    (raw) => {
      expect(() => assertApprovedEndpoint(raw, approved)).toThrow(PolicyViolation);
    },
  );

  it('reads the explicit endpoint list from the environment', () => {
    expect(loadMcpHttpEndpoints({ MCP_HTTP_ENDPOINTS: ' https://mcp.example.edu/mcp , http://127.0.0.1:8931/mcp' })).toEqual(['https://mcp.example.edu/mcp', 'http://127.0.0.1:8931/mcp']);
    expect(loadMcpHttpEndpoints({})).toEqual([]);
  });
});
