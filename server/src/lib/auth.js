import jwt from 'jsonwebtoken'
export const sign = (u) => jwt.sign({ id: u.id }, process.env.JWT_SECRET, { expiresIn: '7d' })
// Sign-in is closed, so every signed-in route is shut, including sessions that were open before.
export function auth(_req, res) {
  res.status(401).json({ error: 'Sign-in is closed. Request a demo instead.' })
}
