import { createClient } from "redis";

type RedisClient = ReturnType<typeof createClient>;

const state = globalThis as typeof globalThis & {
  redisClient?: RedisClient;
  redisConnect?: Promise<RedisClient>;
};

// Share a single connection attempt. Retry on the next request after an outage
// instead of letting node-redis queue commands indefinitely during reconnects.
export async function getRedis(): Promise<RedisClient> {
  if (state.redisClient?.isReady) return state.redisClient;
  if (state.redisConnect) return state.redisConnect;

  const client = createClient({
    url: process.env.REDIS_URL || "redis://localhost:6379",
    socket: { connectTimeout: 2000, reconnectStrategy: false },
    disableOfflineQueue: true,
  });
  client.on("error", (error) => console.error("Redis error:", error.message));
  state.redisConnect = client.connect().then(() => client);
  try {
    state.redisClient = await state.redisConnect;
    return state.redisClient;
  } finally {
    state.redisConnect = undefined;
  }
}
