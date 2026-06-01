# ✈️ FlyNow – Application de réservation de vols en ligne

## Présentation du projet

FlyNow est une application web full-stack de réservation de vols. Initialement projet front-end de stage, elle a été transformée en architecture full-stack complète pour l'examen de fin de formation.

## URL de démonstration

- **Application** : https://3000-izmddqafu7sk6tsxxch1s-b32ec7bb.sandbox.novita.ai
- **Compte démo** : `demo@flynow.fr` / `Demo1234!`

## Architecture technique

### Front-end
- HTML5 sémantique, CSS3 custom (variables, grid, flexbox), JavaScript ES6+ vanilla
- Fetch API pour les appels back-end (aucun framework)
- SPA (Single Page Application) sans rechargement de page

### Back-end
- **Framework** : Hono (edge-native, Cloudflare Workers)
- **Runtime** : Cloudflare Pages + Workers
- **Base de données** : Cloudflare D1 (SQLite distribué)

### API REST

| Méthode | Route | Auth | Description |
|---------|-------|------|-------------|
| POST | `/api/auth/register` | Non | Créer un compte |
| POST | `/api/auth/login` | Non | Se connecter |
| GET | `/api/auth/me` | JWT | Profil + stats |
| DELETE | `/api/auth/me` | JWT | Supprimer son compte (RGPD) |
| GET | `/api/flights/search?origin=&destination=&date=&cabin_class=` | Non | Rechercher des vols |
| GET | `/api/flights/:id` | Non | Détail d'un vol |
| GET | `/api/flights/destinations/popular` | Non | Destinations populaires |
| POST | `/api/bookings` | JWT | Créer une réservation |
| GET | `/api/bookings` | JWT | Mes réservations |
| GET | `/api/bookings/:reference` | JWT | Détail réservation |
| DELETE | `/api/bookings/:reference` | JWT | Annuler une réservation |

## Modèle de données

```sql
users (id, email, name, password_hash, gdpr_consent, created_at)
flights (id, flight_number, origin, origin_code, destination, destination_code, 
         departure_at, arrival_at, duration_min, airline, aircraft,
         price_economy, price_business, seats_*_remaining, status)
bookings (id, reference, user_id, flight_id, cabin_class,
          passenger_*, seats_count, total_price, status, created_at)
```

## Sécurité

- **Mots de passe** : PBKDF2/SHA-256 avec salt aléatoire (équivalent bcrypt côté Workers)
- **Authentification** : JWT HS256 (expiration 7 jours), transmis en header `Authorization: Bearer`
- **Validation** : côté serveur sur toutes les routes (sanitisation, formats, doublons)
- **CORS** : configuré sur toutes les routes `/api/*`

## Qualité & Standards

### Accessibilité RGAA
- Balises sémantiques : `<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<aside>`, `<footer>`
- Attributs ARIA : `role`, `aria-label`, `aria-live`, `aria-expanded`, `aria-selected`
- Focus visible (`:focus-visible`) pour la navigation clavier
- Contrastes conformes WCAG AA
- Textes alternatifs et `aria-hidden` sur icônes décoratives
- Mode contraste élevé et mouvement réduit (`prefers-contrast`, `prefers-reduced-motion`)

### SEO
- Balises `<meta>` (description, keywords, robots)
- Open Graph (og:title, og:description, og:image)
- Hiérarchie des titres H1→H3
- `<link rel="canonical">`
- URLs lisibles

### RGPD
- Bandeau de consentement aux cookies avec accept/refus
- Consentement explicite à la création de compte et à la réservation
- Droit à la suppression : endpoint DELETE /api/auth/me

### Responsive (Mobile-First)
- CSS mobile-first avec breakpoints à 600px, 768px, 900px, 1200px
- Navigation hamburger sur mobile
- Grilles CSS flexibles (auto-fit, minmax)

## Fonctionnalités

- [x] Recherche de vols (code IATA ou nom de ville)
- [x] Filtres (compagnie) et tri (prix, durée, heure)
- [x] Sélection aller simple / aller-retour
- [x] Réservation sécurisée avec formulaire passager
- [x] Calcul automatique du prix (classe × sièges)
- [x] Création de compte avec validation serveur
- [x] Connexion / déconnexion avec JWT
- [x] Historique des réservations
- [x] Annulation de réservation
- [x] Page profil avec statistiques
- [x] Suppression de compte (RGPD)
- [x] Indicateur de force du mot de passe
- [x] Notifications toast

## Données de test

14 vols disponibles sur les routes :
- Paris CDG/ORY → Nice NCE
- Paris CDG → Londres LHR
- Paris CDG → New York JFK
- Paris ORY/CDG → Barcelone BCN
- Paris CDG → Madrid MAD
- Paris CDG → Rome FCO
- Paris CDG → Lisbonne LIS
- Nice NCE → Paris CDG

## Stack & Outils

| Catégorie | Outil |
|-----------|-------|
| Framework back-end | Hono 4.x |
| Runtime | Cloudflare Workers |
| BDD | Cloudflare D1 (SQLite) |
| Build | Vite 6 |
| Gestionnaire de processus | PM2 |
| Versioning | Git / GitHub |
| Tests API | Postman / curl |
| Design | Figma |

## Déploiement

- **Local dev** : `npm run build && pm2 start ecosystem.config.cjs`
- **Production** : Cloudflare Pages + D1 remote
- **Commandes BDD** : `npm run db:migrate:local`, `npm run db:seed`, `npm run db:reset`

## Évolutions prévues

- [ ] Paiement en ligne Stripe (mode développeur)
- [ ] Email de confirmation (Mailhog / Resend)
- [ ] Sélection de siège interactive
- [ ] Multi-escales et vols avec correspondances
- [ ] Tableau de bord administrateur

---

*Projet pédagogique – Formation Développeur Web Full-Stack*
