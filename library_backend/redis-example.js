/**
 * Redis 防重复预约 — 最小可运行示例（独立脚本）
 * 运行前请确保本机 Redis 已启动：redis://127.0.0.1:6379
 *
 * 命令：node redis-example.js
 */
const { createClient } = require('redis');

async function main() {
  const url = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
  const client = createClient({ url });
  client.on('error', (e) => console.error('Redis:', e.message));
  await client.connect();

  const key = 'demo:seat:1001';
  await client.del(key);

  // 用户 A、B 同时抢同一座位：只有 SET NX 成功的才算抢到
  const a = await client.set(key, 'userA', { NX: true, EX: 30 });
  const b = await client.set(key, 'userB', { NX: true, EX: 30 });

  console.log('用户 A SET NX:', a); // OK
  console.log('用户 B SET NX:', b); // null（键已存在，抢座失败）
  console.log('当前占用者:', await client.get(key));

  await client.quit();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
