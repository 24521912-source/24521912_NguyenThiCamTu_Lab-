import { readFile } from 'node:fs/promises';
import path from 'node:path';
import ts from 'typescript';
import * as z from 'zod/v4';
import { DEFAULT_LIMITS, resolveInside, toSafeRelative, walk, type WalkLimits } from './fsGuard.ts';

const SCRIPT_KINDS: Record<string, ts.ScriptKind> = { '.js': ts.ScriptKind.JSX, '.jsx': ts.ScriptKind.JSX, '.tsx': ts.ScriptKind.TSX };

/** Intrinsic elements that are natively focusable/operable, so `onClick` on them is fine. */
const INTERACTIVE_TAGS = new Set(['a', 'button', 'details', 'input', 'label', 'option', 'select', 'summary', 'textarea']);
const NAME_ATTRIBUTES = ['aria-label', 'aria-labelledby', 'title'];

export const STATIC_HEURISTIC_NOTE =
  'Static JSX heuristic for two button rules; it is not a complete WCAG audit and cannot see runtime DOM, CSS or computed names.';

export const wcagReportSchema = z.object({
  scannedPath: z.string().describe('Scanned path, relative to the audit root'),
  scannedFiles: z.number().int().nonnegative(),
  findings: z.array(
    z.object({
      file: z.string(),
      line: z.number().int().positive(),
      column: z.number().int().positive(),
      element: z.string().describe('JSX tag name'),
      ruleId: z.enum(['clickable-non-semantic', 'button-missing-accessible-name']),
      wcag: z.enum(['2.1.1', '4.1.2']).describe('Related WCAG 2.2 success criterion'),
    }),
  ),
  skippedSymlinks: z.number().int().nonnegative(),
  skippedOversized: z.number().int().nonnegative(),
  truncated: z.boolean(),
  clean: z.boolean(),
  note: z.string(),
});

export type WcagReport = z.infer<typeof wcagReportSchema>;
type Finding = WcagReport['findings'][number];

type Attributes = { names: Map<string, ts.JsxAttribute>; hasSpread: boolean };

function readAttributes(element: ts.JsxOpeningLikeElement): Attributes {
  const names = new Map<string, ts.JsxAttribute>();
  let hasSpread = false;
  for (const property of element.attributes.properties) {
    if (ts.isJsxSpreadAttribute(property)) hasSpread = true;
    else names.set(property.name.getText(), property);
  }
  return { names, hasSpread };
}

/** True when the attribute has a non-empty string or any dynamic expression value. */
function hasValue(attribute: ts.JsxAttribute | undefined): boolean {
  const value = attribute?.initializer;
  if (!value) return false;
  if (ts.isStringLiteral(value)) return value.text.trim() !== '';
  if (ts.isJsxExpression(value) && value.expression) {
    return !ts.isStringLiteralLike(value.expression) || value.expression.text.trim() !== '';
  }
  return false;
}

function isAriaHidden(attributes: Attributes): boolean {
  const value = attributes.names.get('aria-hidden')?.initializer;
  return value !== undefined && ts.isStringLiteral(value) && value.text === 'true';
}

function hasNamingAttribute(attributes: Attributes): boolean {
  return NAME_ATTRIBUTES.some((name) => hasValue(attributes.names.get(name)));
}

/** Text, dynamic expressions, named descendants and `img[alt]` can provide a name. */
function childrenProvideName(children: ts.NodeArray<ts.JsxChild>): boolean {
  return children.some((child) => {
    if (ts.isJsxText(child)) return child.text.trim() !== '';
    if (ts.isJsxExpression(child)) return child.expression !== undefined;
    if (ts.isJsxFragment(child)) return childrenProvideName(child.children);
    const opening = ts.isJsxElement(child) ? child.openingElement : child;
    const attributes = readAttributes(opening);
    if (isAriaHidden(attributes)) return false;
    if (hasNamingAttribute(attributes) || attributes.hasSpread) return true;
    if (opening.tagName.getText() === 'img') return hasValue(attributes.names.get('alt'));
    return ts.isJsxElement(child) && childrenProvideName(child.children);
  });
}

function auditSource(source: ts.SourceFile, file: string): Finding[] {
  const findings: Finding[] = [];
  const report = (node: ts.Node, element: string, ruleId: Finding['ruleId'], wcag: Finding['wcag']): void => {
    const { line, character } = source.getLineAndCharacterOfPosition(node.getStart(source));
    findings.push({ file, line: line + 1, column: character + 1, element, ruleId, wcag });
  };

  const visit = (node: ts.Node): void => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const opening = ts.isJsxElement(node) ? node.openingElement : node;
      const tag = opening.tagName.getText(source);
      const attributes = readAttributes(opening);
      const isIntrinsic = /^[a-z]/.test(tag) && !tag.includes('.');

      if (isIntrinsic && !INTERACTIVE_TAGS.has(tag) && attributes.names.has('onClick')) {
        // A full ARIA widget (role + tabIndex + keyboard handler) is accepted; anything less is not.
        const keyboardOperable =
          attributes.names.has('role') &&
          attributes.names.has('tabIndex') &&
          (attributes.names.has('onKeyDown') || attributes.names.has('onKeyUp'));
        if (!keyboardOperable) report(opening, tag, 'clickable-non-semantic', '2.1.1');
      }

      if (tag === 'button' && !attributes.hasSpread && !hasNamingAttribute(attributes)) {
        const named = ts.isJsxElement(node) && childrenProvideName(node.children);
        if (!named) report(opening, tag, 'button-missing-accessible-name', '4.1.2');
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(source);
  return findings;
}

/** Read-only JSX scan for clickable non-semantic elements and unnamed buttons. */
export async function auditWcagButtons(
  rootReal: string,
  relativeDir: string,
  limits: WalkLimits = DEFAULT_LIMITS,
): Promise<WcagReport> {
  const start = await resolveInside(rootReal, relativeDir);
  const walked = await walk(rootReal, start, limits);
  const findings: Finding[] = [];
  let scannedFiles = 0;

  for (const file of walked.files) {
    const kind = SCRIPT_KINDS[path.extname(file.name).toLowerCase()];
    if (kind === undefined) continue;
    const text = await readFile(file.absolute, 'utf8');
    const source = ts.createSourceFile(file.name, text, ts.ScriptTarget.Latest, true, kind);
    scannedFiles += 1;
    findings.push(...auditSource(source, file.relative));
  }

  return {
    scannedPath: toSafeRelative(rootReal, start),
    scannedFiles,
    findings,
    skippedSymlinks: walked.skippedSymlinks,
    skippedOversized: walked.skippedOversized,
    truncated: walked.truncated,
    clean: findings.length === 0,
    note: STATIC_HEURISTIC_NOTE,
  };
}
