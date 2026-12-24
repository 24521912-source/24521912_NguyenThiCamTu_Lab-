import { lstat, readdir, realpath } from 'node:fs/promises';
import path from 'node:path';

/** Expected, recoverable failure. Its message is safe to return to an MCP client. */
export class ToolFailure extends Error {
  override name = 'ToolFailure';
}

export interface WalkLimits {
  maxFiles: number;
  maxFileBytes: number;
  maxDepth: number;
}

export const DEFAULT_LIMITS: WalkLimits = { maxFiles: 2000, maxFileBytes: 256 * 1024, maxDepth: 8 };

/** Dependency, generated-output and VCS folders that are never walked. */
export const EXCLUDED_DIRS = new Set([
  '.git',
  '.cache',
  '.next',
  '.turbo',
  'build',
  'coverage',
  'dist',
  'node_modules',
  'out',
  'playwright-report',
  'test-results',
]);

export interface WalkedFile {
  /** Canonical absolute path, used only inside the server. */
  absolute: string;
  /** POSIX path relative to the project root; the only path ever returned to clients. */
  relative: string;
  name: string;
  size: number;
}

export interface WalkResult {
  files: WalkedFile[];
  skippedSymlinks: number;
  skippedOversized: number;
  truncated: boolean;
}

function isInside(root: string, target: string): boolean {
  const rel = path.relative(root, target);
  return rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}

export function toSafeRelative(root: string, target: string): string {
  return path.relative(root, target).split(path.sep).join('/') || '.';
}

/** Canonicalizes the configured project root. */
export async function resolveRoot(root: string): Promise<string> {
  try {
    const real = await realpath(root);
    if (!(await lstat(real)).isDirectory()) throw new ToolFailure('Project root is not a directory.');
    return real;
  } catch (error) {
    if (error instanceof ToolFailure) throw error;
    throw new ToolFailure('Project root does not exist.');
  }
}

/**
 * Resolves a client-supplied relative path inside the canonical root.
 * Rejects NUL bytes, absolute paths, `..` segments and real paths (symlinks/junctions)
 * that escape the root.
 */
export async function resolveInside(rootReal: string, relative: string): Promise<string> {
  if (relative.includes('\0')) throw new ToolFailure('Path contains a NUL byte.');
  if (path.isAbsolute(relative) || path.win32.isAbsolute(relative) || /^[a-zA-Z]:/.test(relative)) {
    throw new ToolFailure('Absolute paths are not allowed; pass a path relative to the project root.');
  }
  if (relative.split(/[\\/]/).includes('..')) {
    throw new ToolFailure('Path traversal ("..") is not allowed.');
  }
  let real: string;
  try {
    real = await realpath(path.resolve(rootReal, relative));
  } catch {
    throw new ToolFailure(`Path not found inside the project root: ${relative}`);
  }
  if (!isInside(rootReal, real)) throw new ToolFailure('Path resolves outside the project root.');
  return real;
}

/**
 * Read-only, bounded, deterministic walk. Symlinks are never followed and excluded folders
 * are never entered. `start` must already be confined with {@link resolveInside}.
 */
export async function walk(rootReal: string, start: string, limits: WalkLimits = DEFAULT_LIMITS): Promise<WalkResult> {
  const result: WalkResult = { files: [], skippedSymlinks: 0, skippedOversized: 0, truncated: false };

  const addFile = (absolute: string, size: number): boolean => {
    if (result.files.length >= limits.maxFiles) {
      result.truncated = true;
      return false;
    }
    if (size > limits.maxFileBytes) {
      result.skippedOversized += 1;
      return true;
    }
    result.files.push({ absolute, relative: toSafeRelative(rootReal, absolute), name: path.basename(absolute), size });
    return true;
  };

  const startStat = await lstat(start);
  if (startStat.isFile()) {
    addFile(start, startStat.size);
    return result;
  }

  const queue: Array<{ dir: string; depth: number }> = [{ dir: start, depth: 0 }];
  while (queue.length > 0) {
    const { dir, depth } = queue.shift()!;
    const entries = (await readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const absolute = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) {
        result.skippedSymlinks += 1;
      } else if (entry.isDirectory()) {
        if (EXCLUDED_DIRS.has(entry.name)) continue;
        if (depth + 1 > limits.maxDepth) result.truncated = true;
        else queue.push({ dir: absolute, depth: depth + 1 });
      } else if (entry.isFile()) {
        if (!addFile(absolute, (await lstat(absolute)).size)) return result;
      }
    }
  }
  return result;
}
