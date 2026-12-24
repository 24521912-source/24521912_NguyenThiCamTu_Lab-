import { createApp } from './app.ts';

const port = Number(process.env.PORT ?? 4200);

createApp({ clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5273' }).listen(port, '127.0.0.1', () => {
  console.log(`API listening on http://127.0.0.1:${port}`);
});
