import Redis from "ioredis";
import { env } from "./env";

// Shared Redis client: import this wherever the app needs Redis
const redis = new Redis(env.REDIS_URL, {
  // Fail a command after 3 reconnect attempts instead of leaving requests waiting
  maxRetriesPerRequest: 3,
  // Give up on a command if Redis doesn't reply in time, so requests don't hang
  commandTimeout: 300,
});

redis.on("ready", () => {
  console.log("Redis connected");
});

// ioredis reconnects on its own; this logs why the connection dropped
redis.on("error", (error) => {
  console.error("Redis connection error:", error.message);
});

export default redis;
