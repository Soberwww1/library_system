const { createClient } = require('redis');
require('dotenv').config();

/**
 * 座位占用 Key 约定：seat:{seatId} -> userId（字符串）
 * 使用 SET key value NX EX ttl 防止并发下重复预约（仅当 key 不存在时写入成功）
 */
const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

let client;
let connectPromise;
let redisAvailable = true;

async function getRedis() {
  if (!redisAvailable) return null;
  if (client && client.isOpen) return Promise.resolve(client);
  if (!connectPromise) {
    client = createClient({
      url: redisUrl,
      socket: {
        connectTimeout: 1000,
        reconnectStrategy: false,
      },
    });
    client.on('error', (err) => {
      console.warn('Redis 不可用，已降级为仅使用 MySQL:', err.message);
    });
    connectPromise = client
      .connect()
      .then(() => client)
      .catch((err) => {
        redisAvailable = false;
        connectPromise = null;
        console.warn('Redis 连接失败，座位状态将暂时只使用 MySQL:', err.message);
        return null;
      });
  }
  return connectPromise;
}

function seatKey(seatId) {
  return `seat:${seatId}`;
}

/**
 * 尝试占用座位（原子）。成功返回 true，已被占用返回 false
 * @param {number|string} seatId
 * @param {number|string} userId
 * @param {number} ttlSeconds
 */
async function tryLockSeat(seatId, userId, ttlSeconds = 86400) {
  const r = await getRedis();
  if (!r) return true;
  const reply = await r.set(seatKey(seatId), String(userId), {
    NX: true,
    EX: ttlSeconds,
  });
  return reply === 'OK';
}

async function unlockSeat(seatId) {
  const r = await getRedis();
  if (!r) return;
  await r.del(seatKey(seatId));
}

/** 读取 Redis 中当前占用的用户 id，无则 null */
async function getSeatHolder(seatId) {
  const r = await getRedis();
  if (!r) return null;
  const v = await r.get(seatKey(seatId));
  return v;
}

module.exports = {
  getRedis,
  tryLockSeat,
  unlockSeat,
  getSeatHolder,
  seatKey,
};
