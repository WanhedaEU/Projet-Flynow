-- ============================================================
-- FlyNow - Schéma initial de la base de données
-- ============================================================

-- Table des utilisateurs
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  gdpr_consent INTEGER DEFAULT 0,
  gdpr_consent_at DATETIME
);

-- Table des vols
CREATE TABLE IF NOT EXISTS flights (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  flight_number TEXT NOT NULL UNIQUE,
  origin TEXT NOT NULL,
  origin_code TEXT NOT NULL,
  destination TEXT NOT NULL,
  destination_code TEXT NOT NULL,
  departure_at DATETIME NOT NULL,
  arrival_at DATETIME NOT NULL,
  duration_min INTEGER NOT NULL,
  airline TEXT NOT NULL,
  aircraft TEXT NOT NULL,
  price_economy REAL NOT NULL,
  price_business REAL NOT NULL,
  seats_economy INTEGER NOT NULL DEFAULT 150,
  seats_business INTEGER NOT NULL DEFAULT 30,
  seats_economy_remaining INTEGER NOT NULL DEFAULT 150,
  seats_business_remaining INTEGER NOT NULL DEFAULT 30,
  status TEXT NOT NULL DEFAULT 'scheduled'
);

-- Table des réservations
CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL,
  flight_id INTEGER NOT NULL,
  cabin_class TEXT NOT NULL DEFAULT 'economy',
  passenger_first_name TEXT NOT NULL,
  passenger_last_name TEXT NOT NULL,
  passenger_email TEXT NOT NULL,
  passenger_passport TEXT,
  passenger_nationality TEXT,
  seats_count INTEGER NOT NULL DEFAULT 1,
  total_price REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (flight_id) REFERENCES flights(id)
);

-- Index pour les performances
CREATE INDEX IF NOT EXISTS idx_flights_origin ON flights(origin_code);
CREATE INDEX IF NOT EXISTS idx_flights_destination ON flights(destination_code);
CREATE INDEX IF NOT EXISTS idx_flights_departure ON flights(departure_at);
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_reference ON bookings(reference);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
