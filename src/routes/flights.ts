import { Hono } from 'hono'

type Bindings = { DB: D1Database }

const flights = new Hono<{ Bindings: Bindings }>()

// GET /api/flights/search?origin=&destination=&date=&cabin_class=
flights.get('/search', async (c) => {
  const { origin, destination, date, cabin_class = 'economy' } = c.req.query()

  if (!origin || !destination) {
    return c.json({ error: 'Les paramètres origin et destination sont requis.' }, 400)
  }

  // Recherche flexible : code IATA ou nom de ville (insensible à la casse)
  const originUpper = origin.trim().toUpperCase()
  const destUpper = destination.trim().toUpperCase()

  let query = `
    SELECT 
      id, flight_number, origin, origin_code, destination, destination_code,
      departure_at, arrival_at, duration_min, airline, aircraft,
      price_economy, price_business,
      seats_economy_remaining, seats_business_remaining,
      status
    FROM flights
    WHERE status = 'scheduled'
    AND (
      UPPER(origin_code) = ? OR UPPER(origin) LIKE ?
    )
    AND (
      UPPER(destination_code) = ? OR UPPER(destination) LIKE ?
    )
  `
  const params: string[] = [
    originUpper, `%${origin.trim().toUpperCase()}%`,
    destUpper, `%${destination.trim().toUpperCase()}%`
  ]

  // Filtrer par date si fournie
  if (date) {
    query += ` AND DATE(departure_at) = DATE(?)`
    params.push(date)
  }

  // Filtrer par places disponibles selon la classe
  if (cabin_class === 'business') {
    query += ` AND seats_business_remaining > 0`
  } else {
    query += ` AND seats_economy_remaining > 0`
  }

  query += ` ORDER BY departure_at ASC`

  const results = await c.env.DB.prepare(query).bind(...params).all()

  return c.json({
    flights: results.results,
    count: results.results.length,
    searched: { origin, destination, date, cabin_class }
  })
})

// GET /api/flights/:id — détail d'un vol
flights.get('/:id', async (c) => {
  const id = c.req.param('id')
  const flight = await c.env.DB.prepare(`
    SELECT 
      id, flight_number, origin, origin_code, destination, destination_code,
      departure_at, arrival_at, duration_min, airline, aircraft,
      price_economy, price_business,
      seats_economy, seats_business,
      seats_economy_remaining, seats_business_remaining,
      status
    FROM flights WHERE id = ?
  `).bind(id).first()

  if (!flight) return c.json({ error: 'Vol introuvable.' }, 404)
  return c.json({ flight })
})

// GET /api/flights/popular — destinations populaires
flights.get('/destinations/popular', async (c) => {
  const popular = [
    { city: 'Paris', code: 'CDG', country: 'France', emoji: '🇫🇷' },
    { city: 'Nice', code: 'NCE', country: 'France', emoji: '🌴' },
    { city: 'Londres', code: 'LHR', country: 'Royaume-Uni', emoji: '🇬🇧' },
    { city: 'New York', code: 'JFK', country: 'États-Unis', emoji: '🗽' },
    { city: 'Barcelone', code: 'BCN', country: 'Espagne', emoji: '🇪🇸' },
    { city: 'Rome', code: 'FCO', country: 'Italie', emoji: '🇮🇹' },
    { city: 'Madrid', code: 'MAD', country: 'Espagne', emoji: '🇪🇸' },
    { city: 'Lisbonne', code: 'LIS', country: 'Portugal', emoji: '🇵🇹' },
  ]
  return c.json({ destinations: popular })
})

export default flights
