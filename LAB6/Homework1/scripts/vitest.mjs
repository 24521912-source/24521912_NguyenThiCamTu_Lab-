// VS Code terminals on Windows may start in `d:\` while Node resolves packages to `D:\`.
// Vitest then loads twice and finds no suites, so start it from the canonical path.
import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

process.chdir(realpathSync.native('.'));
await import(pathToFileURL(realpathSync.native('node_modules/vitest/vitest.mjs')).href);
