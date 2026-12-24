// Usage: npm run check:headers -- https://app.example.com
// Checks the headers of a real HTTPS deployment. It sends one GET request and no credentials.
const target = process.argv[2] ?? '';
if (!URL.canParse(target) || new URL(target).protocol !== 'https:') {
  console.error('Give the https URL of a deployment that you are allowed to check.');
  process.exit(2);
}

const response = await fetch(target, { redirect: 'manual', signal: AbortSignal.timeout(10_000) });
const header = (name: string) => response.headers.get(name) ?? '';
const csp = header('content-security-policy');
const hsts = header('strict-transport-security');

const checks: [string, boolean, string][] = [
  ['Status is 200', response.status === 200, String(response.status)],
  ["CSP starts from default-src 'none'", /(^|;)\s*default-src 'none'\s*(;|$)/.test(csp), csp],
  ['CSP has no wildcard or unsafe source', csp !== '' && !/\*|unsafe-inline|unsafe-eval/.test(csp), csp],
  ['X-Content-Type-Options is nosniff', header('x-content-type-options') === 'nosniff', header('x-content-type-options')],
  ['HSTS max-age is at least one year', Number(/max-age=(\d+)/.exec(hsts)?.[1] ?? 0) >= 31_536_000, hsts],
  ['CORS does not allow every origin', header('access-control-allow-origin') !== '*', header('access-control-allow-origin')],
];

for (const [name, passed, value] of checks) console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}: ${value || '(missing)'}`);
console.log('A preload directive is only a request. It does not show that the domain is in a browser preload list.');
process.exitCode = checks.every(([, passed]) => passed) ? 0 : 1;
