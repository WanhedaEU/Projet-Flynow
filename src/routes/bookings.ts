import { Hono } from 'hono'
import { requireAuth } from './auth'

type Bindings = { DB: D1Database }

const bookings = new Hono<{ Bindings: Bindings, Variables: { userId: number } }>()

// Générer une référence de réservation unique
function generateReference(): string {
  const now = new Date()
  const year = now.getFullYear()
  const rand = Math.random().toString(36).substring(2, 7).toUpperCase()
  return `FN-${year}-${rand}`
}

// POST /api/bookings — créer une réservation
bookings.post('/', requireAuth, async (c) => {
  const userId = c.get('userId')
  const body = await c.req.json().catch(() => null)
  if (!body) return c.json({ error: 'Corps de requête invalide.' }, 400)

  const {
    flight_id,
    cabin_class = 'economy',
    passenger_first_name,
    passenger_last_name,
    passenger_email,
    passenger_passport = '',
    passenger_nationality = '',
    seats_count = 1,
    consent
  } = body

  // Validation serveur
  const errors: Record<string, string> = {}
  if (!flight_id) errors.flight_id = 'Identifiant du vol requis.'
  if (!passenger_first_name?.trim()) errors.passenger_first_name = 'Prénom requis.'
  if (!passenger_last_name?.trim()) errors.passenger_last_name = 'Nom requis.'
  if (!passenger_email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(passenger_email)) {
    errors.passenger_email = 'Email passager invalide.'
  }
  if (!consent) errors.consent = 'Vous devez accepter le traitement de vos données.'
  if (!['economy', 'business'].includes(cabin_class)) errors.cabin_class = 'Classe invalide.'
  if (seats_count < 1 || seats_count > 9) errors.seats_count = 'Nombre de sièges invalide (1-9).'

  if (Object.keys(errors).length > 0) {
    return c.json({ error: 'Données invalides.', fields: errors }, 422)
  }

  // Vérifier le vol et la disponibilité
  const flight = await c.env.DB.prepare(`
    SELECT id, price_economy, price_business, seats_economy_remaining, seats_business_remaining, status
    FROM flights WHERE id = ? AND status = 'scheduled'
  `).bind(flight_id).first<{
    id: number; price_economy: number; price_business: number;
    seats_economy_remaining: number; seats_business_remaining: number; status: string
  }>()

  if (!flight) return c.json({ error: 'Vol introuvable ou indisponible.' }, 404)

  const seatsField = cabin_class === 'business' ? 'seats_business_remaining' : 'seats_economy_remaining'
  const remaining = cabin_class === 'business' ? flight.seats_business_remaining : flight.seats_economy_remaining
  const unitPrice = cabin_class === 'business' ? flight.price_business : flight.price_economy
  const totalPrice = unitPrice * seats_count

  if (remaining < seats_count) {
    return c.json({ error: `Seulement ${remaining} siège(s) disponible(s) en classe ${cabin_class}.` }, 409)
  }

  // Créer la réservation (transaction)
  const reference = generateReference()

  await c.env.DB.prepare(`
    INSERT INTO bookings 
      (reference, user_id, flight_id, cabin_class, passenger_first_name, passenger_last_name,
       passenger_email, passenger_passport, passenger_nationality, seats_count, total_price, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed')
  `).bind(
    reference, userId, flight_id, cabin_class,
    passenger_first_name.trim(), passenger_last_name.trim(),
    passenger_email.toLowerCase(), passenger_passport.trim(),
    passenger_nationality.trim(), seats_count, totalPrice
  ).run()

  // Décrémenter les sièges disponibles
  await c.env.DB.prepare(
    `UPDATE flights SET ${seatsField} = ${seatsField} - ? WHERE id = ?`
  ).bind(seats_count, flight_id).run()

  // Récupérer la réservation complète avec infos vol
  const booking = await c.env.DB.prepare(`
    SELECT 
      b.id, b.reference, b.cabin_class, b.passenger_first_name, b.passenger_last_name,
      b.passenger_email, b.seats_count, b.total_price, b.status, b.created_at,
      f.flight_number, f.origin, f.origin_code, f.destination, f.destination_code,
      f.departure_at, f.arrival_at, f.duration_min, f.airline, f.aircraft
    FROM bookings b
    JOIN flights f ON b.flight_id = f.id
    WHERE b.reference = ?
  `).bind(reference).first()

  return c.json({
    message: 'Réservation confirmée avec succès !',
    booking
  }, 201)
})

// GET /api/bookings — liste des réservations de l'utilisateur
bookings.get('/', requireAuth, async (c) => {
  const userId = c.get('userId')
  const results = await c.env.DB.prepare(`
    SELECT 
      b.id, b.reference, b.cabin_class, b.passenger_first_name, b.passenger_last_name,
      b.seats_count, b.total_price, b.status, b.created_at,
      f.flight_number, f.origin, f.origin_code, f.destination, f.destination_code,
      f.departure_at, f.arrival_at, f.duration_min, f.airline, f.aircraft
    FROM bookings b
    JOIN flights f ON b.flight_id = f.id
    WHERE b.user_id = ?
    ORDER BY b.created_at DESC
  `).bind(userId).all()

  return c.json({ bookings: results.results })
})

// GET /api/bookings/:reference — détail d'une réservation
bookings.get('/:reference', requireAuth, async (c) => {
  const userId = c.get('userId')
  const reference = c.req.param('reference')

  const booking = await c.env.DB.prepare(`
    SELECT 
      b.*, f.flight_number, f.origin, f.origin_code, f.destination, f.destination_code,
      f.departure_at, f.arrival_at, f.duration_min, f.airline, f.aircraft
    FROM bookings b
    JOIN flights f ON b.flight_id = f.id
    WHERE b.reference = ? AND b.user_id = ?
  `).bind(reference, userId).first()

  if (!booking) return c.json({ error: 'Réservation introuvable.' }, 404)
  return c.json({ booking })
})

// DELETE /api/bookings/:reference — annuler une réservation
bookings.delete('/:reference', requireAuth, async (c) => {
  const userId = c.get('userId')
  const reference = c.req.param('reference')

  const booking = await c.env.DB.prepare(`
    SELECT b.id, b.flight_id, b.seats_count, b.cabin_class, b.status
    FROM bookings b WHERE b.reference = ? AND b.user_id = ?
  `).bind(reference, userId).first<{
    id: number; flight_id: number; seats_count: number; cabin_class: string; status: string
  }>()

  if (!booking) return c.json({ error: 'Réservation introuvable.' }, 404)
  if (booking.status === 'cancelled') return c.json({ error: 'Cette réservation est déjà annulée.' }, 409)

  // Annuler et libérer les sièges
  await c.env.DB.prepare('UPDATE bookings SET status = ? WHERE id = ?')
    .bind('cancelled', booking.id).run()

  const seatsField = booking.cabin_class === 'business' ? 'seats_business_remaining' : 'seats_economy_remaining'
  await c.env.DB.prepare(
    `UPDATE flights SET ${seatsField} = ${seatsField} + ? WHERE id = ?`
  ).bind(booking.seats_count, booking.flight_id).run()

  return c.json({ message: 'Réservation annulée avec succès.' })
})

export default bookings
