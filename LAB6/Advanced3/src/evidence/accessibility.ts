import { AxeBuilder } from '@axe-core/playwright';
import { accessibilitySchema, type AccessibilityEvidence } from '../schemas/evidence.ts';
import { LIMITS } from '../security/limits.ts';
import { boundedText } from '../security/redact.ts';
import { openRoute, withPreview, type PreviewOptions } from './url-policy.ts';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Runs axe-core and reads the ARIA tree of the preview in a real headless browser. */
export function collectAccessibility(options: PreviewOptions = {}): Promise<AccessibilityEvidence> {
  return withPreview(options, async (page, url, blocked) => {
    await openRoute(page, url);
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    const items = violations.flatMap((violation) => violation.nodes.map((node) => ({ violation, node })));
    const snapshot = await page.locator('body').ariaSnapshot();

    return accessibilitySchema.parse({
      findings: items.slice(0, LIMITS.accessibilityFindings).map(({ violation, node }, index) => ({
        id: `a11y-${index + 1}`,
        rule: violation.id,
        impact: violation.impact ?? 'minor',
        target: boundedText(node.target.flat().join(' '), LIMITS.shortText),
        message: boundedText(violation.help, LIMITS.text),
      })),
      ariaSnapshot: boundedText(snapshot, LIMITS.ariaSnapshot),
      blockedRequests: blocked(),
      truncated: items.length > LIMITS.accessibilityFindings || snapshot.length > LIMITS.ariaSnapshot,
    });
  });
}
