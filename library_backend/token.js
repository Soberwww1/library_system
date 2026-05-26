const crypto = require('crypto');
require('dotenv').config();

const secret = process.env.AUTH_SECRET || 'library-demo-secret-change-me';

function signToken(userId) {
  const payload = Buffer.from(
    JSON.stringify({ userId, exp: Date.now() + 7 * 24 * 3600 * 1000 }),
    'utf8',
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  // 毕设演示：学号登录下发的 mock token，统一视为已登录用户 1（与 seed 中首个用户一致）
  if (token.startsWith('mock-token-')) {
    return 1;
  }
  const i = token.lastIndexOf('.');
  if (i <= 0) return null;
  const payload = token.slice(0, i);
  const sig = token.slice(i + 1);
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.userId || data.exp < Date.now()) return null;
    return data.userId;
  } catch {
    return null;
  }
}

function authMiddleware(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  const userId = verifyToken(token);
  if (!userId) {
    return res.status(401).json({ error: '未登录或令牌无效' });
  }
  req.userId = userId;
  next();
}

module.exports = { signToken, verifyToken, authMiddleware };
