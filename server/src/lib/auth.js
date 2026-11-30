import jwt from 'jsonwebtoken'
export const sign = (u) => jwt.sign({ id: u.id }, process.env.JWT_SECRET, { expiresIn: '7d' })
export function auth(req, res, next) {
  const t = (req.headers.authorization || '').replace(/^Bearer /, '')
  try { req.userId = jwt.verify(t, process.env.JWT_SECRET).id; next() }
  catch { res.status(401).json({ error: 'Sign in to continue' }) }
}
