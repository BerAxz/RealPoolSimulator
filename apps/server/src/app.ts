import Fastify from "fastify";

export function createServer() {
  const app = Fastify();
  app.get("/health/live", async () => ({ status: "ok" }));
  return app;
}
