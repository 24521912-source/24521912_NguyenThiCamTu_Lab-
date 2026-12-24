import { execFile } from 'node:child_process';

export type GitStatus = 'tracked' | 'ignored' | 'unignored' | 'unknown';

/** Runs one fixed, read-only Git query without a shell. Returns null when Git cannot answer. */
function gitPaths(root: string, args: readonly string[], stdin = ''): Promise<Set<string> | null> {
  return new Promise((resolve) => {
    // fsmonitor is disabled because a scanned repository could otherwise configure it to start a program.
    const child = execFile('git', ['-c', 'core.fsmonitor=false', ...args], { cwd: root, timeout: 10_000, windowsHide: true }, (error, stdout) => {
      // `check-ignore` exits with 1 when no path is ignored.
      const answered = !error || (args[0] === 'check-ignore' && error.code === 1);
      resolve(answered ? new Set(stdout.split('\0').filter(Boolean)) : null);
    });
    // A Git process that fails early closes stdin; the callback above already reports that failure.
    child.stdin?.on('error', () => {});
    child.stdin?.end(stdin);
  });
}

/** Classifies environment files (POSIX paths relative to `root`) by Git state. Their contents are not read. */
export async function gitEnvStatus(root: string, files: readonly string[]): Promise<Map<string, GitStatus>> {
  if (files.length === 0) return new Map();
  const [tracked, ignored] = await Promise.all([
    gitPaths(root, ['--literal-pathspecs', 'ls-files', '-z', '--', ...files]),
    // check-ignore accepts neither literal pathspecs nor `-z` with arguments, so its paths go through stdin.
    gitPaths(root, ['check-ignore', '-z', '--stdin'], files.join('\0')),
  ]);
  return new Map(
    files.map((file) => {
      if (!tracked || !ignored) return [file, 'unknown'];
      return [file, tracked.has(file) ? 'tracked' : ignored.has(file) ? 'ignored' : 'unignored'];
    }),
  );
}
