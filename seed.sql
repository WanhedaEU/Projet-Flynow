-- ============================================================
-- FlyNow - Données de test (seed)
-- ============================================================

-- Utilisateur de test (mot de passe : "Test1234!" haché ci-dessous)
-- Le hash correspond à "Test1234!" via PBKDF2/SHA-256 (généré par l'app)
INSERT OR IGNORE INTO users (email, name, password_hash, gdpr_consent, gdpr_consent_at)
VALUES ('demo@flynow.fr', 'Marie Dupont', 'DEMO_HASH_PLACEHOLDER', 1, CURRENT_TIMESTAMP);

-- ============================
-- Vols Paris → Nice
-- ============================
INSERT OR IGNORE INTO flights 
  (flight_number, origin, origin_code, destination, destination_code, departure_at, arrival_at, duration_min, airline, aircraft, price_economy, price_business, seats_economy, seats_business, seats_economy_remaining, seats_business_remaining)
VALUES
  ('AF7201', 'Paris Charles de Gaulle', 'CDG', 'Nice Côte d''Azur', 'NCE', datetime('now', '+1 day', 'start of day', '+8 hours'), datetime('now', '+1 day', 'start of day', '+9 hours', '+40 minutes'), 100, 'Air France', 'Airbus A320', 89.00, 289.00, 150, 20, 142, 18),
  ('AF7203', 'Paris Charles de Gaulle', 'CDG', 'Nice Côte d''Azur', 'NCE', datetime('now', '+1 day', 'start of day', '+14 hours'), datetime('now', '+1 day', 'start of day', '+15 hours', '+45 minutes'), 105, 'Air France', 'Airbus A321', 75.00, 249.00, 150, 20, 130, 15),
  ('U27601', 'Paris Orly', 'ORY', 'Nice Côte d''Azur', 'NCE', datetime('now', '+1 day', 'start of day', '+11 hours'), datetime('now', '+1 day', 'start of day', '+12 hours', '+35 minutes'), 95, 'easyJet', 'Airbus A319', 49.99, 159.00, 156, 0, 100, 0),

-- ============================
-- Vols Paris → Londres
-- ============================
  ('AF1280', 'Paris Charles de Gaulle', 'CDG', 'Londres Heathrow', 'LHR', datetime('now', '+2 days', 'start of day', '+9 hours'), datetime('now', '+2 days', 'start of day', '+9 hours', '+55 minutes'), 55, 'Air France', 'Airbus A320', 120.00, 390.00, 150, 24, 120, 20),
  ('BA303',  'Paris Charles de Gaulle', 'CDG', 'Londres Heathrow', 'LHR', datetime('now', '+2 days', 'start of day', '+13 hours'), datetime('now', '+2 days', 'start of day', '+13 hours', '+50 minutes'), 50, 'British Airways', 'Boeing 737', 145.00, 420.00, 150, 30, 98, 22),

-- ============================
-- Vols Paris → New York
-- ============================
  ('AF011',  'Paris Charles de Gaulle', 'CDG', 'New York JFK', 'JFK', datetime('now', '+3 days', 'start of day', '+10 hours'), datetime('now', '+3 days', 'start of day', '+19 hours', '+30 minutes'), 570, 'Air France', 'Boeing 777-300ER', 399.00, 1299.00, 280, 50, 210, 35),
  ('AA100',  'Paris Charles de Gaulle', 'CDG', 'New York JFK', 'JFK', datetime('now', '+3 days', 'start of day', '+13 hours'), datetime('now', '+3 days', 'start of day', '+22 hours'), 540, 'American Airlines', 'Boeing 787-9', 365.00, 1150.00, 240, 48, 180, 40),

-- ============================
-- Vols Paris → Barcelone
-- ============================
  ('VY8001', 'Paris Orly', 'ORY', 'Barcelone El Prat', 'BCN', datetime('now', '+1 day', 'start of day', '+7 hours'), datetime('now', '+1 day', 'start of day', '+8 hours', '+55 minutes'), 115, 'Vueling', 'Airbus A320', 39.99, 129.00, 180, 0, 150, 0),
  ('AF1580', 'Paris Charles de Gaulle', 'CDG', 'Barcelone El Prat', 'BCN', datetime('now', '+2 days', 'start of day', '+15 hours'), datetime('now', '+2 days', 'start of day', '+16 hours', '+55 minutes'), 115, 'Air France', 'Airbus A318', 95.00, 295.00, 120, 18, 100, 14),

-- ============================
-- Vols Paris → Madrid
-- ============================
  ('IB3453', 'Paris Charles de Gaulle', 'CDG', 'Madrid Barajas', 'MAD', datetime('now', '+1 day', 'start of day', '+12 hours'), datetime('now', '+1 day', 'start of day', '+14 hours', '+05 minutes'), 125, 'Iberia', 'Airbus A320', 85.00, 265.00, 150, 24, 110, 18),

-- ============================
-- Vols Paris → Rome
-- ============================
  ('AF1250', 'Paris Charles de Gaulle', 'CDG', 'Rome Fiumicino', 'FCO', datetime('now', '+4 days', 'start of day', '+8 hours'), datetime('now', '+4 days', 'start of day', '+10 hours'), 120, 'Air France', 'Airbus A321', 110.00, 345.00, 150, 20, 120, 16),
  ('AZ319',  'Paris Charles de Gaulle', 'CDG', 'Rome Fiumicino', 'FCO', datetime('now', '+5 days', 'start of day', '+11 hours'), datetime('now', '+5 days', 'start of day', '+13 hours', '+10 minutes'), 130, 'ITA Airways', 'Airbus A220', 98.00, 310.00, 140, 22, 95, 19),

-- ============================
-- Vols Paris → Lisbonne
-- ============================
  ('TP447',  'Paris Charles de Gaulle', 'CDG', 'Lisbonne Humberto Delgado', 'LIS', datetime('now', '+3 days', 'start of day', '+9 hours'), datetime('now', '+3 days', 'start of day', '+11 hours', '+20 minutes'), 140, 'TAP Air Portugal', 'Airbus A321neo', 115.00, 360.00, 170, 28, 140, 22),

-- ============================
-- Vols Nice → Paris
-- ============================
  ('AF7202', 'Nice Côte d''Azur', 'NCE', 'Paris Charles de Gaulle', 'CDG', datetime('now', '+1 day', 'start of day', '+17 hours'), datetime('now', '+1 day', 'start of day', '+18 hours', '+45 minutes'), 105, 'Air France', 'Airbus A320', 89.00, 289.00, 150, 20, 135, 16);

-- Réservation de test pour le compte démo
INSERT OR IGNORE INTO bookings 
  (reference, user_id, flight_id, cabin_class, passenger_first_name, passenger_last_name, passenger_email, passenger_passport, passenger_nationality, seats_count, total_price, status)
VALUES
  ('FN-2024-001', 1, 1, 'economy', 'Marie', 'Dupont', 'demo@flynow.fr', 'FR1234567', 'Française', 1, 89.00, 'confirmed'),
  ('FN-2024-002', 1, 6, 'business', 'Marie', 'Dupont', 'demo@flynow.fr', 'FR1234567', 'Française', 1, 1299.00, 'confirmed');
