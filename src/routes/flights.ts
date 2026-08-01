import { Hono } from 'hono'

type Bindings = { DB: D1Database }

const flights = new Hono<{ Bindings: Bindings }>()

// ─────────────────────────────────────────────────────────────
// GET /api/flights/search
// Paramètres :
//   origin        (requis) — code IATA ou nom de ville
//   destination   (requis) — code IATA ou nom de ville
//   date          (optionnel) — YYYY-MM-DD
//   cabin_class   (optionnel) — economy | business  (défaut: economy)
//   passengers    (optionnel) — 1-9                 (défaut: 1)
//   price_max     (optionnel) — prix unitaire max en €
//   duration_max  (optionnel) — durée max en minutes
//   airline       (optionnel) — filtre compagnie (exact)
//   flexible      (optionnel) — "1" → renvoie aussi les vols ±3 jours
// ─────────────────────────────────────────────────────────────
flights.get('/search', async (c) => {
  const {
    origin, destination,
    date,
    cabin_class = 'economy',
    passengers = '1',
    price_max,
    duration_max,
    airline,
    flexible = '0',
  } = c.req.query()

  if (!origin || !destination) {
    return c.json({ error: 'Les paramètres origin et destination sont requis.' }, 400)
  }

  const pax        = Math.min(Math.max(parseInt(passengers) || 1, 1), 9)
  const originUp   = origin.trim().toUpperCase()
  const destUp     = destination.trim().toUpperCase()
  const isFlexible = flexible === '1' && !!date
  const isBusiness = cabin_class === 'business'

  // ── Construire la requête de base ──────────────────────────
  let query = `
    SELECT
      id, flight_number, origin, origin_code, destination, destination_code,
      departure_at, arrival_at, duration_min, airline, aircraft,
      price_economy, price_business,
      seats_economy, seats_business,
      seats_economy_remaining, seats_business_remaining,
      status
    FROM flights
    WHERE status = 'scheduled'
    AND (UPPER(origin_code) = ? OR UPPER(origin) LIKE ?)
    AND (UPPER(destination_code) = ? OR UPPER(destination) LIKE ?)
  `
  const params: (string | number)[] = [
    originUp, `%${originUp}%`,
    destUp,   `%${destUp}%`,
  ]

  // ── Filtre date (simple ou flexible ±3 jours) ─────────────
  if (date) {
    if (isFlexible) {
      // ±3 jours autour de la date demandée
      query += ` AND DATE(departure_at) BETWEEN DATE(?, '-3 days') AND DATE(?, '+3 days')`
      params.push(date, date)
    } else {
      query += ` AND DATE(departure_at) = DATE(?)`
      params.push(date)
    }
  }

  // ── Filtre sièges disponibles (au moins autant que pax) ───
  if (isBusiness) {
    query += ` AND seats_business_remaining >= ?`
  } else {
    query += ` AND seats_economy_remaining >= ?`
  }
  params.push(pax)

  // ── Filtre prix max ───────────────────────────────────────
  if (price_max) {
    const pmax = parseFloat(price_max)
    if (!isNaN(pmax) && pmax > 0) {
      query += isBusiness
        ? ` AND price_business <= ?`
        : ` AND price_economy <= ?`
      params.push(pmax)
    }
  }

  // ── Filtre durée max ──────────────────────────────────────
  if (duration_max) {
    const dmax = parseInt(duration_max)
    if (!isNaN(dmax) && dmax > 0) {
      query += ` AND duration_min <= ?`
      params.push(dmax)
    }
  }

  // ── Filtre compagnie ──────────────────────────────────────
  if (airline && airline.trim()) {
    query += ` AND airline = ?`
    params.push(airline.trim())
  }

  query += ` ORDER BY departure_at ASC`

  const results = await c.env.DB.prepare(query).bind(...params).all<FlightRow>()
  const flightList = results.results

  // ── Calcul des méta-données utiles côté client ────────────
  let priceMin: number | null = null
  let priceMax: number | null = null
  let durationMinVal: number | null = null
  let durationMaxVal: number | null = null

  for (const f of flightList) {
    const p = isBusiness ? f.price_business : f.price_economy
    if (priceMin === null || p < priceMin) priceMin = p
    if (priceMax === null || p > priceMax) priceMax = p
    if (durationMinVal === null || f.duration_min < durationMinVal) durationMinVal = f.duration_min
    if (durationMaxVal === null || f.duration_min > durationMaxVal) durationMaxVal = f.duration_min
  }

  // ── Vue flexible : regrouper par date pour le calendrier ──
  let byDate: Record<string, { count: number; min_price: number }> | undefined
  if (isFlexible && flightList.length) {
    byDate = {}
    for (const f of flightList) {
      const d = f.departure_at.slice(0, 10)
      const p = isBusiness ? f.price_business : f.price_economy
      if (!byDate[d]) byDate[d] = { count: 0, min_price: p }
      byDate[d].count++
      if (p < byDate[d].min_price) byDate[d].min_price = p
    }
  }

  return c.json({
    flights: flightList,
    count: flightList.length,
    meta: {
      price_min: priceMin,
      price_max: priceMax,
      duration_min: durationMinVal,
      duration_max: durationMaxVal,
    },
    by_date: byDate ?? null,
    searched: { origin, destination, date, cabin_class, passengers: pax, flexible: isFlexible },
  })
})

// ─────────────────────────────────────────────────────────────
// GET /api/flights/autocomplete?q=
// Renvoie les aéroports/villes correspondant à la saisie
// ─────────────────────────────────────────────────────────────
flights.get('/autocomplete', async (c) => {
  const q = (c.req.query('q') || '').trim().toUpperCase()
  if (q.length < 2) return c.json({ suggestions: [] })

  // On cherche dans les origines ET destinations existantes en BDD
  const rows = await c.env.DB.prepare(`
    SELECT DISTINCT origin AS city, origin_code AS code FROM flights
    WHERE UPPER(origin_code) LIKE ? OR UPPER(origin) LIKE ?
    UNION
    SELECT DISTINCT destination AS city, destination_code AS code FROM flights
    WHERE UPPER(destination_code) LIKE ? OR UPPER(destination) LIKE ?
    ORDER BY city ASC
    LIMIT 8
  `).bind(`${q}%`, `%${q}%`, `${q}%`, `%${q}%`).all<{ city: string; code: string }>()

  return c.json({ suggestions: rows.results })
})

// ─────────────────────────────────────────────────────────────
// GET /api/flights/destinations/all
// Toutes les destinations distinctes avec prix min eco + business
// ─────────────────────────────────────────────────────────────
flights.get('/destinations/all', async (c) => {
  const rows = await c.env.DB.prepare(`
    SELECT
      destination_code                    AS code,
      destination                         AS city,
      MIN(price_economy)                  AS min_price_economy,
      MIN(price_business)                 AS min_price_business,
      COUNT(*)                            AS flight_count,
      MIN(departure_at)                   AS next_departure
    FROM flights
    WHERE status = 'scheduled'
    GROUP BY destination_code, destination
    ORDER BY min_price_economy ASC
  `).all<{
    code: string; city: string;
    min_price_economy: number; min_price_business: number;
    flight_count: number; next_departure: string;
  }>()

  // Enrichit avec métadonnées pays/emoji (même table de référence que /popular)
  const META: Record<string, { country: string; emoji: string; continent: string }> = {
    CDG: { country: 'France',          emoji: '🇫🇷', continent: 'Europe'        },
    ORY: { country: 'France',          emoji: '🇫🇷', continent: 'Europe'        },
    NCE: { country: 'France',          emoji: '🌴',  continent: 'Europe'        },
    LYS: { country: 'France',          emoji: '🇫🇷', continent: 'Europe'        },
    MRS: { country: 'France',          emoji: '🇫🇷', continent: 'Europe'        },
    LHR: { country: 'Royaume-Uni',     emoji: '🇬🇧', continent: 'Europe'        },
    LGW: { country: 'Royaume-Uni',     emoji: '🇬🇧', continent: 'Europe'        },
    STN: { country: 'Royaume-Uni',     emoji: '🇬🇧', continent: 'Europe'        },
    CIA: { country: 'Italie',          emoji: '🇮🇹', continent: 'Europe'        },
    BCN: { country: 'Espagne',         emoji: '🇪🇸', continent: 'Europe'        },
    MAD: { country: 'Espagne',         emoji: '🇪🇸', continent: 'Europe'        },
    FCO: { country: 'Italie',          emoji: '🇮🇹', continent: 'Europe'        },
    MXP: { country: 'Italie',          emoji: '🇮🇹', continent: 'Europe'        },
    LIS: { country: 'Portugal',        emoji: '🇵🇹', continent: 'Europe'        },
    AMS: { country: 'Pays-Bas',        emoji: '🇳🇱', continent: 'Europe'        },
    BRU: { country: 'Belgique',        emoji: '🇧🇪', continent: 'Europe'        },
    FRA: { country: 'Allemagne',       emoji: '🇩🇪', continent: 'Europe'        },
    MUC: { country: 'Allemagne',       emoji: '🇩🇪', continent: 'Europe'        },
    VIE: { country: 'Autriche',        emoji: '🇦🇹', continent: 'Europe'        },
    ZRH: { country: 'Suisse',          emoji: '🇨🇭', continent: 'Europe'        },
    GVA: { country: 'Suisse',          emoji: '🇨🇭', continent: 'Europe'        },
    ATH: { country: 'Grèce',           emoji: '🇬🇷', continent: 'Europe'        },
    DUB: { country: 'Irlande',         emoji: '🇮🇪', continent: 'Europe'        },
    CPH: { country: 'Danemark',        emoji: '🇩🇰', continent: 'Europe'        },
    ARN: { country: 'Suède',           emoji: '🇸🇪', continent: 'Europe'        },
    JFK: { country: 'États-Unis',      emoji: '🗽',  continent: 'Amériques'     },
    LAX: { country: 'États-Unis',      emoji: '🌴',  continent: 'Amériques'     },
    MIA: { country: 'États-Unis',      emoji: '🌊',  continent: 'Amériques'     },
    ORD: { country: 'États-Unis',      emoji: '🇺🇸', continent: 'Amériques'     },
    YUL: { country: 'Canada',          emoji: '🇨🇦', continent: 'Amériques'     },
    YYZ: { country: 'Canada',          emoji: '🇨🇦', continent: 'Amériques'     },
    GRU: { country: 'Brésil',          emoji: '🇧🇷', continent: 'Amériques'     },
    BOG: { country: 'Colombie',        emoji: '🇨🇴', continent: 'Amériques'     },
    RAK: { country: 'Maroc',           emoji: '🇲🇦', continent: 'Afrique'       },
    CMN: { country: 'Maroc',           emoji: '🇲🇦', continent: 'Afrique'       },
    TUN: { country: 'Tunisie',         emoji: '🇹🇳', continent: 'Afrique'       },
    ALG: { country: 'Algérie',         emoji: '🇩🇿', continent: 'Afrique'       },
    CAI: { country: 'Égypte',          emoji: '🇪🇬', continent: 'Afrique'       },
    JNB: { country: 'Afrique du Sud',  emoji: '🇿🇦', continent: 'Afrique'       },
    NBO: { country: 'Kenya',           emoji: '🇰🇪', continent: 'Afrique'       },
    DXB: { country: 'Émirats Arabes',  emoji: '🇦🇪', continent: 'Moyen-Orient'  },
    AUH: { country: 'Émirats Arabes',  emoji: '🇦🇪', continent: 'Moyen-Orient'  },
    DOH: { country: 'Qatar',           emoji: '🇶🇦', continent: 'Moyen-Orient'  },
    IST: { country: 'Turquie',         emoji: '🇹🇷', continent: 'Moyen-Orient'  },
    NRT: { country: 'Japon',           emoji: '🇯🇵', continent: 'Asie'          },
    HND: { country: 'Japon',           emoji: '🇯🇵', continent: 'Asie'          },
    PEK: { country: 'Chine',           emoji: '🇨🇳', continent: 'Asie'          },
    PVG: { country: 'Chine',           emoji: '🇨🇳', continent: 'Asie'          },
    BKK: { country: 'Thaïlande',       emoji: '🇹🇭', continent: 'Asie'          },
    SIN: { country: 'Singapour',       emoji: '🇸🇬', continent: 'Asie'          },
    HKG: { country: 'Hong Kong',       emoji: '🇭🇰', continent: 'Asie'          },
    DEL: { country: 'Inde',            emoji: '🇮🇳', continent: 'Asie'          },
    BOM: { country: 'Inde',            emoji: '🇮🇳', continent: 'Asie'          },
    SYD: { country: 'Australie',       emoji: '🇦🇺', continent: 'Océanie'       },
    MEL: { country: 'Australie',       emoji: '🇦🇺', continent: 'Océanie'       },
  }

  const enriched = rows.results.map(r => ({
    ...r,
    country:   META[r.code]?.country   ?? 'Monde',
    emoji:     META[r.code]?.emoji     ?? '✈️',
    continent: META[r.code]?.continent ?? 'Autre',
  }))

  return c.json({ destinations: enriched, count: enriched.length })
})

// ─────────────────────────────────────────────────────────────
// GET /api/flights/destinations/popular
// ─────────────────────────────────────────────────────────────
flights.get('/destinations/popular', async (c) => {
  const popular = [
    { city: 'Paris',      code: 'CDG', country: 'France',        emoji: '🇫🇷' },
    { city: 'Nice',       code: 'NCE', country: 'France',        emoji: '🌴' },
    { city: 'Londres',    code: 'LHR', country: 'Royaume-Uni',   emoji: '🇬🇧' },
    { city: 'New York',   code: 'JFK', country: 'États-Unis',    emoji: '🗽' },
    { city: 'Barcelone',  code: 'BCN', country: 'Espagne',       emoji: '🇪🇸' },
    { city: 'Rome',       code: 'FCO', country: 'Italie',        emoji: '🇮🇹' },
    { city: 'Madrid',     code: 'MAD', country: 'Espagne',       emoji: '🇪🇸' },
    { city: 'Lisbonne',   code: 'LIS', country: 'Portugal',      emoji: '🇵🇹' },
    { city: 'Amsterdam',  code: 'AMS', country: 'Pays-Bas',      emoji: '🇳🇱' },
    { city: 'Marrakech',  code: 'RAK', country: 'Maroc',         emoji: '🇲🇦' },
    { city: 'Dubaï',      code: 'DXB', country: 'Émirats Arabes Unis', emoji: '🇦🇪' },
    { city: 'Tokyo',      code: 'NRT', country: 'Japon',         emoji: '🇯🇵' },
  ]
  return c.json({ destinations: popular })
})

// ─────────────────────────────────────────────────────────────
// GET /api/flights/:id — détail d'un vol
// (doit rester APRÈS les routes nommées pour éviter les conflits)
// ─────────────────────────────────────────────────────────────
flights.get('/:id', async (c) => {
  const id = c.req.param('id')
  if (isNaN(Number(id))) return c.json({ error: 'Identifiant invalide.' }, 400)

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

// ─── Types internes ──────────────────────────────────────────
interface FlightRow {
  id: number
  flight_number: string
  origin: string; origin_code: string
  destination: string; destination_code: string
  departure_at: string; arrival_at: string
  duration_min: number
  airline: string; aircraft: string
  price_economy: number; price_business: number
  seats_economy: number; seats_business: number
  seats_economy_remaining: number; seats_business_remaining: number
  status: string
}

export default flights
