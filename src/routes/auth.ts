import { Hono } from 'hono'

// =========================================================
// Utilitaires cryptographiques (Web Crypto API - Cloudflare Workers)
// =========================================================

const JWT_SECRET = 'flynow-secret-key-change-in-production-2024'
const SALT_ROUNDS = 100000  // iterations PBKDF2

// Hachage du mot de passe avec PBKDF2 (équivalent bcrypt côté Workers)
async function hashPassword(password: string): Promise<string> {
  const enc = new TextEncoder()
  const keyMaterial = await crypto.subtle.importKey(
    'raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']
  )
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: SALT_ROUNDS, hash: 'SHA-256' },
    keyMaterial, 256
  )
  const hashArray = Array.from(new Uint8Array(bits))
  const saltArray = Array.from(salt)
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
  const saltHex = saltArray.map(b => b.toString(16).padStart(2, '0')).join('')
  return `pbkdf2$${saltHex}$${hashHex}`
}

// Vérification mot de passe
async function verifyPassword(password: string, stored: string): Promise<boolean> {
  try {
    const [, saltHex, hashHex] = stored.split('$')
    const salt = new Uint8Array(saltHex.match(/.{2}/g)!.map(b => parseInt(b, 16)))
    const enc = new TextEncoder()
    const keyMaterial = await crypto.subtle.importKey(
      'raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']
    )
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations: SALT_ROUNDS, hash: 'SHA-256' },
      keyMaterial, 256
    )
    const inputHash = Array.from(new Uint8Array(bits))
      .map(b => b.toString(16).padStart(2, '0')).join('')
    return inputHash === hashHex
  } catch {
    return false
  }
}

// Génération JWT simple (HS256)
async function signJWT(payload: Record<string, unknown>): Promise<string> {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = btoa(JSON.stringify({ ...payload, iat: Date.now(), exp: Date.now() + 7 * 24 * 3600 * 1000 }))
  const data = `${header}.${body}`
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(JWT_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  )
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data))
  const sigB64 = btoa(String.fromCharCode(...new Uint8Array(sig)))
    .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')
  return `${data}.${sigB64}`
}

// Vérification JWT
async function verifyJWT(token: string): Promise<Record<string, unknown> | null> {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const [header, body, sigB64] = parts
    const data = `${header}.${body}`
    const enc = new TextEncoder()
    const key = await crypto.subtle.importKey(
      'raw', enc.encode(JWT_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']
    )
    const sigBytes = Uint8Array.from(atob(sigB64.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
    const valid = await crypto.subtle.verify('HMAC', key, sigBytes, enc.encode(data))
    if (!valid) return null
    const payload = JSON.parse(atob(body))
    if (payload.exp < Date.now()) return null
    return payload
  } catch {
    return null
  }
}

// Middleware auth
export async function requireAuth(c: any, next: any) {
  const authHeader = c.req.header('Authorization')
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Authentification requise.' }, 401)
  }
  const token = authHeader.slice(7)
  const payload = await verifyJWT(token)
  if (!payload) {
    return c.json({ error: 'Token invalide ou expiré.' }, 401)
  }
  c.set('userId', payload.userId)
  c.set('userEmail', payload.email)
  await next()
}

// =========================================================
// Validation
// =========================================================
function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}
function validatePassword(pw: string): boolean {
  return pw.length >= 8 && /[A-Z]/.test(pw) && /[0-9]/.test(pw)
}

// =========================================================
// Routes
// =========================================================
type Bindings = { DB: D1Database }

const auth = new Hono<{ Bindings: Bindings }>()

// POST /api/auth/register
auth.post('/register', async (c) => {
  const body = await c.req.json().catch(() => null)
  if (!body) return c.json({ error: 'Corps de requête invalide.' }, 400)

  const { email, password, name, gdpr_consent } = body

  // Validation serveur
  const errors: Record<string, string> = {}
  if (!name || name.trim().length < 2) errors.name = 'Le nom doit contenir au moins 2 caractères.'
  if (!email || !validateEmail(email)) errors.email = 'Adresse email invalide.'
  if (!password || !validatePassword(password)) errors.password = 'Le mot de passe doit contenir 8 car. min, 1 majuscule, 1 chiffre.'
  if (!gdpr_consent) errors.gdpr_consent = 'Vous devez accepter la politique de confidentialité.'

  if (Object.keys(errors).length > 0) {
    return c.json({ error: 'Données invalides.', fields: errors }, 422)
  }

  // Vérifier email unique
  const existing = await c.env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email.toLowerCase()).first()
  if (existing) {
    return c.json({ error: 'Cette adresse email est déjà utilisée.', fields: { email: 'Email déjà enregistré.' } }, 409)
  }

  // Hacher le mot de passe
  const password_hash = await hashPassword(password)

  // Insérer l'utilisateur
  const result = await c.env.DB.prepare(
    'INSERT INTO users (email, name, password_hash, gdpr_consent, gdpr_consent_at) VALUES (?, ?, ?, 1, CURRENT_TIMESTAMP)'
  ).bind(email.toLowerCase(), name.trim(), password_hash).run()

  const userId = result.meta.last_row_id
  const token = await signJWT({ userId, email: email.toLowerCase(), name: name.trim() })

  return c.json({
    message: 'Compte créé avec succès.',
    token,
    user: { id: userId, email: email.toLowerCase(), name: name.trim() }
  }, 201)
})

// POST /api/auth/login
auth.post('/login', async (c) => {
  const body = await c.req.json().catch(() => null)
  if (!body) return c.json({ error: 'Corps de requête invalide.' }, 400)

  const { email, password } = body
  const errors: Record<string, string> = {}

  if (!email || !validateEmail(email)) errors.email = 'Adresse email invalide.'
  if (!password) errors.password = 'Mot de passe requis.'

  if (Object.keys(errors).length > 0) {
    return c.json({ error: 'Données invalides.', fields: errors }, 422)
  }

  const user = await c.env.DB.prepare(
    'SELECT id, email, name, password_hash FROM users WHERE email = ?'
  ).bind(email.toLowerCase()).first<{ id: number; email: string; name: string; password_hash: string }>()

  // Message générique pour éviter l'énumération des utilisateurs
  if (!user) {
    return c.json({ error: 'Email ou mot de passe incorrect.' }, 401)
  }

  const valid = await verifyPassword(password, user.password_hash)
  if (!valid) {
    return c.json({ error: 'Email ou mot de passe incorrect.' }, 401)
  }

  const token = await signJWT({ userId: user.id, email: user.email, name: user.name })

  return c.json({
    message: 'Connexion réussie.',
    token,
    user: { id: user.id, email: user.email, name: user.name }
  })
})

// GET /api/auth/me — profil de l'utilisateur connecté
auth.get('/me', requireAuth, async (c) => {
  const userId = c.get('userId')
  const user = await c.env.DB.prepare(
    'SELECT id, email, name, created_at FROM users WHERE id = ?'
  ).bind(userId).first<{ id: number; email: string; name: string; created_at: string }>()

  if (!user) return c.json({ error: 'Utilisateur introuvable.' }, 404)

  // Stats réservations
  const stats = await c.env.DB.prepare(
    'SELECT COUNT(*) as count, COALESCE(SUM(total_price), 0) as total FROM bookings WHERE user_id = ? AND status != "cancelled"'
  ).bind(userId).first<{ count: number; total: number }>()

  return c.json({ user, stats })
})

// DELETE /api/auth/me — suppression RGPD
auth.delete('/me', requireAuth, async (c) => {
  const userId = c.get('userId')
  await c.env.DB.prepare('DELETE FROM users WHERE id = ?').bind(userId).run()
  return c.json({ message: 'Votre compte a bien été supprimé. À bientôt !' })
})

export default auth
