import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resolveRoot } from '../src/fsGuard.ts';
import { auditWcagButtons, wcagReportSchema } from '../src/wcagButtons.ts';
import { makeWorkspace, prepareFixtureCopy, treeHash, writeFiles } from './helpers.ts';

let cleanup: () => Promise<void>;
let root: string;

beforeEach(async () => {
  const workspace = await makeWorkspace();
  cleanup = workspace.cleanup;
  root = await resolveRoot(await prepareFixtureCopy(workspace.base));
});

afterEach(() => cleanup());

describe('auditWcagButtons', () => {
  it('flags clickable non-semantic elements and unnamed buttons in the fixture', async () => {
    const report = await auditWcagButtons(root, 'src');
    expect(wcagReportSchema.parse(report)).toEqual(report);
    expect(report.findings).toEqual([
      { file: 'src/components/ClickableCard.tsx', line: 4, column: 5, element: 'div', ruleId: 'clickable-non-semantic', wcag: '2.1.1' },
      { file: 'src/components/ClickableCard.tsx', line: 5, column: 7, element: 'span', ruleId: 'clickable-non-semantic', wcag: '2.1.1' },
      { file: 'src/components/IconButton.tsx', line: 5, column: 7, element: 'button', ruleId: 'button-missing-accessible-name', wcag: '4.1.2' },
      { file: 'src/components/IconButton.tsx', line: 8, column: 7, element: 'button', ruleId: 'button-missing-accessible-name', wcag: '4.1.2' },
    ]);
    expect(report.scannedFiles).toBe(3);
    expect(report.note).toMatch(/not a complete WCAG audit/);
  });

  it('accepts accessible buttons (negative case)', async () => {
    const report = await auditWcagButtons(root, 'src/components/AccessibleButtons.tsx');
    expect(report).toMatchObject({ scannedFiles: 1, findings: [], clean: true });
  });

  it('handles keyboard-operable widgets, spreads, components and JSX in .jsx files', async () => {
    await writeFiles(root, {
      'edge/Widgets.jsx': [
        'export const A = () => <div role="button" tabIndex={0} onClick={go} onKeyDown={key}>Go</div>;',
        'export const B = () => <div role="button" onClick={go}>Go</div>;',
        'export const C = (props) => <button {...props} />;',
        'export const D = () => <Card onClick={go} />;',
        'export const E = () => <button aria-label={label}><Icon /></button>;',
        'export const F = () => <button><span aria-label="Close" /></button>;',
      ].join('\n'),
    });
    const report = await auditWcagButtons(root, 'edge');
    expect(report.findings).toEqual([
      { file: 'edge/Widgets.jsx', line: 2, column: 24, element: 'div', ruleId: 'clickable-non-semantic', wcag: '2.1.1' },
    ]);
  });

  it('rejects traversal and missing paths', async () => {
    await expect(auditWcagButtons(root, '../outside')).rejects.toThrow(/traversal/);
    await expect(auditWcagButtons(root, 'src/Missing.tsx')).rejects.toThrow(/not found/);
  });

  it('does not modify the scanned tree', async () => {
    const before = await treeHash(root);
    await auditWcagButtons(root, '.');
    expect(await treeHash(root)).toBe(before);
  });
});
