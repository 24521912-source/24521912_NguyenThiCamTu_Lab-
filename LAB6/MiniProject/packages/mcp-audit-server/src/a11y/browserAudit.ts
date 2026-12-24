import { setTimeout as setTimeoutPromise } from 'node:timers/promises';
import { chromium, errors, type Browser, type Page } from 'playwright';
import type * as z from 'zod';
import type { a11yViolationSchema, auditReportSchema } from '../mcp/contracts.ts';
import { assertAllowedUrl, startOriginGate } from '../security/allowedOrigins.ts';
import { ToolFailure } from '../security/projectRoot.ts';

type Violation = z.infer<typeof a11yViolationSchema>;
export type AuditReport = z.infer<typeof auditReportSchema>;

export interface AuditTimeouts {
  navigationMs: number;
  /** Hard limit after launch, even when a page blocks its own scripts. */
  totalMs: number;
}

const DEFAULT_TIMEOUTS: AuditTimeouts = { navigationMs: 10_000, totalMs: 30_000 };
const CLOSE_GRACE_MS = 1_000;
/** A client-rendered page fills in after its load event. A page that never becomes quiet is inspected as it is. */
const SETTLE_MS = 3_000;
const MAX_ELEMENTS = 300;
const TARGETS = 'h1, h2, h3, h4, h5, h6, [role=heading], button, [role=button], input, select, textarea';
const BUTTON_ROLES = new Set(['button']);
const CONTROL_ROLES = new Set(['checkbox', 'combobox', 'listbox', 'radio', 'searchbox', 'slider', 'spinbutton', 'switch', 'textbox']);

interface TreeNode {
  role: string;
  name: string;
  level: number;
}

/** Reads the first node of an ARIA snapshot such as `- heading "Title" [level=2]`. */
export function parseSnapshotNode(snapshot: string): TreeNode | null {
  const match = /^- '?([a-z]+)(?: "((?:[^"\\]|\\.)*)")?([^\n]*)/.exec(snapshot);
  if (!match) return null;
  return { role: match[1]!, name: (match[2] ?? '').trim(), level: Number(/\[level=(\d)\]/.exec(match[3]!)?.[1] ?? 0) };
}

/** Facts the accessibility tree does not carry: where the element is and what labels it. */
function describeElement(element: Element, targets: string) {
  const labels = (element as HTMLInputElement).labels;
  const named = ['aria-label', 'aria-labelledby', 'title'].some((name) => element.getAttribute(name)?.trim());
  return {
    tag: element.tagName.toLowerCase(),
    id: /^[A-Za-z][\w-]*$/.test(element.id) && document.querySelectorAll(`#${element.id}`).length === 1 ? element.id : null,
    index: [...document.querySelectorAll(targets)].indexOf(element),
    placeholderOnly: element.hasAttribute('placeholder') && !named && !labels?.length,
  };
}

async function inspect(page: Page): Promise<{ violations: Violation[]; inspected: number; truncated: boolean }> {
  const elements = await page.locator(TARGETS).all();
  const violations: Violation[] = [];
  let inspected = 0;
  let previousLevel = 0;

  for (const element of elements.slice(0, MAX_ELEMENTS)) {
    // Role and name come from the browser's accessibility tree. Hidden elements have no node and are skipped.
    const node = parseSnapshotNode(await element.ariaSnapshot());
    if (!node) continue;
    inspected += 1;
    const dom = await element.evaluate(describeElement, TARGETS);
    const base = {
      selector: dom.id ? `#${dom.id}` : `${dom.tag} (audited element ${dom.index + 1})`,
      elementId: dom.id,
      tag: dom.tag,
      role: node.role,
      accessibleName: node.name.slice(0, 80),
    };
    if (BUTTON_ROLES.has(node.role) && !node.name) {
      violations.push({
        ...base,
        rule: 'button-name',
        severity: 'critical',
        wcag: '4.1.2',
        message: 'The button has no accessible name.',
        recommendation: 'Add visible text or an aria-label that states the action.',
      });
    } else if (CONTROL_ROLES.has(node.role) && (!node.name || dom.placeholderOnly)) {
      violations.push({
        ...base,
        rule: 'control-label',
        severity: 'critical',
        wcag: node.name ? '3.3.2' : '4.1.2',
        message: node.name ? 'The form control is named only by its placeholder.' : 'The form control has no accessible label.',
        recommendation: 'Associate a <label> with the control or add an aria-label.',
      });
    } else if (node.role === 'heading') {
      if (node.level > previousLevel + 1) {
        violations.push({
          ...base,
          rule: 'heading-order',
          severity: 'moderate',
          wcag: '1.3.1',
          message: previousLevel ? `Heading level jumps from ${previousLevel} to ${node.level}.` : `The first heading has level ${node.level}.`,
          recommendation: `Use heading level ${previousLevel + 1} here, or add the missing parent heading.`,
        });
      }
      previousLevel = node.level;
    }
  }
  return { violations, inspected, truncated: elements.length > MAX_ELEMENTS };
}

async function loadAndInspect(browser: Browser, url: URL, allowed: ReadonlySet<string>, navigationMs: number) {
  const context = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: false });
  context.setDefaultTimeout(navigationMs);
  const page = await context.newPage();
  const response = await page.goto(url.href, { waitUntil: 'load' });
  if (!allowed.has(new URL(page.url()).origin)) throw new ToolFailure('The route redirected to an origin outside the allowlist.');
  if (!response?.ok()) throw new ToolFailure(`The route returned HTTP ${response?.status() ?? 'no response'}.`);
  await page.waitForLoadState('networkidle', { timeout: SETTLE_MS }).catch(() => {});
  return { route: page.url(), ...(await inspect(page)) };
}

/** Audits one allowed local page in a real headless browser. The page can reach only allowed origins. */
export async function auditPage(target: string, allowed: ReadonlySet<string>, timeouts: AuditTimeouts = DEFAULT_TIMEOUTS): Promise<AuditReport> {
  const url = assertAllowedUrl(target, allowed);
  const gate = await startOriginGate(allowed);
  let browser: Browser | undefined;
  let timer: NodeJS.Timeout | undefined;
  try {
    // `<-loopback>` removes Chromium's default proxy bypass for local addresses.
    browser = await chromium.launch({ headless: true, proxy: { server: gate.server, bypass: '<-loopback>' }, timeout: timeouts.totalMs });
    const deadline = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new ToolFailure('The audit timed out.')), timeouts.totalMs);
    });
    const result = await Promise.race([loadAndInspect(browser, url, allowed, timeouts.navigationMs), deadline]);
    return {
      route: result.route,
      violationCount: result.violations.length,
      violations: result.violations,
      inspectedElements: result.inspected,
      blockedRequests: gate.blocked(),
      truncated: result.truncated,
      note: 'Checks button names, control labels and heading order only. This is not a WCAG 2.2 AA certification.',
    };
  } catch (error) {
    if (error instanceof ToolFailure) throw error;
    if (error instanceof errors.TimeoutError) throw new ToolFailure('The audit timed out.');
    throw new ToolFailure('The browser could not load or inspect the route. Check that the local server is running.');
  } finally {
    clearTimeout(timer);
    // Closing the browser also closes its contexts and pages. The process can take many seconds to exit on a
    // busy machine, so the result waits only briefly while Playwright finishes (and if needed kills) it.
    await Promise.race([browser?.close().catch(() => {}), setTimeoutPromise(CLOSE_GRACE_MS, undefined, { ref: false })]);
    await gate.close();
  }
}
