import type { Server } from 'node:http';

const FORCE_EXIT_AFTER_MS = 10_000;

/** Stops accepting requests, then releases each resource in the given order. */
export async function closeAll(server: Server, resources: (() => Promise<void>)[]): Promise<void> {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  for (const close of resources) {
    // One resource that fails to close must not keep the others open.
    await close().catch((error: unknown) => console.error('Shutdown step failed:', error));
  }
}

export function closeOnSignal(server: Server, resources: (() => Promise<void>)[]): void {
  let closing = false;
  const shutdown = () => {
    if (closing) return;
    closing = true;
    setTimeout(() => process.exit(1), FORCE_EXIT_AFTER_MS).unref();
    void closeAll(server, resources).then(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
