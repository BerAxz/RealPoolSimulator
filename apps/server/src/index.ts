import { createServer } from "./app.js";
const address = await createServer().listen({
  host: process.env.HOST ?? "127.0.0.1",
  port: Number(process.env.PORT ?? 3000),
});
console.info(address);
