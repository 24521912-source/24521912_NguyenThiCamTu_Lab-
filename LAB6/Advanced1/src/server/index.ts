import { createApp } from './app.ts';

const port = Number(process.env.PORT ?? 4300);

createApp().listen(port, '127.0.0.1', (error?: Error) => {
  if (error) throw error;
  console.log(`API listening on http://127.0.0.1:${port}`);
});
