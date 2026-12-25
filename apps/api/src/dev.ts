import { serve } from '@hono/node-server';
import app from './index';

const server = serve({ fetch: app.fetch, port: Number(process.env.PORT ?? 8787) });

let closing = false;
function shutdown() {
  if (closing) return;
  closing = true;
  // stop accepting new requests, exit once current ones finish
  server.close(() => process.exit(0));
  // don't hang forever on a stuck request
  setTimeout(() => process.exit(1), 4000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
