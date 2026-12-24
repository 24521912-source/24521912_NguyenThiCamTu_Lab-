# Security notes

## Upload path

This application uses a server-mediated upload. Each step can only reject, and nothing is written before the last one.

1. Origin allowlist, then the access token (401), then the `editor` role (403). The body has not been read yet.
2. At most 4 uploads at a time (503), and each request must finish within 60 seconds.
3. Multer parses one `file` field of at most 2 MiB into memory (400 or 413).
4. The first bytes must be `FF D8 FF` (JPEG) or `89 50 4E 47 0D 0A 1A 0A` (PNG) (415).
5. The declared type must match the detected type (415).
6. Sharp decodes every pixel, up to 16 million (422).
7. The image is stored under a random UUID, private to its owner.

The signature is one guard and proves little by itself: any file can start with three correct bytes. Step 6 rejects files that only imitate an image. The file name from the client is never used.

A system with signed direct uploads to R2, S3 or Cloudinary would need the same checks on the stored object before publishing it. That path is not part of this exercise.

## Trust boundaries

| Input | Treated as | Protection |
| --- | --- | --- |
| Uploaded bytes, name and type | Untrusted | Steps 1 to 7 |
| Media ID in the URL | Untrusted | UUID check before a path is built |
| `Origin` header | A browser hint, not an identity | Exact allowlist, and always a token as well |
| Stream events in the browser | Untrusted data | Zod schema, order check, rendered as text only |
| Environment | Trusted operator | Validated at startup; errors never print values |

Another user's private media gives the same 404 as missing media.

## Headers

- The CSP starts from `default-src 'none'` and allows only the server's own scripts, styles, images and connections, plus `blob:` images for previews.
- `form-action 'none'` keeps a failed script from sending the token in a normal form request.
- `X-Content-Type-Options: nosniff` is on every response, including errors.
- CORS never uses a wildcard and never allows credentials. The API uses no cookies.

## HSTS

| Mode | Header |
| --- | --- |
| `off` (default) | None |
| `basic` | `max-age=31536000` |
| `preload` | `max-age=63072000; includeSubDomains; preload` |

Use `preload` only when you own the domain and every subdomain works over HTTPS. Browsers keep the rule for the whole period, and leaving a preload list takes months. The header alone does not add a domain to that list; the owner has to submit it at hstspreload.org.

Status: the three header values are covered by local tests. Real enforcement over HTTPS is **not verified**, because there is no deployment. After deploying, run `npm run check:headers -- https://your-domain`.

## Known limitations

- Tokens are static, have no expiry and are kept in the environment. A real product needs an identity provider.
- There is no limit on failed sign-ins, streams or stored files per user. Tokens with 32 or more random characters make guessing impractical.
- Metadata such as GPS position stays in the stored image, and so do extra bytes after the image data. Re-encoding would remove both.
- The upload limit counts per process. Several server processes would need a shared counter.
- TLS must be provided by a proxy in front of the server.

## Defense checklist

| Question | Where to look |
| --- | --- |
| Why is `file.mimetype` not enough? | `server/media/upload.ts`; tests "text renamed to .png" and "PNG declared as JPEG" |
| Why is the signature not enough? | Test "signature followed by text" gives 422 |
| How is it shown that nothing is stored after a rejection? | `tests/upload.test.ts` checks that the folder is empty |
| Why does CORS not replace authentication? | `tests/security.test.ts`, "does not replace authentication" |
| Why did Zod need `jitless`? | `web/src/zod.ts`: its check for eval support violates the CSP |
| How are tokens of an old stream ignored? | `web/src/StreamPanel.tsx`: each run has its own `AbortController` |
| What did batching change? | `docs/PERFORMANCE.md`: fewer state updates, no better INP |
