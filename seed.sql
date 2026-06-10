-- ============================================================
-- FlyNow - Données de test (seed)
-- ============================================================

-- ── Utilisateur de démonstration ──────────────────────────
INSERT OR IGNORE INTO users (email, name, password_hash, gdpr_consent, gdpr_consent_at)
VALUES ('demo@flynow.fr', 'Marie Dupont', 'DEMO_HASH_PLACEHOLDER', 1, CURRENT_TIMESTAMP);

-- ============================================================
-- VOLS — Paris CDG → Nice NCE
-- ============================================================
INSERT OR IGNORE INTO flights
  (flight_number, origin, origin_code, destination, destination_code,
   departure_at, arrival_at, duration_min, airline, aircraft,
   price_economy, price_business, seats_economy, seats_business,
   seats_economy_remaining, seats_business_remaining)
VALUES
  ('AF7201','Paris Charles de Gaulle','CDG','Nice Côte d''Azur','NCE',
   datetime('now','+1 day','start of day','+8 hours'),
   datetime('now','+1 day','start of day','+9 hours','+40 minutes'),
   100,'Air France','Airbus A320',89.00,289.00,150,20,142,18),

  ('AF7203','Paris Charles de Gaulle','CDG','Nice Côte d''Azur','NCE',
   datetime('now','+1 day','start of day','+14 hours'),
   datetime('now','+1 day','start of day','+15 hours','+45 minutes'),
   105,'Air France','Airbus A321',75.00,249.00,150,20,130,15),

  ('U27601','Paris Orly','ORY','Nice Côte d''Azur','NCE',
   datetime('now','+1 day','start of day','+11 hours'),
   datetime('now','+1 day','start of day','+12 hours','+35 minutes'),
   95,'easyJet','Airbus A319',44.99,149.00,156,0,100,0),

  ('FR9201','Paris Beauvais','BVA','Nice Côte d''Azur','NCE',
   datetime('now','+2 days','start of day','+6 hours'),
   datetime('now','+2 days','start of day','+7 hours','+40 minutes'),
   100,'Ryanair','Boeing 737-800',29.99,0.00,189,0,150,0),

  ('AF7205','Paris Charles de Gaulle','CDG','Nice Côte d''Azur','NCE',
   datetime('now','+3 days','start of day','+9 hours'),
   datetime('now','+3 days','start of day','+10 hours','+40 minutes'),
   100,'Air France','Airbus A320',99.00,319.00,150,20,110,14),

-- ============================================================
-- VOLS — Paris CDG/ORY → Londres LHR/LGW
-- ============================================================
  ('AF1280','Paris Charles de Gaulle','CDG','Londres Heathrow','LHR',
   datetime('now','+2 days','start of day','+9 hours'),
   datetime('now','+2 days','start of day','+9 hours','+55 minutes'),
   55,'Air France','Airbus A320',120.00,390.00,150,24,120,20),

  ('BA303','Paris Charles de Gaulle','CDG','Londres Heathrow','LHR',
   datetime('now','+2 days','start of day','+13 hours'),
   datetime('now','+2 days','start of day','+13 hours','+50 minutes'),
   50,'British Airways','Boeing 737',145.00,420.00,150,30,98,22),

  ('U24850','Paris Orly','ORY','Londres Gatwick','LGW',
   datetime('now','+1 day','start of day','+7 hours'),
   datetime('now','+1 day','start of day','+7 hours','+50 minutes'),
   50,'easyJet','Airbus A320',65.00,199.00,186,0,140,0),

  ('FR1234','Paris Beauvais','BVA','Londres Stansted','STN',
   datetime('now','+3 days','start of day','+12 hours'),
   datetime('now','+3 days','start of day','+12 hours','+55 minutes'),
   55,'Ryanair','Boeing 737 MAX',39.99,0.00,189,0,160,0),

-- ============================================================
-- VOLS — Paris CDG → New York JFK
-- ============================================================
  ('AF011','Paris Charles de Gaulle','CDG','New York JFK','JFK',
   datetime('now','+3 days','start of day','+10 hours'),
   datetime('now','+3 days','start of day','+19 hours','+30 minutes'),
   570,'Air France','Boeing 777-300ER',399.00,1299.00,280,50,210,35),

  ('AA100','Paris Charles de Gaulle','CDG','New York JFK','JFK',
   datetime('now','+3 days','start of day','+13 hours'),
   datetime('now','+3 days','start of day','+22 hours'),
   540,'American Airlines','Boeing 787-9',365.00,1150.00,240,48,180,40),

  ('DL263','Paris Charles de Gaulle','CDG','New York JFK','JFK',
   datetime('now','+5 days','start of day','+11 hours'),
   datetime('now','+5 days','start of day','+20 hours','+15 minutes'),
   555,'Delta Air Lines','Airbus A350-900',345.00,1080.00,293,32,220,28),

-- ============================================================
-- VOLS — Paris → Barcelone BCN
-- ============================================================
  ('VY8001','Paris Orly','ORY','Barcelone El Prat','BCN',
   datetime('now','+1 day','start of day','+7 hours'),
   datetime('now','+1 day','start of day','+8 hours','+55 minutes'),
   115,'Vueling','Airbus A320',39.99,129.00,180,0,150,0),

  ('AF1580','Paris Charles de Gaulle','CDG','Barcelone El Prat','BCN',
   datetime('now','+2 days','start of day','+15 hours'),
   datetime('now','+2 days','start of day','+16 hours','+55 minutes'),
   115,'Air France','Airbus A318',95.00,295.00,120,18,100,14),

  ('FR5632','Paris Beauvais','BVA','Barcelone El Prat','BCN',
   datetime('now','+4 days','start of day','+6 hours'),
   datetime('now','+4 days','start of day','+7 hours','+55 minutes'),
   115,'Ryanair','Boeing 737-800',24.99,0.00,189,0,170,0),

-- ============================================================
-- VOLS — Paris → Madrid MAD
-- ============================================================
  ('IB3453','Paris Charles de Gaulle','CDG','Madrid Barajas','MAD',
   datetime('now','+1 day','start of day','+12 hours'),
   datetime('now','+1 day','start of day','+14 hours','+05 minutes'),
   125,'Iberia','Airbus A320',85.00,265.00,150,24,110,18),

  ('VY6005','Paris Orly','ORY','Madrid Barajas','MAD',
   datetime('now','+2 days','start of day','+8 hours'),
   datetime('now','+2 days','start of day','+10 hours'),
   120,'Vueling','Airbus A319',55.00,175.00,150,0,120,0),

-- ============================================================
-- VOLS — Paris → Rome FCO
-- ============================================================
  ('AF1250','Paris Charles de Gaulle','CDG','Rome Fiumicino','FCO',
   datetime('now','+4 days','start of day','+8 hours'),
   datetime('now','+4 days','start of day','+10 hours'),
   120,'Air France','Airbus A321',110.00,345.00,150,20,120,16),

  ('AZ319','Paris Charles de Gaulle','CDG','Rome Fiumicino','FCO',
   datetime('now','+5 days','start of day','+11 hours'),
   datetime('now','+5 days','start of day','+13 hours','+10 minutes'),
   130,'ITA Airways','Airbus A220',98.00,310.00,140,22,95,19),

  ('FR4102','Paris Beauvais','BVA','Rome Ciampino','CIA',
   datetime('now','+3 days','start of day','+7 hours'),
   datetime('now','+3 days','start of day','+9 hours','+05 minutes'),
   125,'Ryanair','Boeing 737-800',19.99,0.00,189,0,155,0),

-- ============================================================
-- VOLS — Paris → Lisbonne LIS
-- ============================================================
  ('TP447','Paris Charles de Gaulle','CDG','Lisbonne Humberto Delgado','LIS',
   datetime('now','+3 days','start of day','+9 hours'),
   datetime('now','+3 days','start of day','+11 hours','+20 minutes'),
   140,'TAP Air Portugal','Airbus A321neo',115.00,360.00,170,28,140,22),

  ('FR8811','Paris Beauvais','BVA','Lisbonne Humberto Delgado','LIS',
   datetime('now','+6 days','start of day','+10 hours'),
   datetime('now','+6 days','start of day','+12 hours','+15 minutes'),
   135,'Ryanair','Boeing 737 MAX',29.99,0.00,189,0,165,0),

-- ============================================================
-- VOLS — Paris → Amsterdam AMS
-- ============================================================
  ('AF1640','Paris Charles de Gaulle','CDG','Amsterdam Schiphol','AMS',
   datetime('now','+1 day','start of day','+10 hours'),
   datetime('now','+1 day','start of day','+11 hours','+20 minutes'),
   80,'Air France','Embraer E190',99.00,299.00,100,16,85,12),

  ('KL1231','Paris Charles de Gaulle','CDG','Amsterdam Schiphol','AMS',
   datetime('now','+2 days','start of day','+14 hours'),
   datetime('now','+2 days','start of day','+15 hours','+25 minutes'),
   85,'KLM','Boeing 737-700',115.00,320.00,140,24,110,20),

  ('U28001','Paris Orly','ORY','Amsterdam Schiphol','AMS',
   datetime('now','+3 days','start of day','+9 hours'),
   datetime('now','+3 days','start of day','+10 hours','+25 minutes'),
   85,'easyJet','Airbus A319',59.00,0.00,156,0,130,0),

-- ============================================================
-- VOLS — Paris → Marrakech RAK
-- ============================================================
  ('AT841','Paris Charles de Gaulle','CDG','Marrakech Menara','RAK',
   datetime('now','+2 days','start of day','+8 hours'),
   datetime('now','+2 days','start of day','+11 hours','+20 minutes'),
   200,'Royal Air Maroc','Boeing 737-800',145.00,420.00,162,12,130,10),

  ('AF1504','Paris Charles de Gaulle','CDG','Marrakech Menara','RAK',
   datetime('now','+4 days','start of day','+11 hours'),
   datetime('now','+4 days','start of day','+14 hours','+15 minutes'),
   195,'Air France','Airbus A320',169.00,490.00,150,20,120,15),

  ('FR7221','Paris Beauvais','BVA','Marrakech Menara','RAK',
   datetime('now','+5 days','start of day','+7 hours'),
   datetime('now','+5 days','start of day','+10 hours','+10 minutes'),
   190,'Ryanair','Boeing 737 MAX',49.99,0.00,189,0,155,0),

-- ============================================================
-- VOLS — Paris → Dubaï DXB
-- ============================================================
  ('EK075','Paris Charles de Gaulle','CDG','Dubaï International','DXB',
   datetime('now','+2 days','start of day','+22 hours'),
   datetime('now','+3 days','start of day','+7 hours','+30 minutes'),
   450,'Emirates','Airbus A380-800',549.00,2199.00,426,58,350,40),

  ('AF562','Paris Charles de Gaulle','CDG','Dubaï International','DXB',
   datetime('now','+4 days','start of day','+21 hours'),
   datetime('now','+5 days','start of day','+6 hours'),
   420,'Air France','Boeing 777-200ER',489.00,1890.00,270,40,220,32),

-- ============================================================
-- VOLS — Paris → Tokyo NRT
-- ============================================================
  ('AF272','Paris Charles de Gaulle','CDG','Tokyo Narita','NRT',
   datetime('now','+5 days','start of day','+11 hours'),
   datetime('now','+6 days','start of day','+6 hours','+30 minutes'),
   715,'Air France','Boeing 777-300ER',699.00,2899.00,280,50,230,38),

  ('JL416','Paris Charles de Gaulle','CDG','Tokyo Narita','NRT',
   datetime('now','+7 days','start of day','+13 hours'),
   datetime('now','+8 days','start of day','+8 hours'),
   720,'Japan Airlines','Boeing 787-9',749.00,3100.00,195,49,160,42),

-- ============================================================
-- VOLS — Nice NCE → Paris CDG
-- ============================================================
  ('AF7202','Nice Côte d''Azur','NCE','Paris Charles de Gaulle','CDG',
   datetime('now','+1 day','start of day','+17 hours'),
   datetime('now','+1 day','start of day','+18 hours','+45 minutes'),
   105,'Air France','Airbus A320',89.00,289.00,150,20,135,16),

  ('U27602','Nice Côte d''Azur','NCE','Paris Orly','ORY',
   datetime('now','+2 days','start of day','+9 hours'),
   datetime('now','+2 days','start of day','+10 hours','+40 minutes'),
   100,'easyJet','Airbus A319',54.99,0.00,156,0,120,0),

-- ============================================================
-- VOLS — Lyon LYS → Paris CDG / et liaisons inter-villes
-- ============================================================
  ('AF7350','Lyon Saint-Exupéry','LYS','Paris Charles de Gaulle','CDG',
   datetime('now','+1 day','start of day','+7 hours'),
   datetime('now','+1 day','start of day','+8 hours'),
   60,'Air France','Embraer E170',65.00,199.00,76,8,60,6),

  ('AF7351','Paris Charles de Gaulle','CDG','Lyon Saint-Exupéry','LYS',
   datetime('now','+1 day','start of day','+18 hours'),
   datetime('now','+1 day','start of day','+19 hours'),
   60,'Air France','Embraer E170',65.00,199.00,76,8,55,5),

  ('AF7420','Lyon Saint-Exupéry','LYS','Barcelone El Prat','BCN',
   datetime('now','+2 days','start of day','+11 hours'),
   datetime('now','+2 days','start of day','+12 hours','+20 minutes'),
   80,'Air France','Embraer E190',79.00,219.00,100,10,75,8),

-- ============================================================
-- VOLS — Marseille MRS → Paris / Londres
-- ============================================================
  ('AF7540','Marseille Provence','MRS','Paris Charles de Gaulle','CDG',
   datetime('now','+1 day','start of day','+8 hours'),
   datetime('now','+1 day','start of day','+9 hours','+25 minutes'),
   85,'Air France','Airbus A318',79.00,239.00,130,16,100,12),

  ('U28511','Marseille Provence','MRS','Londres Gatwick','LGW',
   datetime('now','+3 days','start of day','+10 hours'),
   datetime('now','+3 days','start of day','+11 hours','+55 minutes'),
   115,'easyJet','Airbus A320',89.00,0.00,186,0,150,0);

-- ============================================================
-- Réservations de test pour le compte démo
-- ============================================================
INSERT OR IGNORE INTO bookings
  (reference, user_id, flight_id, cabin_class,
   passenger_first_name, passenger_last_name, passenger_email,
   passenger_passport, passenger_nationality, seats_count, total_price, status)
VALUES
  ('FN-2024-001', 1, 1, 'economy',
   'Marie', 'Dupont', 'demo@flynow.fr', 'FR1234567', 'Française', 1, 89.00, 'confirmed'),
  ('FN-2024-002', 1, 10, 'business',
   'Marie', 'Dupont', 'demo@flynow.fr', 'FR1234567', 'Française', 1, 1299.00, 'confirmed');
