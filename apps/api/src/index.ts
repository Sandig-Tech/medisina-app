import { Hono } from "hono";
import { cors } from "hono/cors";
import { auditLog } from "./middleware/audit";
import { requestLog } from "./middleware/requestLog";
import { log, LOG_LEVEL } from "./lib/logger";
import { healthRouter } from "./routes/health";
import { meRouter } from "./routes/me";
import { stockRouter } from "./routes/stock";
import { orderRouter } from "./routes/orders";
import { pingRouter } from "./routes/pings";
import { messageRouter } from "./routes/messages";
import { reminderRouter } from "./routes/reminders";
import { pharmacyRouter } from "./routes/pharmacies";
import { uploadRouter } from "./routes/uploads";
import { supabase } from "./lib/supabase";

/**
 * Medisina API — the thin business-logic layer between the PWAs and Supabase.
 *
 * Every write passes through here so that validation (zod, shared contract),
 * authorization (JWT → role), and audit logging (RA 10173) have exactly one
 * choke point. Components never talk to the database directly.
 */
const app = new Hono().basePath("/api");

//app.use('*', cors({ origin: (o) => o ?? '', credentials: true }));

app.use("*", requestLog);

const allowed = (process.env.ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
app.use(
  "*",
  cors({
    origin: (o) => (allowed.includes(o) ? o : ""),
    allowHeaders: ["Authorization", "Content-Type"],
  }),
);

app.use("*", auditLog);

// Sensitive data (chat, patients, prescriptions, orders) must never be cached
// by shared proxies or the browser. Health stays cacheable for uptime probes.
app.use("*", async (c, next) => {
  await next();
  if (!c.req.path.startsWith("/health")) {
    c.header("Cache-Control", "private, no-store");
  }
});

app.route("/health", healthRouter);
app.route("/me", meRouter);
app.route("/stock", stockRouter);
app.route("/orders", orderRouter);
app.route("/pings", pingRouter);
app.route("/messages", messageRouter);
app.route("/reminders", reminderRouter);
app.route("/pharmacies", pharmacyRouter);
app.route("/uploads", uploadRouter);

app.onError((err, c) => {
  log.error("unhandled error", { err });
  return c.json({ error: "Internal server error", code: "INTERNAL" }, 500);
});

app.notFound((c) => c.json({ error: "Not found", code: "NOT_FOUND" }, 404));

const port = Number(process.env.PORT ?? 8787);
log.info("Medisina API Listening", {
  port,
  loglevel: LOG_LEVEL,
  supabase:
    process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
      ? "configured"
      : "not_configured",
});

if (LOG_LEVEL === "debug") {
  log.warn("`LOG_LEVEL=debug` includes personal data, DO NOT USE THIS IN PROD OR KYS!!!!");
}

log.info("ALLOWED_ORIGINS:", { allowed });

export default app;
