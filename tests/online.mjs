import { createServer } from "../apps/server/dist/app.js";
await createServer("http://127.0.0.1:4173", () => 38).listen({
  port: 3000,
  host: "127.0.0.1",
});
