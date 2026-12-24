import path from 'node:path';
import ts from 'typescript';
import { isHardcodedCredential } from './patterns.ts';

export interface CredentialHit {
  name: string;
  value: string;
  /** 1-based line of the literal. */
  line: number;
}

const SCRIPT_KINDS: Record<string, ts.ScriptKind> = {
  '.cjs': ts.ScriptKind.JS,
  '.cts': ts.ScriptKind.TS,
  '.js': ts.ScriptKind.JSX,
  '.jsx': ts.ScriptKind.JSX,
  '.mjs': ts.ScriptKind.JS,
  '.mts': ts.ScriptKind.TS,
  '.ts': ts.ScriptKind.TS,
  '.tsx': ts.ScriptKind.TSX,
};

export function isScript(file: string): boolean {
  return path.extname(file).toLowerCase() in SCRIPT_KINDS;
}

/** String literals an expression can evaluate to, looking through `env ?? 'fallback'`, casts and parentheses. */
function literals(node: ts.Expression | undefined): ts.StringLiteralLike[] {
  if (!node) return [];
  if (ts.isStringLiteralLike(node)) return [node];
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) return literals(node.expression);
  if (ts.isJsxExpression(node)) return literals(node.expression);
  if (ts.isConditionalExpression(node)) return [...literals(node.whenTrue), ...literals(node.whenFalse)];
  if (ts.isBinaryExpression(node) && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken].includes(node.operatorToken.kind)) {
    return [...literals(node.left), ...literals(node.right)];
  }
  return [];
}

function assignment(node: ts.Node): { target: ts.Node; value: ts.Expression | undefined } | null {
  if (ts.isVariableDeclaration(node) || ts.isPropertyDeclaration(node) || ts.isParameter(node) || ts.isPropertyAssignment(node) || ts.isJsxAttribute(node)) {
    return { target: node.name, value: node.initializer };
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
    if (ts.isPropertyAccessExpression(node.left)) return { target: node.left.name, value: node.right };
    if (ts.isElementAccessExpression(node.left)) return { target: node.left.argumentExpression, value: node.right };
    return { target: node.left, value: node.right };
  }
  return null;
}

/** Finds literals assigned to credential-like names in JavaScript and TypeScript source. */
export function scanAst(file: string, text: string): CredentialHit[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, SCRIPT_KINDS[path.extname(file).toLowerCase()]);
  const hits: CredentialHit[] = [];
  const visit = (node: ts.Node): void => {
    const found = assignment(node);
    if (found && (ts.isIdentifier(found.target) || ts.isStringLiteralLike(found.target))) {
      const name = found.target.text;
      for (const literal of literals(found.value)) {
        if (isHardcodedCredential(name, literal.text)) {
          hits.push({ name, value: literal.text, line: source.getLineAndCharacterOfPosition(literal.getStart(source)).line + 1 });
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return hits;
}
