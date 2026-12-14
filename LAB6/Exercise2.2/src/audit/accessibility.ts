/** Roles that need an accessible name to be usable by assistive technology. */
const ROLES_NEEDING_NAME = new Set([
  'button', 'link', 'textbox', 'searchbox', 'checkbox', 'radio', 'combobox', 'switch', 'menuitem', 'tab', 'slider', 'spinbutton',
]);

export interface A11yFinding {
  ref: string | undefined;
  role: string;
  issue: 'missing-accessible-name' | 'clickable-without-role';
  line: string;
}

/** Returns the YAML accessibility tree from a Playwright MCP browser_snapshot response. */
export function extractSnapshotYaml(responseText: string): string {
  const match = /```yaml\n([\s\S]*?)```/.exec(responseText.replace(/\r\n/g, '\n'));
  return match?.[1] ?? '';
}

/**
 * Flags missing accessible names and clickable generic elements in an ARIA snapshot.
 * This is a focused heuristic over snapshot evidence, not a full WCAG audit.
 */
export function auditSnapshot(responseText: string): A11yFinding[] {
  const findings: A11yFinding[] = [];
  for (const raw of extractSnapshotYaml(responseText).split('\n')) {
    const match = /^\s*- ([a-z]+)(?: "((?:[^"\\]|\\.)*)")?(.*)$/.exec(raw);
    if (!match) continue;
    const [, role = '', name, rest = ''] = match;
    const ref = /\[ref=([^\]]+)\]/.exec(rest)?.[1];
    const line = raw.trim();
    if (ROLES_NEEDING_NAME.has(role) && !name?.trim()) {
      findings.push({ ref, role, issue: 'missing-accessible-name', line });
    } else if (role === 'generic' && rest.includes('[cursor=pointer]')) {
      findings.push({ ref, role, issue: 'clickable-without-role', line });
    }
  }
  return findings;
}
