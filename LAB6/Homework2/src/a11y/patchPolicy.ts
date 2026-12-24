import path from 'node:path';
import { parse, type DefaultTreeAdapterTypes as Html } from 'parse5';
import ts from 'typescript';
import { EXCLUDED_DIRS, resolveInside, ToolFailure, toSafeRelative } from '../security/projectRoot.ts';
import type { PatchRequest } from './patchTypes.ts';

const EDITABLE = new Set(['.html', '.jsx', '.tsx']);
const NAMING_ATTRIBUTES = ['aria-label', 'aria-labelledby', 'title'];
const CONTROL_TAGS = new Set(['input', 'select', 'textarea']);
const UNLABELED_INPUT_TYPES = new Set(['button', 'hidden', 'image', 'reset', 'submit']);

/** Resolves a target that may be edited: an existing UI source file, not hidden, generated or linked. */
export async function resolveEditable(root: string, target: string): Promise<{ absolute: string; relative: string }> {
  const absolute = await resolveInside(root, target);
  const relative = toSafeRelative(root, absolute);
  if (path.relative(absolute, path.resolve(root, target)) !== '') throw new ToolFailure('Linked files cannot be patched.');
  if (relative.split('/').some((segment) => segment.startsWith('.') || EXCLUDED_DIRS.has(segment.toLowerCase()))) {
    throw new ToolFailure('Hidden, dependency and generated files cannot be patched.');
  }
  if (!EDITABLE.has(path.extname(absolute).toLowerCase())) throw new ToolFailure('Only .html, .jsx and .tsx files can be patched.');
  return { absolute, relative };
}

interface SourceElement {
  tag: string;
  /** Static attribute values. A dynamic JSX value is stored as null. */
  attributes: Map<string, string | null>;
  hasSpread: boolean;
  /** True when the element has text or dynamic content that may already name it. */
  hasContent: boolean;
  /** Offset just after the tag name, where an attribute can be inserted. */
  insertAt: number;
}

function htmlElements(text: string): SourceElement[] {
  const elements: SourceElement[] = [];
  const hasText = (node: Html.Node): boolean =>
    ('value' in node && node.nodeName === '#text' && node.value.trim() !== '') ||
    ('attrs' in node && node.attrs.some((a) => (a.name === 'alt' || a.name === 'aria-label') && a.value.trim() !== '')) ||
    ('childNodes' in node && node.childNodes.some(hasText));
  const visit = (node: Html.Node): void => {
    const start = 'tagName' in node ? node.sourceCodeLocation?.startTag : null;
    if ('tagName' in node && start) {
      elements.push({
        tag: node.tagName,
        attributes: new Map(node.attrs.map((a) => [a.name, a.value])),
        hasSpread: false,
        hasContent: node.childNodes.some(hasText),
        insertAt: start.startOffset + 1 + node.tagName.length,
      });
    }
    if ('childNodes' in node) node.childNodes.forEach(visit);
  };
  visit(parse(text, { sourceCodeLocationInfo: true }));
  return elements;
}

function jsxElements(file: string, text: string): SourceElement[] {
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.JSX;
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  const elements: SourceElement[] = [];
  const hasContent = (child: ts.JsxChild): boolean => {
    if (ts.isJsxText(child)) return child.text.trim() !== '';
    if (ts.isJsxExpression(child)) return child.expression !== undefined;
    if (ts.isJsxFragment(child)) return child.children.some(hasContent);
    const opening = ts.isJsxElement(child) ? child.openingElement : child;
    const named = opening.attributes.properties.some((p) => ts.isJsxAttribute(p) && ['alt', 'aria-label', 'title'].includes(p.name.getText(source)));
    return named || (ts.isJsxElement(child) && child.children.some(hasContent));
  };
  const visit = (node: ts.Node): void => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const attributes = new Map<string, string | null>();
      for (const property of node.attributes.properties) {
        if (!ts.isJsxAttribute(property)) continue;
        const value = property.initializer;
        attributes.set(property.name.getText(source), value && ts.isStringLiteral(value) ? value.text : null);
      }
      elements.push({
        tag: node.tagName.getText(source),
        attributes,
        hasSpread: node.attributes.properties.some(ts.isJsxSpreadAttribute),
        hasContent: ts.isJsxOpeningElement(node) && node.parent.children.some(hasContent),
        insertAt: node.tagName.end,
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return elements;
}

/** Returns the new source text, or refuses when the element or the intended fix is not certain. */
export function applyFix(file: string, text: string, request: PatchRequest): string {
  const elements = file.endsWith('.html') ? htmlElements(text) : jsxElements(file, text);
  const matches = elements.filter((e) => e.attributes.get('id') === request.elementId);
  const [element] = matches;
  if (!element || matches.length > 1) {
    throw new ToolFailure(`Expected exactly one element with id "${request.elementId}" in ${file}, found ${matches.length}.`);
  }
  if (element.hasSpread) throw new ToolFailure('The element uses spread attributes, so its accessible name is not certain.');
  if (NAMING_ATTRIBUTES.some((name) => element.attributes.has(name))) throw new ToolFailure('The element already has a naming attribute.');

  if (request.rule === 'button-name') {
    if (element.tag !== 'button') throw new ToolFailure(`The button-name fix does not support <${element.tag}>.`);
    if (element.hasContent) throw new ToolFailure('The button already has text or dynamic content that can name it.');
  } else {
    if (!CONTROL_TAGS.has(element.tag)) throw new ToolFailure(`The control-label fix does not support <${element.tag}>.`);
    const type = element.attributes.get('type');
    if (type === null || UNLABELED_INPUT_TYPES.has(type?.toLowerCase() ?? '')) throw new ToolFailure('This input type does not take a label.');
    const labelled = elements.some((e) => e.tag === 'label' && [e.attributes.get('for'), e.attributes.get('htmlFor')].includes(request.elementId));
    if (labelled) throw new ToolFailure('The control already has a <label>.');
  }
  // The schema limits accessibleName to characters that need no escaping inside a quoted attribute.
  return `${text.slice(0, element.insertAt)} aria-label="${request.accessibleName}"${text.slice(element.insertAt)}`;
}
