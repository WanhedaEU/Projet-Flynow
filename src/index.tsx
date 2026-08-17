import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serveStatic } from 'hono/cloudflare-workers'
import authRoutes from './routes/auth'
import flightRoutes from './routes/flights'
import bookingRoutes from './routes/bookings'
import adminRoutes from './routes/admin'

type Bindings = { DB: D1Database }

const app = new Hono<{ Bindings: Bindings }>()

// CORS — toutes les routes API
app.use('/api/*', cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
}))

// Routes API
app.route('/api/auth',     authRoutes)
app.route('/api/flights',  flightRoutes)
app.route('/api/bookings', bookingRoutes)

// Interface admin (avant le catch-all SPA)
app.route('/admin', adminRoutes)
app.get('/admin/', (c) => c.redirect('/admin', 301))

// Fichiers statiques
app.use('/static/*', serveStatic({ root: './' }))

// ============================================================
// SPA — page unique catch-all
// ============================================================
app.get('*', (c) => {
  return c.html(`<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />

  <!-- SEO -->
  <title>FlyNow – Réservez vos vols en ligne</title>
  <meta name="description" content="FlyNow : trouvez et réservez vos vols au meilleur prix. Interface simple, sécurisée et accessible." />
  <meta name="keywords" content="réservation vol, billet avion, comparateur vols, voyage, FlyNow" />
  <meta name="robots" content="index, follow" />
  <meta name="author" content="FlyNow" />
  <link rel="canonical" href="/" />

  <!-- Open Graph -->
  <meta property="og:title" content="FlyNow – Réservez vos vols en ligne" />
  <meta property="og:description" content="Trouvez et réservez vos vols au meilleur prix avec FlyNow." />
  <meta property="og:type" content="website" />

  <!-- Favicon -->
  <link rel="icon" href="/static/favicon.svg" type="image/svg+xml" />

  <!-- Styles -->
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" />
  <link rel="stylesheet" href="/static/style.css" />

  <!-- Cookie consent init -->
  <script>window.__cookiesAccepted = localStorage.getItem('fn_cookies') === 'accepted';</script>
</head>
<body>

<!-- ── Lien d'évitement (accessibilité) ───────────────────── -->
<a href="#main-content" class="skip-link">Aller au contenu principal</a>

<!-- ── Bandeau cookies RGPD ───────────────────────────────── -->
<div id="cookie-banner" class="cookie-banner" role="dialog" aria-label="Consentement aux cookies" style="display:none;">
  <div class="cookie-content">
    <p><i class="fas fa-cookie-bite" aria-hidden="true"></i>
      FlyNow utilise des cookies pour améliorer votre expérience et sécuriser votre compte.
      <a href="#" id="link-mentions">En savoir plus</a>.
    </p>
    <div class="cookie-actions">
      <button id="btn-accept-cookies" class="btn btn-primary btn-sm">Accepter</button>
      <button id="btn-refuse-cookies" class="btn btn-ghost btn-sm">Refuser</button>
    </div>
  </div>
</div>

<!-- ============================================================
     HEADER / NAVIGATION
     ============================================================ -->
<header class="site-header" role="banner">
  <nav class="container nav" aria-label="Navigation principale">

    <!-- Logo -->
    <a href="/" class="nav-logo" id="nav-logo" aria-label="FlyNow — Retour à l'accueil">
      <i class="fas fa-plane" aria-hidden="true"></i>
      FlyNow
    </a>

    <!-- Liens desktop -->
    <div class="nav-links" role="menubar">
      <button class="nav-link" role="menuitem" data-section="home" id="nav-home">
        <i class="fas fa-home" aria-hidden="true"></i> Accueil
      </button>
      <button class="nav-link" role="menuitem" data-section="search" id="nav-search">
        <i class="fas fa-search" aria-hidden="true"></i> Rechercher
      </button>
      <button class="nav-link" role="menuitem" data-section="destinations" id="nav-destinations">
        <i class="fas fa-globe" aria-hidden="true"></i> Destinations
      </button>
      <!-- Dropdown "À propos" -->
      <div class="nav-dropdown-wrap" id="nav-dropdown-wrap">
        <button class="nav-link nav-dropdown-trigger" id="nav-dropdown-btn" aria-haspopup="true" aria-expanded="false">
          <i class="fas fa-ellipsis-h" aria-hidden="true"></i> Plus
          <i class="fas fa-chevron-down nav-dropdown-arrow" aria-hidden="true"></i>
        </button>
        <div class="nav-dropdown" id="nav-dropdown" role="menu">
          <button class="nav-dropdown-item" role="menuitem" data-section="about">
            <i class="fas fa-info-circle"></i> À propos
          </button>
          <button class="nav-dropdown-item" role="menuitem" data-section="how">
            <i class="fas fa-route"></i> Comment ça marche
          </button>
          <button class="nav-dropdown-item" role="menuitem" data-section="faq">
            <i class="fas fa-question-circle"></i> FAQ
          </button>
          <button class="nav-dropdown-item" role="menuitem" data-section="airlines">
            <i class="fas fa-plane"></i> Compagnies
          </button>
          <div class="nav-dropdown-divider"></div>
          <button class="nav-dropdown-item" role="menuitem" data-section="contact">
            <i class="fas fa-envelope"></i> Contact
          </button>
        </div>
      </div>
      <button class="nav-link" role="menuitem" data-section="bookings" id="nav-bookings" style="display:none;">
        <i class="fas fa-ticket-alt" aria-hidden="true"></i> Mes réservations
      </button>
      <button class="nav-link" role="menuitem" data-section="profile" id="nav-profile" style="display:none;">
        <i class="fas fa-user" aria-hidden="true"></i> Profil
      </button>
    </div>

    <!-- Actions auth desktop -->
    <div class="nav-actions">
      <!-- Non connecté -->
      <div id="nav-guest">
        <button class="btn btn-outline btn-sm" id="btn-nav-login">
          <i class="fas fa-sign-in-alt" aria-hidden="true"></i> Connexion
        </button>
        <button class="btn btn-primary btn-sm" id="btn-nav-register">
          <i class="fas fa-user-plus" aria-hidden="true"></i> Inscription
        </button>
      </div>
      <!-- Connecté -->
      <div id="nav-user-info" style="display:none;">
        <span class="nav-user" id="nav-username">
          <i class="fas fa-user-circle" aria-hidden="true"></i>
          <span id="nav-user-name">Utilisateur</span>
        </span>
        <button class="btn btn-ghost btn-sm" id="btn-nav-logout">
          <i class="fas fa-sign-out-alt" aria-hidden="true"></i> Déconnexion
        </button>
      </div>
    </div>

    <!-- Hamburger mobile -->
    <button class="nav-hamburger" id="nav-hamburger" aria-label="Ouvrir le menu" aria-expanded="false" aria-controls="nav-mobile">
      <span></span><span></span><span></span>
    </button>
  </nav>
</header>

<!-- Menu mobile -->
<div id="nav-overlay" class="nav-overlay" aria-hidden="true"></div>
<nav class="nav-mobile" id="nav-mobile" aria-label="Menu mobile" aria-hidden="true">
  <button class="nav-mobile-link" data-section="home">
    <i class="fas fa-home" aria-hidden="true"></i> Accueil
  </button>
  <button class="nav-mobile-link" data-section="search">
    <i class="fas fa-search" aria-hidden="true"></i> Rechercher un vol
  </button>
  <button class="nav-mobile-link" data-section="destinations">
    <i class="fas fa-globe" aria-hidden="true"></i> Destinations
  </button>
  <div class="nav-mobile-divider" style="margin:.25rem 0;opacity:.3;"></div>
  <button class="nav-mobile-link" data-section="about">
    <i class="fas fa-info-circle" aria-hidden="true"></i> À propos
  </button>
  <button class="nav-mobile-link" data-section="how">
    <i class="fas fa-route" aria-hidden="true"></i> Comment ça marche
  </button>
  <button class="nav-mobile-link" data-section="faq">
    <i class="fas fa-question-circle" aria-hidden="true"></i> FAQ
  </button>
  <button class="nav-mobile-link" data-section="airlines">
    <i class="fas fa-plane" aria-hidden="true"></i> Compagnies partenaires
  </button>
  <button class="nav-mobile-link" data-section="contact">
    <i class="fas fa-envelope" aria-hidden="true"></i> Contact
  </button>
  <button class="nav-mobile-link" data-section="bookings" id="nav-mobile-bookings" style="display:none;">
    <i class="fas fa-ticket-alt" aria-hidden="true"></i> Mes réservations
  </button>
  <button class="nav-mobile-link" data-section="profile" id="nav-mobile-profile" style="display:none;">
    <i class="fas fa-user" aria-hidden="true"></i> Mon profil
  </button>
  <div class="nav-mobile-divider"></div>
  <div id="nav-mobile-guest">
    <button class="nav-mobile-link" id="btn-mobile-login">
      <i class="fas fa-sign-in-alt" aria-hidden="true"></i> Connexion
    </button>
    <button class="nav-mobile-link" id="btn-mobile-register">
      <i class="fas fa-user-plus" aria-hidden="true"></i> Inscription
    </button>
  </div>
  <div id="nav-mobile-user" style="display:none;">
    <button class="nav-mobile-link" id="btn-mobile-logout">
      <i class="fas fa-sign-out-alt" aria-hidden="true"></i> Déconnexion
    </button>
  </div>
</nav>

<!-- ============================================================
     MAIN — Conteneur SPA
     ============================================================ -->
<main id="main-content">

  <!-- ======================================================
       SECTION HOME — Page d'accueil
       ====================================================== -->
  <section id="section-home" aria-label="Page d'accueil">

    <!-- HERO — photo de fond + formulaire intégré -->
    <section class="hero" aria-labelledby="hero-title">
      <!-- Photo animée Ken Burns dans son propre wrapper (overflow:hidden isolé) -->
      <div class="hero-bg" aria-hidden="true">
        <div class="hero-bg-img"></div>
      </div>
      <!-- Gradient overlay par-dessus la photo -->
      <div class="hero-gradient-overlay" aria-hidden="true"></div>
      <div class="container">
        <div class="hero-inner">

          <!-- Badge -->
          <div class="hero-eyebrow">
            <i class="fas fa-bolt" aria-hidden="true"></i>
            Réservation instantanée &nbsp;·&nbsp; Sans frais cachés
          </div>

          <!-- Titre -->
          <h1 id="hero-title">
            Trouvez votre vol,<br>
            réservez <span class="accent">en quelques clics</span>
          </h1>

          <p class="hero-subtitle">
            Application full-stack de réservation de vols — recherche en temps réel,
            compte personnel sécurisé, gestion de vos réservations et annulations.
          </p>

          <!-- ── SEARCH CARD intégrée dans le hero ──────────── -->
          <div class="search-hero-card" id="hero-search-card">
            <form id="search-form" novalidate aria-label="Formulaire de recherche de vols">

              <!-- Onglets -->
              <div class="search-tabs" role="tablist" aria-label="Type de voyage">
                <button type="button" class="tab-btn active" role="tab" aria-selected="true"
                        data-tab="oneway" id="tab-oneway">
                  <i class="fas fa-plane" aria-hidden="true"></i> Aller simple
                </button>
                <button type="button" class="tab-btn" role="tab" aria-selected="false"
                        data-tab="roundtrip" id="tab-roundtrip">
                  <i class="fas fa-exchange-alt" aria-hidden="true"></i> Aller-retour
                </button>
              </div>

              <!-- Champs de recherche -->
              <div class="search-fields">
                <!-- Départ -->
                <div class="form-group" style="position:relative;">
                  <label for="origin" class="form-label">Départ <span aria-hidden="true">*</span></label>
                  <div class="input-with-icon">
                    <i class="fas fa-plane-departure input-icon" aria-hidden="true"></i>
                    <input type="text" id="origin" name="origin" class="form-input"
                           placeholder="Ville ou code IATA" autocomplete="off"
                           required aria-required="true" aria-describedby="origin-hint" />
                  </div>
                  <span id="origin-hint" class="input-hint">Ex : Paris, CDG, Nice, NCE</span>
                  <div class="autocomplete-list" id="ac-origin" role="listbox" style="display:none;" aria-label="Suggestions de départ"></div>
                </div>

                <!-- Swap -->
                <button type="button" class="swap-btn" id="btn-swap" aria-label="Inverser départ et arrivée">
                  <i class="fas fa-right-left" aria-hidden="true"></i>
                </button>

                <!-- Arrivée -->
                <div class="form-group" style="position:relative;">
                  <label for="destination" class="form-label">Arrivée <span aria-hidden="true">*</span></label>
                  <div class="input-with-icon">
                    <i class="fas fa-plane-arrival input-icon" aria-hidden="true"></i>
                    <input type="text" id="destination" name="destination" class="form-input"
                           placeholder="Ville ou code IATA" autocomplete="off"
                           required aria-required="true" aria-describedby="destination-hint" />
                  </div>
                  <span id="destination-hint" class="input-hint">Ex : Londres, LHR, New York, JFK</span>
                  <div class="autocomplete-list" id="ac-destination" role="listbox" style="display:none;" aria-label="Suggestions d'arrivée"></div>
                </div>

                <!-- Date départ -->
                <div class="form-group">
                  <label for="departure-date" class="form-label">Date départ <span aria-hidden="true">*</span></label>
                  <div class="input-with-icon">
                    <i class="fas fa-calendar input-icon" aria-hidden="true"></i>
                    <input type="date" id="departure-date" name="departure_date" class="form-input"
                           required aria-required="true" />
                  </div>
                </div>

                <!-- Date retour (aller-retour) -->
                <div class="form-group" id="return-date-group" style="display:none;">
                  <label for="return-date" class="form-label">Date retour</label>
                  <div class="input-with-icon">
                    <i class="fas fa-calendar-check input-icon" aria-hidden="true"></i>
                    <input type="date" id="return-date" name="return_date" class="form-input" />
                  </div>
                </div>

                <!-- Passagers -->
                <div class="form-group">
                  <label for="passengers" class="form-label">Passagers</label>
                  <div class="input-with-icon">
                    <i class="fas fa-users input-icon" aria-hidden="true"></i>
                    <select id="passengers" name="passengers" class="form-input form-select" aria-label="Nombre de passagers">
                      <option value="1">1 passager</option>
                      <option value="2">2 passagers</option>
                      <option value="3">3 passagers</option>
                      <option value="4">4 passagers</option>
                      <option value="5">5 passagers</option>
                      <option value="6">6 passagers</option>
                    </select>
                  </div>
                </div>

                <!-- Classe -->
                <div class="form-group">
                  <label for="cabin-class" class="form-label">Classe</label>
                  <div class="input-with-icon">
                    <i class="fas fa-star input-icon" aria-hidden="true"></i>
                    <select id="cabin-class" name="cabin_class" class="form-input form-select" aria-label="Classe de cabine">
                      <option value="economy">Économique</option>
                      <option value="business">Business</option>
                    </select>
                  </div>
                </div>
              </div>

              <!-- Options -->
              <div class="search-options">
                <label class="checkbox-group" style="cursor:pointer;">
                  <input type="checkbox" id="flexible-search" name="flexible" />
                  <span class="form-label-inline" style="font-size:.85rem;">
                    <i class="fas fa-calendar-week" aria-hidden="true" style="color:var(--color-primary);margin-right:.25rem;"></i>
                    Dates flexibles ±3 jours
                  </span>
                </label>
              </div>

              <!-- Bouton recherche -->
              <div class="search-actions">
                <button type="submit" class="btn btn-primary btn-xl" id="btn-search" style="min-width:220px;">
                  <i class="fas fa-search" aria-hidden="true"></i>
                  Rechercher un vol
                </button>
                <button type="button" class="btn btn-outline-white btn-xl" id="hero-btn-register" style="background:rgba(29,78,216,.08);color:var(--color-primary);border-color:var(--color-primary);">
                  <i class="fas fa-user-plus" aria-hidden="true"></i>
                  Créer un compte
                </button>
              </div>

            </form>
          </div>

          <!-- Stats animées (valeurs remplies en JS depuis API) -->
          <div class="hero-stats" role="list">
            <div class="hero-stat" role="listitem">
              <div class="hero-stat-value"><span id="stat-flights">38</span><span style="font-size:.6em;opacity:.7;">+</span></div>
              <div class="hero-stat-label">Vols disponibles</div>
            </div>
            <div class="hero-stat" role="listitem">
              <div class="hero-stat-value"><span id="stat-destinations">17</span></div>
              <div class="hero-stat-label">Destinations</div>
            </div>
            <div class="hero-stat" role="listitem">
              <div class="hero-stat-value"><span id="stat-min-price">Dès 20 €</span></div>
              <div class="hero-stat-label">Prix mini</div>
            </div>
            <div class="hero-stat" role="listitem">
              <div class="hero-stat-value">100<span style="font-size:.6em;opacity:.7;">%</span></div>
              <div class="hero-stat-label">Sécurisé</div>
            </div>
          </div>

        </div><!-- /hero-inner -->
      </div><!-- /container -->

      <!-- Vague décorative -->
      <div class="hero-wave" aria-hidden="true">
        <svg viewBox="0 0 1440 60" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M0,40 C360,80 1080,0 1440,40 L1440,60 L0,60 Z" fill="#f8fafc"/>
        </svg>
      </div>
    </section>

    <!-- BANDEAU CONFIANCE -->
    <section class="trust-section reveal" aria-label="Nos engagements">
      <div class="container">
        <div class="trust-grid">
          <div class="trust-item">
            <div class="trust-icon"><i class="fas fa-lock" aria-hidden="true"></i></div>
            <div class="trust-label">Paiement sécurisé</div>
            <div class="trust-sub">Vos données sont protégées</div>
          </div>
          <div class="trust-item">
            <div class="trust-icon"><i class="fas fa-headset" aria-hidden="true"></i></div>
            <div class="trust-label">Support 7j/7</div>
            <div class="trust-sub">Toujours disponible</div>
          </div>
          <div class="trust-item">
            <div class="trust-icon"><i class="fas fa-medal" aria-hidden="true"></i></div>
            <div class="trust-label">Meilleur prix garanti</div>
            <div class="trust-sub">On rembourse la différence</div>
          </div>
          <div class="trust-item">
            <div class="trust-icon"><i class="fas fa-undo" aria-hidden="true"></i></div>
            <div class="trust-label">Annulation facile</div>
            <div class="trust-sub">Depuis votre espace</div>
          </div>
        </div>
      </div>
    </section>

    <!-- OFFRES DU MOMENT -->
    <section class="deals-section reveal" aria-labelledby="deals-title">
      <div class="container">
        <h2 id="deals-title" class="section-title">Offres du moment</h2>
        <p class="section-subtitle">Des prix exceptionnels, disponibles pour une durée limitée.</p>
        <div class="deals-grid" id="deals-grid">
          <!-- Squelettes chargement -->
          <div class="deal-card"><div class="deal-photo skeleton" style="height:160px;"></div><div class="deal-body"><div class="skeleton" style="height:20px;margin-bottom:8px;"></div><div class="skeleton" style="height:14px;width:60%;"></div></div></div>
          <div class="deal-card"><div class="deal-photo skeleton" style="height:160px;"></div><div class="deal-body"><div class="skeleton" style="height:20px;margin-bottom:8px;"></div><div class="skeleton" style="height:14px;width:60%;"></div></div></div>
          <div class="deal-card"><div class="deal-photo skeleton" style="height:160px;"></div><div class="deal-body"><div class="skeleton" style="height:20px;margin-bottom:8px;"></div><div class="skeleton" style="height:14px;width:60%;"></div></div></div>
        </div>
      </div>
    </section>

    <!-- DESTINATIONS POPULAIRES -->
    <section class="destinations-section reveal" aria-labelledby="dest-title">
      <div class="container">
        <div class="section-header">
          <h2 id="dest-title" class="section-title">Destinations populaires</h2>
          <button class="btn btn-outline btn-sm" id="btn-shuffle-dest" aria-label="Mélanger les destinations">
            <i class="fas fa-random" aria-hidden="true"></i> Mélanger
          </button>
        </div>
        <div class="destinations-grid" id="destinations-grid">
          <div class="dest-card"><div class="dest-photo skeleton" style="aspect-ratio:3/4;"></div></div>
          <div class="dest-card"><div class="dest-photo skeleton" style="aspect-ratio:3/4;"></div></div>
          <div class="dest-card"><div class="dest-photo skeleton" style="aspect-ratio:3/4;"></div></div>
          <div class="dest-card"><div class="dest-photo skeleton" style="aspect-ratio:3/4;"></div></div>
        </div>
      </div>
    </section>

    <!-- AVANTAGES -->
    <section class="features-section reveal" aria-labelledby="features-title">
      <div class="container">
        <h2 id="features-title" class="section-title">Ce que fait FlyNow</h2>
        <p class="section-subtitle">Un projet full-stack complet : de la recherche de vols à la gestion sécurisée des réservations.</p>
        <div class="features-grid">
          <article class="feature-card" aria-labelledby="feat1-title">
            <div class="feature-icon" aria-hidden="true"><i class="fas fa-search"></i></div>
            <h3 id="feat1-title" class="feature-title">Recherche de vols</h3>
            <p class="feature-desc">Origine, destination, date, classe, passagers. Autocomplétion IATA et ville. Filtres par prix, durée, compagnie. Tri instantané en mémoire — sans rechargement.</p>
          </article>
          <article class="feature-card" aria-labelledby="feat2-title">
            <div class="feature-icon" aria-hidden="true"><i class="fas fa-user-lock"></i></div>
            <h3 id="feat2-title" class="feature-title">Authentification sécurisée</h3>
            <p class="feature-desc">Inscription avec consentement RGPD explicite. Mots de passe hachés PBKDF2-SHA256 (100 000 itérations). Sessions JWT HS256 signées, valides 7 jours.</p>
          </article>
          <article class="feature-card" aria-labelledby="feat3-title">
            <div class="feature-icon" aria-hidden="true"><i class="fas fa-ticket-alt"></i></div>
            <h3 id="feat3-title" class="feature-title">Réservation réelle</h3>
            <p class="feature-desc">Référence unique FN-2026-XXXXX générée côté serveur. Prix recalculé par le back-end. Sièges vérifiés et décrémentés en base D1 à chaque réservation confirmée.</p>
          </article>
          <article class="feature-card" aria-labelledby="feat4-title">
            <div class="feature-icon" aria-hidden="true"><i class="fas fa-list-check"></i></div>
            <h3 id="feat4-title" class="feature-title">Gestion des réservations</h3>
            <p class="feature-desc">Historique complet, de la plus récente à la plus ancienne. Annulation avec restitution des sièges et conservation de la trace pour la traçabilité.</p>
          </article>
          <article class="feature-card" aria-labelledby="feat5-title">
            <div class="feature-icon" aria-hidden="true"><i class="fas fa-database"></i></div>
            <h3 id="feat5-title" class="feature-title">Base de données relationnelle</h3>
            <p class="feature-desc">3 tables SQLite (users, flights, bookings), clés étrangères, contraintes d'intégrité, ON DELETE CASCADE, index sur les colonnes les plus interrogées.</p>
          </article>
          <article class="feature-card" aria-labelledby="feat6-title">
            <div class="feature-icon" aria-hidden="true"><i class="fas fa-balance-scale"></i></div>
            <h3 id="feat6-title" class="feature-title">RGPD &amp; accessibilité</h3>
            <p class="feature-desc">Consentement obligatoire à l'inscription, droit à l'effacement (suppression en cascade). HTML sémantique, skip link, :focus-visible, prefers-reduced-motion.</p>
          </article>
        </div>
      </div>
    </section>

    <!-- BANDEAU PROJET DWWM -->
    <section class="dwwm-banner-section reveal" aria-labelledby="dwwm-banner-title">
      <div class="container">
        <div class="dwwm-banner">
          <div class="dwwm-banner-icon"><i class="fas fa-graduation-cap"></i></div>
          <div class="dwwm-banner-text">
            <h2 id="dwwm-banner-title">Projet DWWM — Session 2026</h2>
            <p>FlyNow est le projet présenté par <strong>Adam Belhassan Coenne</strong> pour l'obtention du Titre Professionnel <strong>Développeur Web et Web Mobile</strong> — Educatel Skill and you, 23/06/2026. Il couvre l'ensemble des compétences front-end et back-end du référentiel.</p>
          </div>
          <div class="dwwm-banner-actions">
            <button class="btn btn-primary" data-section="about">
              <i class="fas fa-user-graduate" aria-hidden="true"></i> À propos
            </button>
            <button class="btn btn-outline" data-section="how">
              <i class="fas fa-layer-group" aria-hidden="true"></i> Architecture
            </button>
          </div>
        </div>
      </div>
    </section>

  </section><!-- /section-home -->

  <!-- ======================================================
       SECTION RECHERCHE — Nouvelle version immersive
       ====================================================== -->
  <section id="section-search" class="sp-section" aria-labelledby="search-title" style="display:none;">

    <!-- ── Hero avec photo de fond ── -->
    <div class="sp-hero">
      <div class="sp-hero-bg"></div>
      <div class="sp-hero-overlay"></div>
      <div class="container sp-hero-inner">

        <!-- Badge + titre -->
        <div class="sp-hero-text">
          <div class="sp-hero-badge">
            <i class="fas fa-bolt"></i> Recherche instantanée
          </div>
          <h1 id="search-title" class="sp-hero-title">
            Où voulez-vous<br><span class="sp-hero-accent">voyager ?</span>
          </h1>
          <p class="sp-hero-sub">Comparez des centaines de vols en temps réel — prix transparents, sans frais cachés.</p>
        </div>

        <!-- Carte formulaire principale -->
        <div class="sp-card" role="search" aria-label="Formulaire de recherche de vols">

          <!-- Onglets type de voyage -->
          <div class="sp-tabs" role="tablist" aria-label="Type de voyage">
            <button type="button" class="sp-tab active" role="tab" aria-selected="true"
                    data-tab="oneway" id="tab-oneway-sa">
              <i class="fas fa-plane"></i> Aller simple
            </button>
            <button type="button" class="sp-tab" role="tab" aria-selected="false"
                    data-tab="roundtrip" id="tab-roundtrip-sa">
              <i class="fas fa-exchange-alt"></i> Aller-retour
            </button>
            <div class="sp-tab-divider"></div>
            <!-- Sélecteur passagers compact intégré dans les tabs -->
            <button type="button" class="sp-pax-trigger" id="sp-pax-trigger" aria-haspopup="true" aria-expanded="false">
              <i class="fas fa-user-friends"></i>
              <span id="sp-pax-label">1 passager</span>
              <i class="fas fa-chevron-down sp-pax-arrow"></i>
            </button>
            <!-- Dropdown passagers -->
            <div class="sp-pax-panel" id="sp-pax-panel" role="dialog" aria-label="Sélection des passagers">
              <div class="sp-pax-row">
                <div class="sp-pax-info">
                  <i class="fas fa-user"></i>
                  <div>
                    <div class="sp-pax-type">Adultes</div>
                    <div class="sp-pax-age">12 ans et plus</div>
                  </div>
                </div>
                <div class="sp-pax-counter">
                  <button type="button" class="sp-pax-btn" data-pax="adult" data-dir="-1" aria-label="Retirer un adulte">−</button>
                  <span class="sp-pax-val" id="sp-pax-adult">1</span>
                  <button type="button" class="sp-pax-btn" data-pax="adult" data-dir="1" aria-label="Ajouter un adulte">+</button>
                </div>
              </div>
              <div class="sp-pax-row">
                <div class="sp-pax-info">
                  <i class="fas fa-child"></i>
                  <div>
                    <div class="sp-pax-type">Enfants</div>
                    <div class="sp-pax-age">2 à 11 ans</div>
                  </div>
                </div>
                <div class="sp-pax-counter">
                  <button type="button" class="sp-pax-btn" data-pax="child" data-dir="-1" aria-label="Retirer un enfant">−</button>
                  <span class="sp-pax-val" id="sp-pax-child">0</span>
                  <button type="button" class="sp-pax-btn" data-pax="child" data-dir="1" aria-label="Ajouter un enfant">+</button>
                </div>
              </div>
              <div class="sp-pax-row">
                <div class="sp-pax-info">
                  <i class="fas fa-baby"></i>
                  <div>
                    <div class="sp-pax-type">Bébés</div>
                    <div class="sp-pax-age">Moins de 2 ans</div>
                  </div>
                </div>
                <div class="sp-pax-counter">
                  <button type="button" class="sp-pax-btn" data-pax="infant" data-dir="-1" aria-label="Retirer un bébé">−</button>
                  <span class="sp-pax-val" id="sp-pax-infant">0</span>
                  <button type="button" class="sp-pax-btn" data-pax="infant" data-dir="1" aria-label="Ajouter un bébé">+</button>
                </div>
              </div>
              <div class="sp-pax-divider"></div>
              <!-- Sélecteur classe dans le panel passagers -->
              <div class="sp-pax-class">
                <div class="sp-pax-type" style="margin-bottom:.5rem;"><i class="fas fa-star" style="color:#f59e0b;margin-right:.4rem;"></i>Classe de voyage</div>
                <div class="sp-class-pills" role="radiogroup" aria-label="Classe de cabine">
                  <button type="button" class="sp-class-pill active" data-class="economy">Économique</button>
                  <button type="button" class="sp-class-pill" data-class="business">Business</button>
                  <button type="button" class="sp-class-pill" data-class="first">Première</button>
                </div>
              </div>
              <button type="button" class="btn btn-primary w-full" id="sp-pax-confirm" style="margin-top:1rem;">
                <i class="fas fa-check"></i> Confirmer
              </button>
            </div>
          </div>

          <!-- Formulaire principal -->
          <form id="search-form-standalone" novalidate>
            <div class="sp-fields-row">

              <!-- Départ -->
              <div class="sp-field-wrap sp-field-origin" style="position:relative;">
                <label for="origin-sa" class="sp-field-label">
                  <i class="fas fa-plane-departure"></i> Départ
                </label>
                <input type="text" id="origin-sa" class="sp-field-input"
                       placeholder="Ville ou aéroport" autocomplete="off" required aria-required="true" />
                <span class="sp-field-hint">Ex : Paris, CDG</span>
                <div class="autocomplete-list" id="ac-origin-sa" role="listbox" style="display:none;"></div>
              </div>

              <!-- Bouton swap -->
              <button type="button" class="sp-swap-btn" id="btn-swap-sa" aria-label="Inverser départ et arrivée">
                <i class="fas fa-right-left"></i>
              </button>

              <!-- Arrivée -->
              <div class="sp-field-wrap sp-field-dest" style="position:relative;">
                <label for="destination-sa" class="sp-field-label">
                  <i class="fas fa-plane-arrival"></i> Destination
                </label>
                <input type="text" id="destination-sa" class="sp-field-input"
                       placeholder="Ville ou aéroport" autocomplete="off" required aria-required="true" />
                <span class="sp-field-hint">Ex : Londres, LHR</span>
                <div class="autocomplete-list" id="ac-destination-sa" role="listbox" style="display:none;"></div>
              </div>

              <!-- Séparateur -->
              <div class="sp-field-sep"></div>

              <!-- Date départ -->
              <div class="sp-field-wrap sp-field-date">
                <label for="departure-date-sa" class="sp-field-label">
                  <i class="fas fa-calendar-alt"></i> Départ
                </label>
                <input type="date" id="departure-date-sa" class="sp-field-input" required aria-required="true" />
              </div>

              <!-- Date retour (aller-retour) -->
              <div class="sp-field-wrap sp-field-date" id="return-date-group-sa" style="display:none;">
                <label for="return-date-sa" class="sp-field-label">
                  <i class="fas fa-calendar-check"></i> Retour
                </label>
                <input type="date" id="return-date-sa" class="sp-field-input" />
              </div>

              <!-- hidden pour compat avec le reste du JS -->
              <input type="hidden" id="passengers-sa" value="1" />
              <input type="hidden" id="cabin-class-sa" value="economy" />

            </div>

            <!-- Options + bouton sous le formulaire -->
            <div class="sp-options-row">
              <label class="sp-checkbox-wrap">
                <input type="checkbox" id="flexible-search-sa" />
                <span class="sp-checkbox-custom"></span>
                <span class="sp-checkbox-label">
                  <i class="fas fa-calendar-week" style="color:var(--primary);"></i>
                  Dates flexibles ±3 jours
                </span>
              </label>
              <div class="sp-options-sep"></div>
              <label class="sp-checkbox-wrap">
                <input type="checkbox" id="sp-direct-only" />
                <span class="sp-checkbox-custom"></span>
                <span class="sp-checkbox-label">
                  <i class="fas fa-route" style="color:#10b981;"></i>
                  Vols directs uniquement
                </span>
              </label>
              <div class="sp-selected-class-display" id="sp-class-display">
                <i class="fas fa-star" style="color:#f59e0b;"></i>
                <span id="sp-class-display-text">Économique</span>
              </div>
              <!-- Bouton search — dans la barre d'options pour toujours rester visible -->
              <button type="submit" class="sp-search-btn" id="btn-search-sa" aria-label="Rechercher un vol">
                <i class="fas fa-search"></i>
                <span>Rechercher</span>
              </button>
            </div>
          </form>
        </div>

      </div>
    </div>

    <!-- ── Destinations populaires ── -->
    <div class="sp-popular">
      <div class="container">

        <!-- En-tête section -->
        <div class="sp-popular-header">
          <div>
            <h2 class="sp-popular-title">
              <i class="fas fa-fire-alt" style="color:#ef4444;"></i>
              Destinations populaires
            </h2>
            <p class="sp-popular-sub">Les routes les plus réservées cette semaine depuis Paris</p>
          </div>
          <button class="btn btn-outline btn-sm" data-section="destinations">
            <i class="fas fa-globe"></i> Voir toutes
          </button>
        </div>

        <!-- Grille routes populaires -->
        <div class="sp-routes-grid" id="sp-routes-grid">
          <!-- Injecté par renderPopularRoutes() -->
          <div class="sp-route-skeleton"></div>
          <div class="sp-route-skeleton"></div>
          <div class="sp-route-skeleton"></div>
          <div class="sp-route-skeleton"></div>
          <div class="sp-route-skeleton"></div>
          <div class="sp-route-skeleton"></div>
        </div>

      </div>
    </div>

    <!-- ── Inspiration "Je ne sais pas où aller" ── -->
    <div class="sp-inspire">
      <div class="container">
        <div class="sp-inspire-inner">
          <div class="sp-inspire-icon">
            <i class="fas fa-magic"></i>
          </div>
          <div class="sp-inspire-text">
            <h3>Vous ne savez pas où aller ?</h3>
            <p>Laissez-vous surprendre — explorez toutes nos destinations avec les meilleurs prix du moment.</p>
          </div>
          <button class="btn btn-primary sp-inspire-btn" data-section="destinations">
            <i class="fas fa-random"></i> Explorer les destinations
          </button>
        </div>
      </div>
    </div>

    <!-- ── Avantages rapides ── -->
    <div class="sp-trust-bar">
      <div class="container sp-trust-grid">
        <div class="sp-trust-item">
          <i class="fas fa-shield-alt"></i>
          <span>Paiement sécurisé</span>
        </div>
        <div class="sp-trust-item">
          <i class="fas fa-tags"></i>
          <span>Prix transparents</span>
        </div>
        <div class="sp-trust-item">
          <i class="fas fa-bolt"></i>
          <span>Confirmation instantanée</span>
        </div>
        <div class="sp-trust-item">
          <i class="fas fa-leaf"></i>
          <span>Empreinte CO₂ affichée</span>
        </div>
        <div class="sp-trust-item">
          <i class="fas fa-headset"></i>
          <span>Support 7j/7</span>
        </div>
      </div>
    </div>

  </section>

  <!-- ======================================================
       SECTION DESTINATIONS — toutes les destinations + prix
       ====================================================== -->
  <section id="section-destinations" class="destinations-section" style="display:none;" aria-labelledby="dest-page-title">

    <!-- Hero bande -->
    <div class="dest-page-hero">
      <div class="container">
        <h1 id="dest-page-title" class="dest-page-title">
          <i class="fas fa-globe" aria-hidden="true"></i>
          Toutes nos destinations
        </h1>
        <p class="dest-page-subtitle">Explorez le monde — vols disponibles au meilleur prix</p>

        <!-- Barre recherche rapide -->
        <div class="dest-page-search">
          <div class="dest-search-input-wrap">
            <i class="fas fa-search" aria-hidden="true"></i>
            <input type="text" id="dest-filter-text" placeholder="Rechercher une ville, un pays…" class="dest-search-input" autocomplete="off" />
          </div>
          <select id="dest-filter-continent" class="dest-filter-select" aria-label="Filtrer par continent">
            <option value="">Tous les continents</option>
            <option value="Europe">🌍 Europe</option>
            <option value="Amériques">🌎 Amériques</option>
            <option value="Afrique">🌍 Afrique</option>
            <option value="Moyen-Orient">🌏 Moyen-Orient</option>
            <option value="Asie">🌏 Asie</option>
            <option value="Océanie">🌏 Océanie</option>
          </select>
          <select id="dest-filter-sort" class="dest-filter-select" aria-label="Trier par">
            <option value="price_asc">Prix croissant</option>
            <option value="price_desc">Prix décroissant</option>
            <option value="alpha">Alphabétique</option>
          </select>
        </div>
      </div>
    </div>

    <div class="container">

      <!-- Compteur -->
      <div class="dest-page-count" id="dest-page-count">
        <span id="dest-count-num">—</span> destination(s) trouvée(s)
      </div>

      <!-- Grille -->
      <div class="dest-all-grid" id="dest-all-grid" aria-live="polite" aria-label="Liste des destinations">
        <!-- Skeleton loader -->
        <div class="dest-all-skeleton" aria-hidden="true"></div>
        <div class="dest-all-skeleton" aria-hidden="true"></div>
        <div class="dest-all-skeleton" aria-hidden="true"></div>
        <div class="dest-all-skeleton" aria-hidden="true"></div>
        <div class="dest-all-skeleton" aria-hidden="true"></div>
        <div class="dest-all-skeleton" aria-hidden="true"></div>
      </div>

      <!-- Message aucun résultat -->
      <div class="dest-empty" id="dest-empty" style="display:none;">
        <i class="fas fa-plane-slash" aria-hidden="true"></i>
        <p>Aucune destination ne correspond à votre recherche.</p>
        <button class="btn btn-primary" onclick="document.getElementById('dest-filter-text').value=''; document.getElementById('dest-filter-continent').value=''; loadDestinationsAll();">
          Réinitialiser les filtres
        </button>
      </div>

    </div>
  </section><!-- /section-destinations -->

  <!-- ======================================================
       SECTION RÉSULTATS
       ====================================================== -->
  <section id="section-results" class="results-section" style="display:none;" aria-labelledby="results-title">
    <div class="container">

      <!-- Topbar résumé (cliquable → retour search) -->
      <div class="results-topbar" id="results-topbar" style="display:none;" role="button" tabindex="0" aria-label="Modifier la recherche" id="btn-topbar-edit">
        <div class="search-summary" id="search-summary"></div>
        <div style="display:flex;align-items:center;gap:1rem;flex-wrap:wrap;">
          <div class="results-count" id="results-count"></div>
          <span class="topbar-edit-hint"><i class="fas fa-pencil-alt" aria-hidden="true"></i> Modifier</span>
        </div>
      </div>

      <!-- Calendrier flexible -->
      <div class="flexible-calendar" id="flexible-calendar" style="display:none;" aria-label="Vue calendrier flexible">
        <div class="calendar-title">
          <i class="fas fa-calendar-alt" aria-hidden="true"></i>
          Choisissez la date la plus avantageuse
        </div>
        <div class="calendar-days" id="calendar-days" role="listbox" aria-label="Dates disponibles"></div>
      </div>

      <!-- Layout 2 colonnes : sidebar filtres + liste vols -->
      <div class="results-layout">

        <!-- ── SIDEBAR FILTRES (desktop) ─────────────────── -->
        <aside class="filters-sidebar" id="filters-sidebar" aria-label="Filtres de recherche">
          <div class="filters-sidebar-title">
            <span><i class="fas fa-sliders-h" style="margin-right:.4em;" aria-hidden="true"></i>Filtres</span>
            <button class="btn btn-ghost btn-sm" id="btn-reset-filters-inner" style="font-size:.7rem;padding:.2rem .5rem;">
              Réinitialiser
            </button>
          </div>

          <!-- Tri -->
          <div class="filter-section">
            <div class="filter-group-title"><i class="fas fa-sort" aria-hidden="true"></i> Trier par</div>
            <label for="sort-select" class="sr-only">Trier les résultats</label>
            <select id="sort-select" class="form-input form-select" style="font-size:.85rem;padding:.5rem .75rem .5rem 1rem;" aria-label="Trier les résultats">
              <option value="price_asc">💰 Prix croissant</option>
              <option value="price_desc">Prix décroissant</option>
              <option value="duration_asc">⏱ Durée (+ court)</option>
              <option value="departure_asc">🌅 Départ (+ tôt)</option>
              <option value="departure_desc">🌙 Départ (+ tard)</option>
            </select>
          </div>

          <!-- Prix -->
          <div class="filter-section">
            <div class="filter-group-title"><i class="fas fa-euro-sign" aria-hidden="true"></i> Prix max (par pers.)</div>
            <input type="range" id="filter-price-max" class="range-slider" min="0" max="2000" value="2000"
                   aria-label="Prix maximum" aria-valuenow="2000" aria-valuemin="0" aria-valuemax="2000" />
            <div class="range-value" id="range-price-max-label">2 000 €</div>
          </div>

          <!-- Durée -->
          <div class="filter-section">
            <div class="filter-group-title"><i class="fas fa-clock" aria-hidden="true"></i> Durée max</div>
            <input type="range" id="filter-duration-max" class="range-slider" min="30" max="900" value="900"
                   aria-label="Durée maximum" aria-valuenow="900" aria-valuemin="30" aria-valuemax="900" />
            <div class="range-value" id="range-duration-max-label">15h00</div>
          </div>

          <!-- Horaires -->
          <div class="filter-section">
            <div class="filter-group-title"><i class="fas fa-sun" aria-hidden="true"></i> Horaire de départ</div>
            <div class="time-slots" role="group" aria-label="Créneaux horaires" style="flex-direction:column;gap:.4rem;">
              <label class="time-slot-label" style="border-radius:var(--radius-md);">
                <input type="checkbox" class="time-slot-cb" value="morning" checked /> 🌅 Matin (6h–12h)
              </label>
              <label class="time-slot-label" style="border-radius:var(--radius-md);">
                <input type="checkbox" class="time-slot-cb" value="afternoon" checked /> ☀️ Après-midi (12h–18h)
              </label>
              <label class="time-slot-label" style="border-radius:var(--radius-md);">
                <input type="checkbox" class="time-slot-cb" value="evening" checked /> 🌆 Soir (18h–24h)
              </label>
              <label class="time-slot-label" style="border-radius:var(--radius-md);">
                <input type="checkbox" class="time-slot-cb" value="night" checked /> 🌙 Nuit (0h–6h)
              </label>
            </div>
          </div>

          <!-- Compagnie -->
          <div class="filter-section">
            <div class="filter-group-title"><i class="fas fa-plane" aria-hidden="true"></i> Compagnie</div>
            <select id="filter-airline" class="form-input form-select" style="font-size:.85rem;padding:.5rem .75rem .5rem 1rem;" aria-label="Filtrer par compagnie">
              <option value="">Toutes les compagnies</option>
            </select>
          </div>
        </aside>

        <!-- ── COLONNE PRINCIPALE ─────────────────────────── -->
        <div class="results-main">

          <!-- Contrôles mobile (filtres + tri) -->
          <div class="results-controls">
            <div class="controls-left">
              <button class="btn btn-outline btn-sm" id="btn-toggle-filters" aria-expanded="false" aria-controls="filters-panel">
                <i class="fas fa-sliders-h" aria-hidden="true"></i>
                Filtres
                <span class="active-filters-badge" id="active-filters-count" style="display:none;background:var(--color-accent);color:#fff;padding:.1rem .4rem;border-radius:99px;font-size:.7rem;margin-left:.2rem;"></span>
              </button>
              <button class="btn btn-ghost btn-sm" id="btn-reset-filters" style="display:none;">
                <i class="fas fa-times" aria-hidden="true"></i> Réinitialiser
              </button>
              <button class="btn btn-ghost btn-sm" id="btn-back-search">
                <i class="fas fa-arrow-left" aria-hidden="true"></i> Nouvelle recherche
              </button>
            </div>
          </div>

          <!-- Panneau filtres mobile (collapse) -->
          <div class="filters-panel" id="filters-panel" role="region" aria-label="Filtres (mobile)">
            <div class="filters-grid">
              <div>
                <div class="filter-group-title"><i class="fas fa-euro-sign" aria-hidden="true"></i> Prix max</div>
                <input type="range" id="filter-price-max-m" class="range-slider" min="0" max="2000" value="2000" aria-label="Prix max mobile" />
                <div class="range-value" id="range-price-max-label-m">2 000 €</div>
              </div>
              <div>
                <div class="filter-group-title"><i class="fas fa-clock" aria-hidden="true"></i> Durée max</div>
                <input type="range" id="filter-duration-max-m" class="range-slider" min="30" max="900" value="900" aria-label="Durée max mobile" />
                <div class="range-value" id="range-duration-max-label-m">15h00</div>
              </div>
              <div>
                <div class="filter-group-title"><i class="fas fa-plane" aria-hidden="true"></i> Compagnie</div>
                <select id="filter-airline-m" class="form-input form-select" aria-label="Compagnie mobile">
                  <option value="">Toutes</option>
                </select>
              </div>
            </div>
            <div style="text-align:right;margin-top:1rem;">
              <button class="btn btn-ghost btn-sm" id="btn-reset-filters-inner">
                <i class="fas fa-undo" aria-hidden="true"></i> Réinitialiser
              </button>
            </div>
          </div>

          <!-- Liste des vols -->
          <div id="flights-list" class="flights-list" role="list" aria-live="polite" aria-label="Résultats de recherche"></div>
        </div>

      </div><!-- /results-layout -->
    </div>
  </section>

  <!-- ======================================================
       SECTION RÉSERVATION
       ====================================================== -->
  <section id="section-booking" class="booking-section" style="display:none;" aria-labelledby="booking-title">
    <div class="container">
      <div style="margin-bottom:1.5rem;">
        <button class="btn btn-ghost btn-sm" id="btn-back-results">
          <i class="fas fa-arrow-left" aria-hidden="true"></i> Retour aux résultats
        </button>
      </div>

      <h2 id="booking-title" class="section-title" style="text-align:left;">Réserver votre vol</h2>

      <div class="booking-grid">
        <!-- Formulaire passager -->
        <div class="booking-form-card">
          <h3 style="font-size:1.1rem;font-weight:700;margin-bottom:1.5rem;padding-bottom:.75rem;border-bottom:1px solid var(--color-border);">
            <i class="fas fa-user" style="color:var(--color-primary);margin-right:.5rem;" aria-hidden="true"></i>
            Informations du passager
          </h3>

          <form id="booking-form" novalidate aria-label="Formulaire de réservation">
            <div style="display:flex;flex-direction:column;gap:1rem;">
              <div class="form-row">
                <div class="form-group">
                  <label for="booking-first-name" class="form-label">Prénom <span aria-hidden="true">*</span></label>
                  <div class="input-with-icon">
                    <i class="fas fa-user input-icon" aria-hidden="true"></i>
                    <input type="text" id="booking-first-name" class="form-input"
                           placeholder="Marie" required aria-required="true" />
                  </div>
                </div>
                <div class="form-group">
                  <label for="booking-last-name" class="form-label">Nom <span aria-hidden="true">*</span></label>
                  <div class="input-with-icon">
                    <i class="fas fa-user input-icon" aria-hidden="true"></i>
                    <input type="text" id="booking-last-name" class="form-input"
                           placeholder="Dupont" required aria-required="true" />
                  </div>
                </div>
              </div>

              <div class="form-group">
                <label for="booking-email" class="form-label">Email du passager <span aria-hidden="true">*</span></label>
                <div class="input-with-icon">
                  <i class="fas fa-envelope input-icon" aria-hidden="true"></i>
                  <input type="email" id="booking-email" class="form-input"
                         placeholder="marie@exemple.fr" required aria-required="true" />
                </div>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label for="booking-passport" class="form-label">N° passeport <span style="color:var(--color-text-muted);font-weight:400;">(optionnel)</span></label>
                  <div class="input-with-icon">
                    <i class="fas fa-id-card input-icon" aria-hidden="true"></i>
                    <input type="text" id="booking-passport" class="form-input" placeholder="FR1234567" />
                  </div>
                </div>
                <div class="form-group">
                  <label for="booking-nationality" class="form-label">Nationalité <span style="color:var(--color-text-muted);font-weight:400;">(optionnel)</span></label>
                  <div class="input-with-icon">
                    <i class="fas fa-globe input-icon" aria-hidden="true"></i>
                    <input type="text" id="booking-nationality" class="form-input" placeholder="Française" />
                  </div>
                </div>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label for="booking-cabin" class="form-label">Classe de cabine</label>
                  <div class="input-with-icon">
                    <i class="fas fa-star input-icon" aria-hidden="true"></i>
                    <select id="booking-cabin" class="form-input form-select" aria-label="Classe de cabine">
                      <option value="economy">Économique</option>
                      <option value="business">Business</option>
                    </select>
                  </div>
                </div>
                <div class="form-group">
                  <label for="booking-seats" class="form-label">Nombre de sièges</label>
                  <div class="input-with-icon">
                    <i class="fas fa-chair input-icon" aria-hidden="true"></i>
                    <select id="booking-seats" class="form-input form-select" aria-label="Nombre de sièges">
                      <option value="1">1 siège</option>
                      <option value="2">2 sièges</option>
                      <option value="3">3 sièges</option>
                      <option value="4">4 sièges</option>
                      <option value="5">5 sièges</option>
                    </select>
                  </div>
                </div>
              </div>

              <!-- Consentement RGPD -->
              <div class="form-group" style="background:var(--color-bg-alt);padding:1rem;border-radius:var(--radius-md);">
                <label class="checkbox-group">
                  <input type="checkbox" id="booking-consent" required aria-required="true" />
                  <span class="form-label-inline">
                    J'accepte les <a href="#" id="booking-link-cgu">conditions générales</a> et
                    la <a href="#" id="booking-link-privacy">politique de confidentialité</a>. <span aria-hidden="true">*</span>
                  </span>
                </label>
                <div class="field-error" id="booking-consent-error"></div>
              </div>

              <button type="submit" class="btn btn-primary btn-lg w-full" id="btn-confirm-booking">
                <i class="fas fa-check-circle" aria-hidden="true"></i>
                Confirmer la réservation
              </button>
            </div>
          </form>
        </div>

        <!-- Résumé vol (sidebar) -->
        <aside class="flight-summary-card" aria-label="Résumé de votre vol">
          <div class="flight-summary-title">Votre vol</div>
          <div id="booking-flight-summary">
            <div class="loading-spinner"><div class="spinner"></div></div>
          </div>
        </aside>
      </div>
    </div>
  </section>

  <!-- ======================================================
       SECTION MES RÉSERVATIONS
       ====================================================== -->
  <section id="section-bookings" class="bookings-section" style="display:none;" aria-labelledby="bookings-title">
    <div class="container">
      <h2 id="bookings-title" class="section-title" style="text-align:left;">Mes réservations</h2>
      <div id="bookings-list" aria-live="polite"></div>
    </div>
  </section>

  <!-- ======================================================
       SECTION PROFIL
       ====================================================== -->
  <section id="section-profile" class="profile-section" style="display:none;" aria-labelledby="profile-title">
    <div class="container">
      <h2 id="profile-title" class="section-title" style="text-align:left;">Mon profil</h2>
      <div class="profile-grid">

        <!-- Carte profil gauche -->
        <div>
          <div class="profile-card">
            <div class="profile-avatar" id="profile-avatar" aria-hidden="true">?</div>
            <div class="profile-name" id="profile-name">—</div>
            <div class="profile-email" id="profile-email">—</div>
            <div class="profile-stats">
              <div class="profile-stat">
                <div class="profile-stat-value" id="profile-stat-flights">0</div>
                <div class="profile-stat-label">Vols réservés</div>
              </div>
              <div class="profile-stat">
                <div class="profile-stat-value" id="profile-stat-total">0 €</div>
                <div class="profile-stat-label">Total dépensé</div>
              </div>
            </div>
            <button class="btn btn-outline w-full" id="btn-view-bookings-profile">
              <i class="fas fa-ticket-alt" aria-hidden="true"></i> Voir mes réservations
            </button>
          </div>

          <!-- Zone danger -->
          <div class="danger-zone" role="region" aria-label="Zone de danger">
            <div class="danger-zone-title"><i class="fas fa-exclamation-triangle" aria-hidden="true"></i> Supprimer mon compte</div>
            <p>Cette action est irréversible. Toutes vos données et réservations seront définitivement supprimées (droit à l'effacement RGPD).</p>
            <button class="btn btn-danger w-full" id="btn-delete-account">
              <i class="fas fa-trash" aria-hidden="true"></i> Supprimer mon compte
            </button>
          </div>
        </div>

        <!-- Infos détaillées droite -->
        <div class="profile-info-card">
          <div class="profile-info-title">Informations du compte</div>
          <div class="profile-info-row">
            <span class="profile-info-label">Nom complet</span>
            <span class="profile-info-value" id="profile-info-name">—</span>
          </div>
          <div class="profile-info-row">
            <span class="profile-info-label">Adresse e-mail</span>
            <span class="profile-info-value" id="profile-info-email">—</span>
          </div>
          <div class="profile-info-row">
            <span class="profile-info-label">Membre depuis</span>
            <span class="profile-info-value" id="profile-info-date">—</span>
          </div>
          <div class="profile-info-row">
            <span class="profile-info-label">Consentement RGPD</span>
            <span class="profile-info-value" id="profile-info-rgpd" style="color:var(--color-success);">✅ Accepté</span>
          </div>
          <div class="profile-info-row">
            <span class="profile-info-label">Sécurité</span>
            <span class="profile-info-value" style="color:var(--color-success);">
              <i class="fas fa-shield-alt" aria-hidden="true"></i> Mot de passe chiffré (PBKDF2)
            </span>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- ======================================================
       SECTION MENTIONS LÉGALES
       ====================================================== -->
  <section id="section-legal" class="legal-section" style="display:none;" aria-labelledby="legal-title">
    <div class="container">
      <div class="legal-content">
        <h2 id="legal-title">Mentions légales &amp; Politique de confidentialité</h2>

        <h3>Éditeur du projet</h3>
        <p>FlyNow est un <strong>projet pédagogique</strong> réalisé par <strong>Belhassan Coenne Adam</strong> dans le cadre du Titre Professionnel <em>Développeur Web et Web Mobile (DWWM)</em> — session 2026, centre de formation Educatel Skill and you. Il ne constitue pas une offre commerciale réelle de réservation de vols.</p>
        <ul>
          <li><strong>Auteur</strong> : Belhassan Coenne Adam</li>
          <li><strong>Formation</strong> : DWWM — Educatel Skill and you</li>
          <li><strong>Date de soutenance</strong> : 23/06/2026</li>
          <li><strong>Hébergement</strong> : Cloudflare Workers / Pages (edge serverless)</li>
          <li><strong>Code source</strong> : versionné sur Git / GitHub</li>
        </ul>

        <h3>Données personnelles (RGPD)</h3>
        <p>Conformément au Règlement Général sur la Protection des Données (RGPD — UE 2016/679), les dispositions suivantes sont appliquées :</p>
        <ul>
          <li><strong>Consentement explicite</strong> : lors de l'inscription, l'utilisateur doit cocher une case acceptant la politique de confidentialité. Le compte ne peut pas être créé sans ce consentement. La date du consentement est enregistrée en base de données (<code>gdpr_consent_at</code>).</li>
          <li><strong>Données collectées</strong> : nom, adresse e-mail, mot de passe (jamais en clair), et les données de réservations (vol, classe, nombre de sièges, référence). Aucune donnée bancaire n'est collectée.</li>
          <li><strong>Droit à l'effacement</strong> : depuis "Mon profil", l'utilisateur peut supprimer définitivement son compte. Cette suppression entraîne automatiquement la suppression de toutes ses réservations via la contrainte SQL <code>ON DELETE CASCADE</code>.</li>
          <li><strong>Finalité</strong> : les données sont utilisées exclusivement pour le fonctionnement de l'application (authentification, affichage des réservations, statistiques personnelles).</li>
          <li><strong>Partage</strong> : aucune donnée n'est transmise à des tiers.</li>
        </ul>

        <h3>Sécurité des données</h3>
        <ul>
          <li><strong>Mots de passe</strong> : hachés avec PBKDF2-SHA256, 100 000 itérations, sel aléatoire de 16 octets. Jamais stockés en clair, jamais déchiffrables.</li>
          <li><strong>Authentification</strong> : jetons JWT signés HMAC-SHA256 (HS256), expiration à 7 jours. Vérifiés par un middleware <code>requireAuth</code> sur toutes les routes sensibles.</li>
          <li><strong>Injections SQL</strong> : toutes les requêtes sont paramétrées (méthode <code>.bind()</code> de l'API D1). Aucune concaténation directe de données utilisateur dans les requêtes SQL.</li>
          <li><strong>Validation</strong> : toutes les données sont revalidées côté serveur, indépendamment de la validation côté client.</li>
          <li><strong>Transport</strong> : communications sécurisées par HTTPS (Cloudflare).</li>
          <li><strong>Énumération</strong> : un message d'erreur générique est renvoyé à la connexion (même si l'e-mail n'existe pas), pour éviter la divulgation d'informations sur les comptes existants.</li>
        </ul>

        <h3>Cookies et stockage local</h3>
        <p>FlyNow utilise uniquement le <strong>localStorage</strong> du navigateur pour conserver le jeton JWT de session entre les visites. Aucun cookie de tracking, publicitaire ou analytique n'est utilisé. Un bandeau d'information s'affiche à la première visite pour informer l'utilisateur. Son choix est mémorisé dans <code>localStorage</code>.</p>

        <h3>Périmètre de l'application</h3>
        <p>Les fonctionnalités suivantes sont <strong>hors périmètre</strong> de la version actuelle et ne sont pas implémentées :</p>
        <ul>
          <li>Paiement en ligne (prévu avec Stripe dans une version ultérieure)</li>
          <li>Envoi d'e-mails de confirmation (prévu avec un service type Mailhog/SMTP)</li>
          <li>Vols aller-retour avec correspondances réelles</li>
        </ul>
        <p>Ces choix délibérés ont permis de livrer un périmètre fonctionnel complet plutôt qu'un ensemble de fonctionnalités à moitié terminées.</p>

        <h3>Accessibilité</h3>
        <p>FlyNow a été développé avec des exigences d'accessibilité (RGAA) : balises HTML5 sémantiques, labels associés à chaque champ, <code>aria-hidden</code> sur les éléments décoratifs, lien d'évitement (<em>skip link</em>), <code>:focus-visible</code> visible, media queries <code>prefers-contrast: high</code> et <code>prefers-reduced-motion: reduce</code>.</p>

        <div style="margin-top:2rem;">
          <button class="btn btn-outline" id="btn-back-from-legal">
            <i class="fas fa-arrow-left" aria-hidden="true"></i> Retour
          </button>
        </div>
      </div>
    </div>
  </section>

  <!-- ======================================================
       SECTION ABOUT — À propos de FlyNow
       ====================================================== -->
  <section id="section-about" class="annex-section" style="display:none;" aria-labelledby="about-title">
    <div class="annex-hero about-hero">
      <div class="annex-hero-overlay"></div>
      <div class="container">
        <div class="annex-breadcrumb">
          <button class="breadcrumb-link" data-section="home"><i class="fas fa-home"></i> Accueil</button>
          <i class="fas fa-chevron-right breadcrumb-sep"></i>
          <span>À propos</span>
        </div>
        <h1 id="about-title" class="annex-hero-title">
          <i class="fas fa-user-astronaut" aria-hidden="true"></i>
          À propos de FlyNow
        </h1>
        <p class="annex-hero-sub">Un projet de fin de formation DWWM — du maquettage au déploiement en production.</p>
      </div>
    </div>

    <div class="container annex-body">

      <!-- Biographie Adam -->
      <div class="about-mission-block reveal">
        <div class="about-mission-icon"><i class="fas fa-user-graduate"></i></div>
        <div class="about-mission-text">
          <h2>Le créateur du projet</h2>
          <p>Je m'appelle <strong>Adam Belhassan Coenne</strong>, j'ai 19 ans et je suis passionné d'informatique. Mon installation au Maroc a été l'occasion de transformer cette passion en projet concret : j'ai saisi cette opportunité pour me former à distance au développement web, un domaine qui me tient particulièrement à cœur.</p>
          <p style="margin-top:1rem">J'ai délibérément choisi une formation professionnelle plutôt qu'un cursus scolaire classique — apprendre en faisant, à mon rythme, un métier que j'aime et dans lequel je compte évoluer. FlyNow est le projet que je présente pour l'obtention du <strong>Titre Professionnel Développeur Web et Web Mobile (DWWM)</strong> — session 2026, centre Educatel Skill and you.</p>
        </div>
      </div>

      <!-- Genèse du projet -->
      <div class="about-genesis-block reveal">
        <h2 class="annex-section-title">Genèse du projet</h2>
        <div class="about-genesis-timeline">
          <div class="genesis-step">
            <div class="genesis-icon" style="background:linear-gradient(135deg,#f97316,#fbbf24)"><i class="fas fa-paint-brush"></i></div>
            <div class="genesis-content">
              <h4>Version 1 — Pure front-end</h4>
              <p>FlyNow n'est pas né pour l'examen. À l'origine, c'était un projet purement front-end réalisé durant ma période en entreprise : une interface de réservation de vols, agréable visuellement, mais dont toutes les données étaient simulées. Les vols étaient codés en dur dans un fichier JavaScript, les "réservations" ne menaient nulle part, et un rafraîchissement de la page suffisait à tout effacer. C'était une vitrine, pas une application.</p>
            </div>
          </div>
          <div class="genesis-step">
            <div class="genesis-icon" style="background:linear-gradient(135deg,#1d4ed8,#3b82f6)"><i class="fas fa-server"></i></div>
            <div class="genesis-content">
              <h4>Version 2 — Transformation full-stack</h4>
              <p>Cette limite m'a laissé un sentiment d'inachevé. Une interface ne devient une véritable application que lorsqu'elle s'appuie sur un serveur et une base de données capables de mémoriser ce que font les utilisateurs. C'est exactement la compétence que la formation m'a apportée. J'ai décidé de reprendre FlyNow pour le transformer en application full-stack — repartir d'une base existante m'a semblé fidèle à la réalité du métier, où l'on hérite très souvent d'un code à faire évoluer.</p>
            </div>
          </div>
          <div class="genesis-step">
            <div class="genesis-icon" style="background:linear-gradient(135deg,#059669,#10b981)"><i class="fas fa-cloud-upload-alt"></i></div>
            <div class="genesis-content">
              <h4>Version actuelle — Déployé en production</h4>
              <p>Les données ne sont plus inventées par le navigateur ; elles proviennent d'un vrai serveur Hono, stockées durablement dans Cloudflare D1. Les actions des utilisateurs — création de compte, connexion, réservation, annulation — ont désormais des conséquences réelles et persistantes. Le tout déployé sur l'infrastructure Cloudflare Workers, accessible publiquement.</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Perspectives -->
      <div class="about-perspectives-block reveal">
        <div class="about-persp-icon"><i class="fas fa-rocket"></i></div>
        <div class="about-persp-text">
          <h2>Perspectives d'évolution</h2>
          <p>Ce diplôme représente pour moi une première étape. Deux voies m'attirent particulièrement pour la suite : <strong>l'intelligence artificielle</strong> — qui transforme en profondeur la manière de concevoir les applications — et <strong>la cybersécurité</strong>, un enjeu central du métier auquel j'ai pris goût en travaillant sur la sécurité de FlyNow.</p>
          <div class="about-persp-tags">
            <span class="persp-tag"><i class="fas fa-brain"></i> Intelligence Artificielle</span>
            <span class="persp-tag"><i class="fas fa-shield-alt"></i> Cybersécurité</span>
            <span class="persp-tag"><i class="fas fa-credit-card"></i> Paiement Stripe (prochaine version)</span>
            <span class="persp-tag"><i class="fas fa-envelope"></i> E-mails de confirmation</span>
            <span class="persp-tag"><i class="fas fa-lock"></i> JWT en secret d'environnement</span>
            <span class="persp-tag"><i class="fas fa-database"></i> Transactions atomiques D1</span>
          </div>
        </div>
      </div>

      <!-- Chiffres clés du projet -->
      <h2 class="annex-section-title reveal">Le projet en chiffres</h2>
      <div class="about-stats-grid reveal">
        <div class="about-stat-card">
          <div class="about-stat-number">38<span>+</span></div>
          <div class="about-stat-label">Vols en base D1</div>
        </div>
        <div class="about-stat-card">
          <div class="about-stat-number">3</div>
          <div class="about-stat-label">Tables SQL (users, flights, bookings)</div>
        </div>
        <div class="about-stat-card">
          <div class="about-stat-number">8</div>
          <div class="about-stat-label">Compagnies référencées</div>
        </div>
        <div class="about-stat-card">
          <div class="about-stat-number">4</div>
          <div class="about-stat-label">Scénarios de test Postman</div>
        </div>
      </div>

      <!-- Stack technique -->
      <div class="about-tech-block reveal">
        <h2>La stack technique</h2>
        <p>Un choix guidé par la cohérence avec mes acquis de formation, la modernité, et l'adéquation avec la contrainte d'hébergement serverless :</p>
        <div class="about-tech-pills">
          <span class="tech-pill"><i class="fab fa-html5"></i> HTML5 sémantique</span>
          <span class="tech-pill"><i class="fab fa-css3-alt"></i> CSS3 + Flexbox + Grid</span>
          <span class="tech-pill"><i class="fab fa-js"></i> JavaScript ES6+ vanilla</span>
          <span class="tech-pill"><i class="fas fa-fire"></i> Hono Framework</span>
          <span class="tech-pill"><i class="fas fa-code"></i> TypeScript</span>
          <span class="tech-pill"><i class="fas fa-cloud"></i> Cloudflare Workers</span>
          <span class="tech-pill"><i class="fas fa-database"></i> Cloudflare D1 / SQLite</span>
          <span class="tech-pill"><i class="fas fa-lock"></i> PBKDF2-SHA256 (100k itérations)</span>
          <span class="tech-pill"><i class="fas fa-key"></i> JWT HS256</span>
          <span class="tech-pill"><i class="fab fa-github"></i> Git + GitHub</span>
          <span class="tech-pill"><i class="fas fa-drafting-compass"></i> Figma (maquettes)</span>
          <span class="tech-pill"><i class="fas fa-vial"></i> Postman (tests API)</span>
        </div>
      </div>

      <!-- Compétences DWWM couvertes -->
      <div class="about-dwwm-block reveal">
        <h2>Compétences DWWM couvertes</h2>
        <p>Le projet couvre l'ensemble des compétences des deux activités types du référentiel :</p>
        <div class="dwwm-grid">
          <div class="dwwm-card dwwm-frontend">
            <h4><i class="fas fa-desktop"></i> Front-end</h4>
            <ul>
              <li>Structure HTML sémantique et accessible (RGAA)</li>
              <li>Design system CSS traduit en variables :root</li>
              <li>Responsive mobile-first (Flexbox, Grid, media queries)</li>
              <li>SPA avec gestion d'état JS vanille</li>
              <li>Appels asynchrones API Fetch + async/await</li>
              <li>Validation des saisies + toasts de retour utilisateur</li>
              <li>Indicateur de force mot de passe en temps réel</li>
            </ul>
          </div>
          <div class="dwwm-card dwwm-backend">
            <h4><i class="fas fa-server"></i> Back-end</h4>
            <ul>
              <li>API REST modulaire (3 ressources : /auth, /flights, /bookings)</li>
              <li>Conception BDD : dictionnaire, MCD, schéma physique, index</li>
              <li>Requêtes SQL paramétrées (protection injection)</li>
              <li>Hachage PBKDF2-SHA256 (Web Crypto API)</li>
              <li>Authentification JWT HS256 + middleware requireAuth</li>
              <li>Validation systématique côté serveur (422, 409, 401)</li>
              <li>RGPD : consentement explicite + suppression en cascade</li>
            </ul>
          </div>
        </div>
      </div>

      <div class="annex-cta-block reveal">
        <button class="btn btn-primary btn-lg" data-section="how">
          <i class="fas fa-route" aria-hidden="true"></i> Voir l'architecture
        </button>
        <button class="btn btn-outline" data-section="search">
          <i class="fas fa-search" aria-hidden="true"></i> Essayer FlyNow
        </button>
      </div>

    </div>
  </section>

  <!-- ======================================================
       SECTION HOW — Comment ça marche
       ====================================================== -->
  <section id="section-how" class="annex-section" style="display:none;" aria-labelledby="how-title">
    <div class="annex-hero how-hero">
      <div class="annex-hero-overlay"></div>
      <div class="container">
        <div class="annex-breadcrumb">
          <button class="breadcrumb-link" data-section="home"><i class="fas fa-home"></i> Accueil</button>
          <i class="fas fa-chevron-right breadcrumb-sep"></i>
          <span>Comment ça marche</span>
        </div>
        <h1 id="how-title" class="annex-hero-title">
          <i class="fas fa-layer-group" aria-hidden="true"></i>
          Architecture &amp; Fonctionnement
        </h1>
        <p class="annex-hero-sub">Une SPA client-serveur full-stack — de l'interface au déploiement edge.</p>
      </div>
    </div>

    <div class="container annex-body">

      <!-- Architecture globale -->
      <div class="how-archi-intro reveal">
        <h2>L'architecture client-serveur</h2>
        <p>FlyNow repose sur une architecture <strong>client-serveur classique</strong> avec une API REST. L'application est découpée en deux parties qui communiquent par le réseau : d'un côté le <em>client</em> (SPA dans le navigateur), de l'autre le <em>serveur</em> (Hono sur Cloudflare Workers). Le client ne touche jamais directement à la base de données — il passe systématiquement par l'API. Cette séparation centralise la sécurité côté serveur.</p>
        <div class="archi-diagram">
          <div class="archi-box archi-client">
            <i class="fas fa-desktop"></i>
            <strong>Client — SPA</strong>
            <span>HTML + CSS + JS ES6+ vanilla</span>
            <span>showSection() · api() · renderFlights()</span>
          </div>
          <div class="archi-arrow">
            <div class="archi-arrow-line"></div>
            <div class="archi-arrow-labels">
              <span>→ Requêtes HTTP (Fetch API)</span>
              <span>← Réponses JSON</span>
            </div>
          </div>
          <div class="archi-box archi-server">
            <i class="fas fa-fire"></i>
            <strong>Serveur — Hono + TypeScript</strong>
            <span>/api/auth · /api/flights · /api/bookings</span>
            <span>Cloudflare Workers (edge serverless)</span>
          </div>
          <div class="archi-arrow">
            <div class="archi-arrow-line"></div>
            <div class="archi-arrow-labels">
              <span>→ SQL préparé (binding DB)</span>
              <span>← Résultats typés</span>
            </div>
          </div>
          <div class="archi-box archi-db">
            <i class="fas fa-database"></i>
            <strong>Cloudflare D1</strong>
            <span>SQLite distribué</span>
            <span>users · flights · bookings</span>
          </div>
        </div>
      </div>

      <!-- Parcours utilisateur — étapes -->
      <h2 class="annex-section-title reveal">Parcours utilisateur en 4 étapes</h2>
      <div class="how-steps-vertical reveal">

        <div class="how-step">
          <div class="how-step-number">1</div>
          <div class="how-step-connector"></div>
          <div class="how-step-content">
            <div class="how-step-icon"><i class="fas fa-search"></i></div>
            <div class="how-step-text">
              <h3>Recherche de vols</h3>
              <p>Entrez votre origine, destination, date de départ, classe de cabine et nombre de passagers. L'autocomplétion fonctionne sur le code IATA <em>et</em> sur le nom de la ville (ex : "Paris" ou "CDG"). Le serveur ne renvoie que les vols avec suffisamment de sièges disponibles dans la classe demandée.</p>
              <div class="how-step-tips">
                <div class="how-tip"><i class="fas fa-filter"></i> Filtrez par compagnie, prix max, durée max. Triez par prix, durée ou heure de départ — sans rechargement.</div>
              </div>
            </div>
          </div>
        </div>

        <div class="how-step">
          <div class="how-step-number">2</div>
          <div class="how-step-connector"></div>
          <div class="how-step-content">
            <div class="how-step-icon"><i class="fas fa-user-plus"></i></div>
            <div class="how-step-text">
              <h3>Création de compte &amp; connexion</h3>
              <p>Un compte est nécessaire pour réserver. À l'inscription, vous fournissez un nom, un e-mail et un mot de passe, et acceptez explicitement la politique de confidentialité (RGPD). Le mot de passe n'est jamais stocké en clair : il est dérivé avec <strong>PBKDF2-SHA256</strong> (100 000 itérations + sel aléatoire). À la connexion, un <strong>JWT signé HS256</strong> est émis, valide 7 jours.</p>
              <div class="how-step-tips">
                <div class="how-tip"><i class="fas fa-shield-alt"></i> Un indicateur de force du mot de passe vous guide en temps réel à l'inscription.</div>
              </div>
            </div>
          </div>
        </div>

        <div class="how-step">
          <div class="how-step-number">3</div>
          <div class="how-step-connector"></div>
          <div class="how-step-content">
            <div class="how-step-icon"><i class="fas fa-ticket-alt"></i></div>
            <div class="how-step-text">
              <h3>Réservation</h3>
              <p>Choisissez votre vol et renseignez les informations du passager (prénom, nom, e-mail, classe, nombre de sièges). Le serveur <em>recalcule</em> le prix total — il ne fait jamais confiance au prix transmis par le client. Il vérifie la disponibilité des sièges, crée la réservation avec une référence unique (format <code>FN-2026-XXXXX</code>), et décrémente les sièges sur le vol.</p>
              <div class="how-step-tips">
                <div class="how-tip"><i class="fas fa-bolt"></i> La réservation apparaît immédiatement dans "Mes réservations".</div>
              </div>
            </div>
          </div>
        </div>

        <div class="how-step">
          <div class="how-step-number">4</div>
          <div class="how-step-connector how-step-connector--last"></div>
          <div class="how-step-content">
            <div class="how-step-icon"><i class="fas fa-list-alt"></i></div>
            <div class="how-step-text">
              <h3>Gestion des réservations</h3>
              <p>Depuis "Mes réservations", consultez toutes vos réservations classées de la plus récente à la plus ancienne. Annulez une réservation confirmée : le serveur la marque comme "annulée" (les données sont conservées pour la traçabilité) et <em>restitue</em> les sièges au vol. Depuis "Mon profil", accédez à vos statistiques personnelles et supprimez définitivement votre compte (suppression en cascade des réservations — RGPD).</p>
            </div>
          </div>
        </div>

      </div>

      <!-- Points techniques clés -->
      <h2 class="annex-section-title reveal">Choix techniques documentés</h2>
      <div class="how-tech-choices reveal">
        <div class="how-tech-choice">
          <div class="how-tc-icon" style="background:linear-gradient(135deg,#7c3aed,#a78bfa)"><i class="fas fa-js"></i></div>
          <h4>JS vanilla — pas de framework front-end</h4>
          <p>Ce choix réfléchi démontre la maîtrise des fondamentaux : manipulation du DOM, gestion des événements, appels async/await et API Fetch, sans masquer ces mécanismes derrière une abstraction.</p>
        </div>
        <div class="how-tech-choice">
          <div class="how-tc-icon" style="background:linear-gradient(135deg,#d97706,#f59e0b)"><i class="fas fa-lock"></i></div>
          <h4>PBKDF2 au lieu de bcrypt</h4>
          <p>bcrypt dépend de modules natifs Node.js indisponibles dans Cloudflare Workers. PBKDF2, disponible via la Web Crypto API native, offre les mêmes garanties : lenteur délibérée + sel aléatoire.</p>
        </div>
        <div class="how-tech-choice">
          <div class="how-tc-icon" style="background:linear-gradient(135deg,#059669,#10b981)"><i class="fas fa-database"></i></div>
          <h4>D1 SQLite au lieu de PostgreSQL</h4>
          <p>D1 s'intègre nativement à Cloudflare Workers via un binding — pas de connexion réseau à gérer. Pour un projet de cette taille en serverless, D1 offre la simplicité d'un fichier SQLite tout en restant un vrai SGBDR relationnel.</p>
        </div>
        <div class="how-tech-choice">
          <div class="how-tc-icon" style="background:linear-gradient(135deg,#1d4ed8,#3b82f6)"><i class="fas fa-code"></i></div>
          <h4>TypeScript côté serveur</h4>
          <p>TypeScript ajoute un système de types : l'interface FlightRow décrit précisément la structure d'un vol et détecte les erreurs dès l'écriture du code. Sur un projet manipulant beaucoup de données structurées, ce filet de sécurité fait gagner un temps précieux.</p>
        </div>
      </div>

      <!-- Avantages -->
      <h2 class="annex-section-title reveal">Exigences transverses</h2>
      <div class="how-advantages-grid reveal">
        <div class="how-adv-card">
          <i class="fas fa-universal-access"></i>
          <h4>Accessibilité RGAA</h4>
          <p>Balises sémantiques HTML5, labels associés, aria-hidden sur décoratifs, skip link, :focus-visible visible, prefers-contrast + prefers-reduced-motion.</p>
        </div>
        <div class="how-adv-card">
          <i class="fas fa-mobile-alt"></i>
          <h4>Mobile-first</h4>
          <p>Styles écrits pour mobile d'abord. Points de rupture 768/900px. Menu hamburger, grilles en colonne unique sur petit écran.</p>
        </div>
        <div class="how-adv-card">
          <i class="fas fa-user-shield"></i>
          <h4>Sécurité OWASP</h4>
          <p>Requêtes paramétrées (injection), PBKDF2+JWT (auth), validation serveur systématique, message d'erreur générique (énumération de comptes), HTTPS.</p>
        </div>
        <div class="how-adv-card">
          <i class="fas fa-balance-scale"></i>
          <h4>RGPD</h4>
          <p>Consentement explicite à l'inscription (refus bloquant), date de consentement en base, suppression définitive ON DELETE CASCADE, bandeau cookies.</p>
        </div>
      </div>

      <div class="annex-cta-block reveal">
        <button class="btn btn-primary btn-lg" data-section="search">
          <i class="fas fa-plane-departure" aria-hidden="true"></i> Essayer la recherche
        </button>
        <button class="btn btn-outline" data-section="faq">
          <i class="fas fa-question-circle" aria-hidden="true"></i> Voir la FAQ
        </button>
      </div>

    </div>
  </section>

  <!-- ======================================================
       SECTION FAQ — Questions fréquentes
       ====================================================== -->
  <section id="section-faq" class="annex-section" style="display:none;" aria-labelledby="faq-title">
    <div class="annex-hero faq-hero">
      <div class="annex-hero-overlay"></div>
      <div class="container">
        <div class="annex-breadcrumb">
          <button class="breadcrumb-link" data-section="home"><i class="fas fa-home"></i> Accueil</button>
          <i class="fas fa-chevron-right breadcrumb-sep"></i>
          <span>FAQ</span>
        </div>
        <h1 id="faq-title" class="annex-hero-title">
          <i class="fas fa-question-circle" aria-hidden="true"></i>
          Questions fréquentes
        </h1>
        <p class="annex-hero-sub">Tout ce que vous devez savoir sur FlyNow.</p>
      </div>
    </div>

    <div class="container annex-body">

      <!-- Barre de recherche FAQ -->
      <div class="faq-search-wrap reveal">
        <div class="faq-search-inner">
          <i class="fas fa-search faq-search-icon"></i>
          <input type="text" id="faq-search-input" class="faq-search-input" placeholder="Rechercher dans la FAQ…" autocomplete="off" />
        </div>
      </div>

      <!-- Catégories FAQ -->
      <div class="faq-categories reveal">
        <button class="faq-cat-btn active" data-cat="all">Toutes</button>
        <button class="faq-cat-btn" data-cat="booking">Réservation</button>
        <button class="faq-cat-btn" data-cat="payment">Paiement</button>
        <button class="faq-cat-btn" data-cat="account">Compte</button>
        <button class="faq-cat-btn" data-cat="flight">Vols</button>
      </div>

      <!-- Accordéon FAQ -->
      <div class="faq-list reveal" id="faq-list">

        <div class="faq-item" data-cat="booking">
          <button class="faq-question" aria-expanded="false">
            <span>Comment rechercher et réserver un vol ?</span>
            <i class="fas fa-chevron-down faq-chevron"></i>
          </button>
          <div class="faq-answer">
            <p>Depuis la page d'accueil ou l'onglet <strong>Rechercher</strong>, renseignez votre ville de départ (ex : "Paris" ou "CDG"), votre destination, la date, la classe de cabine et le nombre de passagers. L'autocomplétion vous propose des villes au fil de la frappe. Cliquez sur <strong>Rechercher</strong>, filtrez ou triez les résultats, puis sélectionnez un vol pour lancer la réservation.</p>
          </div>
        </div>

        <div class="faq-item" data-cat="account">
          <button class="faq-question" aria-expanded="false">
            <span>Dois-je créer un compte pour réserver ?</span>
            <i class="fas fa-chevron-down faq-chevron"></i>
          </button>
          <div class="faq-answer">
            <p>La recherche est accessible à tous, sans compte. En revanche, <strong>un compte est obligatoire pour confirmer une réservation</strong>. Cela permet de mémoriser vos billets, de consulter votre historique et d'annuler une réservation. Si vous n'êtes pas connecté et cliquez sur "Réserver", la fenêtre de connexion s'ouvre automatiquement.</p>
          </div>
        </div>

        <div class="faq-item" data-cat="payment">
          <button class="faq-question" aria-expanded="false">
            <span>Le paiement est-il réel ?</span>
            <i class="fas fa-chevron-down faq-chevron"></i>
          </button>
          <div class="faq-answer">
            <p>Non. FlyNow est un <strong>projet pédagogique</strong> présenté pour l'obtention du Titre Professionnel DWWM (session 2026). Aucun paiement réel n'est encaissé. Le paiement en ligne (Stripe) est prévu dans les perspectives d'évolution mais n'est pas implémenté dans la version actuelle.</p>
          </div>
        </div>

        <div class="faq-item" data-cat="booking">
          <button class="faq-question" aria-expanded="false">
            <span>Puis-je annuler ma réservation ?</span>
            <i class="fas fa-chevron-down faq-chevron"></i>
          </button>
          <div class="faq-answer">
            <p>Oui, depuis <strong>Mes réservations</strong>. Le bouton Annuler est disponible pour les réservations au statut <em>Confirmé</em>. L'annulation marque la réservation comme "annulée" (les données sont conservées pour la traçabilité) et <em>restitue immédiatement</em> les sièges au vol, qui redeviennent disponibles pour d'autres clients.</p>
          </div>
        </div>

        <div class="faq-item" data-cat="flight">
          <button class="faq-question" aria-expanded="false">
            <span>Comment fonctionne la disponibilité des sièges ?</span>
            <i class="fas fa-chevron-down faq-chevron"></i>
          </button>
          <div class="faq-answer">
            <p>Le serveur ne renvoie que les vols ayant <strong>assez de sièges disponibles</strong> dans la classe demandée pour le nombre de passagers choisi. À la réservation, la disponibilité est vérifiée une dernière fois côté serveur (pas seulement côté client). Si les sièges ont été pris entre-temps, le serveur renvoie une erreur 409 indiquant le nombre exact de sièges restants.</p>
          </div>
        </div>

        <div class="faq-item" data-cat="flight">
          <button class="faq-question" aria-expanded="false">
            <span>Quelle est la différence entre les classes de voyage ?</span>
            <i class="fas fa-chevron-down faq-chevron"></i>
          </button>
          <div class="faq-answer">
            <p><strong>Économique</strong> : tarif de base affiché.<br>
            <strong>Affaires</strong> : le serveur multiplie le tarif de base par 1,8 environ (recalcul côté serveur — le prix client n'est jamais utilisé directement).<br>
            <strong>Première classe</strong> : multiplicateur ×2,5 environ. Le prix total affiché est calculé par le back-end, jamais par le navigateur.</p>
          </div>
        </div>

        <div class="faq-item" data-cat="booking">
          <button class="faq-question" aria-expanded="false">
            <span>Que signifie la référence de réservation "FN-2026-XXXXX" ?</span>
            <i class="fas fa-chevron-down faq-chevron"></i>
          </button>
          <div class="faq-answer">
            <p>Chaque réservation reçoit une <strong>référence unique</strong> générée par le serveur au format <code>FN-2026-XXXXX</code> (FN = FlyNow, 2026 = année, XXXXX = chaîne aléatoire). La contrainte SQL UNIQUE garantit qu'aucune deux réservations ne peuvent partager la même référence.</p>
          </div>
        </div>

        <div class="faq-item" data-cat="account">
          <button class="faq-question" aria-expanded="false">
            <span>Comment supprimer mon compte ? (RGPD)</span>
            <i class="fas fa-chevron-down faq-chevron"></i>
          </button>
          <div class="faq-answer">
            <p>Connectez-vous, allez dans <strong>Mon profil</strong> et cliquez sur <em>Supprimer mon compte</em>. La suppression est <strong>définitive et complète</strong> : votre compte ET toutes vos réservations associées sont effacés simultanément, grâce à la contrainte SQL <code>ON DELETE CASCADE</code>. C'est la mise en œuvre concrète du droit à l'effacement imposé par le RGPD.</p>
          </div>
        </div>

        <div class="faq-item" data-cat="account">
          <button class="faq-question" aria-expanded="false">
            <span>Mes données sont-elles sécurisées ?</span>
            <i class="fas fa-chevron-down faq-chevron"></i>
          </button>
          <div class="faq-answer">
            <p>Oui, plusieurs mesures concrètes sont en place :</p>
            <ul style="margin:0.5rem 0 0 1.2rem; line-height:1.8">
              <li><strong>Mots de passe</strong> : jamais stockés en clair — hachés avec PBKDF2-SHA256 (100 000 itérations + sel aléatoire de 16 octets)</li>
              <li><strong>Sessions</strong> : jetons JWT signés HMAC-SHA256, expiration 7 jours</li>
              <li><strong>Injections SQL</strong> : toutes les requêtes sont paramétrées avec <code>.bind()</code></li>
              <li><strong>Validation</strong> : toutes les données sont revalidées côté serveur (422 si invalide)</li>
              <li><strong>Énumération</strong> : même message d'erreur si l'e-mail n'existe pas ou si le mot de passe est faux</li>
            </ul>
          </div>
        </div>

        <div class="faq-item" data-cat="account">
          <button class="faq-question" aria-expanded="false">
            <span>Quelles informations sont demandées à l'inscription ?</span>
            <i class="fas fa-chevron-down faq-chevron"></i>
          </button>
          <div class="faq-answer">
            <p>Nom, adresse e-mail, mot de passe, et une <strong>case de consentement RGPD obligatoire</strong>. Le serveur refuse la création si la case n'est pas cochée. La date de consentement est enregistrée en base (colonne <code>gdpr_consent_at</code>). L'e-mail doit être unique — une tentative avec un e-mail déjà utilisé renvoie une erreur 409.</p>
          </div>
        </div>

        <div class="faq-item" data-cat="flight">
          <button class="faq-question" aria-expanded="false">
            <span>Les vols aller-retour avec correspondances sont-ils gérés ?</span>
            <i class="fas fa-chevron-down faq-chevron"></i>
          </button>
          <div class="faq-answer">
            <p>Non, et c'est assumé. L'interface prévoit l'onglet "Aller-retour", mais le moteur traite des <strong>vols simples</strong>. Les vols aller-retour réels avec correspondances ne font pas partie du périmètre de cette version — ce choix délibéré a permis de livrer un périmètre complet et fonctionnel plutôt qu'un ensemble de fonctionnalités à moitié terminées.</p>
          </div>
        </div>

        <div class="faq-item" data-cat="payment">
          <button class="faq-question" aria-expanded="false">
            <span>Y a-t-il des frais cachés ?</span>
            <i class="fas fa-chevron-down faq-chevron"></i>
          </button>
          <div class="faq-answer">
            <p>Non. Le prix affiché est le prix total (dans un contexte de simulation). Aucun frais de service n'est ajouté. Le serveur calcule toujours le prix final : <code>prix_unitaire × nombre_de_sièges × multiplicateur_classe</code>.</p>
          </div>
        </div>

        <div class="faq-item" data-cat="account">
          <button class="faq-question" aria-expanded="false">
            <span>Que contient la section "Mon profil" ?</span>
            <i class="fas fa-chevron-down faq-chevron"></i>
          </button>
          <div class="faq-answer">
            <p>Depuis "Mon profil", vous pouvez consulter vos <strong>informations personnelles</strong> (nom, e-mail) et vos <strong>statistiques personnelles</strong> : nombre total de vols réservés et montant total dépensé. Vous pouvez également supprimer définitivement votre compte depuis cet espace.</p>
          </div>
        </div>

      </div>

      <!-- CTA contact -->
      <div class="faq-no-answer reveal">
        <p>Vous n'avez pas trouvé votre réponse ?</p>
        <button class="btn btn-primary" data-section="contact">
          <i class="fas fa-envelope" aria-hidden="true"></i> Contacter le support
        </button>
      </div>

    </div>
  </section>

  <!-- ======================================================
       SECTION CONTACT — Formulaire de contact
       ====================================================== -->
  <section id="section-contact" class="annex-section" style="display:none;" aria-labelledby="contact-title">
    <div class="annex-hero contact-hero">
      <div class="annex-hero-overlay"></div>
      <div class="container">
        <div class="annex-breadcrumb">
          <button class="breadcrumb-link" data-section="home"><i class="fas fa-home"></i> Accueil</button>
          <i class="fas fa-chevron-right breadcrumb-sep"></i>
          <span>Contact</span>
        </div>
        <h1 id="contact-title" class="annex-hero-title">
          <i class="fas fa-envelope-open-text" aria-hidden="true"></i>
          Contact &amp; Retours
        </h1>
        <p class="annex-hero-sub">Un bug, une suggestion, une question sur le projet DWWM ? Écrivez-moi.</p>
      </div>
    </div>

    <div class="container annex-body">
      <div class="contact-layout">

        <!-- Infos contact -->
        <div class="contact-infos reveal">
          <h2>À propos du projet</h2>
          <p class="contact-intro">FlyNow est un projet pédagogique DWWM développé par <strong>Adam Belhassan Coenne</strong>. Ce formulaire démontre la validation front-end, le compteur de caractères et le feedback utilisateur via un système de toasts. Aucun message n'est réellement envoyé (e-mails hors périmètre de la v1).</p>

          <div class="contact-info-list">
            <div class="contact-info-item">
              <div class="contact-info-icon"><i class="fas fa-graduation-cap"></i></div>
              <div>
                <strong>Formation</strong>
                <span>DWWM — Educatel Skill and you, session 2026</span>
              </div>
            </div>
            <div class="contact-info-item">
              <div class="contact-info-icon"><i class="fas fa-code"></i></div>
              <div>
                <strong>Stack</strong>
                <span>Hono + TypeScript + Cloudflare D1 + JS vanilla</span>
              </div>
            </div>
            <div class="contact-info-item">
              <div class="contact-info-icon"><i class="fas fa-shield-alt"></i></div>
              <div>
                <strong>Sécurité</strong>
                <span>PBKDF2-SHA256, JWT HS256, requêtes paramétrées</span>
              </div>
            </div>
            <div class="contact-info-item">
              <div class="contact-info-icon"><i class="fas fa-map-marker-alt"></i></div>
              <div>
                <strong>Développé depuis</strong>
                <span>Maroc — formation à distance</span>
              </div>
            </div>
          </div>

          <div class="contact-social">
            <a href="https://github.com" class="contact-social-link" aria-label="GitHub du projet" target="_blank" rel="noopener noreferrer">
              <i class="fab fa-github"></i>
            </a>
            <a href="#" class="contact-social-link" aria-label="LinkedIn">
              <i class="fab fa-linkedin"></i>
            </a>
          </div>
        </div>

        <!-- Formulaire -->
        <div class="contact-form-wrap reveal">
          <form class="contact-form" id="contact-form" novalidate>
            <div class="form-row-2col">
              <div class="form-group">
                <label for="contact-name" class="form-label">Nom complet <span aria-hidden="true">*</span></label>
                <div class="input-with-icon">
                  <i class="fas fa-user input-icon" aria-hidden="true"></i>
                  <input type="text" id="contact-name" class="form-input" placeholder="Marie Dupont" required />
                </div>
              </div>
              <div class="form-group">
                <label for="contact-email" class="form-label">Adresse e-mail <span aria-hidden="true">*</span></label>
                <div class="input-with-icon">
                  <i class="fas fa-envelope input-icon" aria-hidden="true"></i>
                  <input type="email" id="contact-email" class="form-input" placeholder="vous@exemple.fr" required />
                </div>
              </div>
            </div>
            <div class="form-group">
              <label for="contact-subject" class="form-label">Sujet <span aria-hidden="true">*</span></label>
              <div class="input-with-icon">
                <i class="fas fa-tag input-icon" aria-hidden="true"></i>
                <select id="contact-subject" class="form-input form-select" required>
                  <option value="" disabled selected>Choisissez un sujet…</option>
                  <option value="bug">Signaler un bug technique</option>
                  <option value="reservation">Question sur la réservation</option>
                  <option value="account">Question sur mon compte / RGPD</option>
                  <option value="dwwm">Question sur le projet DWWM</option>
                  <option value="suggestion">Suggestion / Amélioration</option>
                  <option value="security">Signaler une faille de sécurité</option>
                  <option value="other">Autre</option>
                </select>
              </div>
            </div>
            <div class="form-group">
              <label for="contact-message" class="form-label">Message <span aria-hidden="true">*</span></label>
              <textarea id="contact-message" class="form-input form-textarea" rows="5" placeholder="Décrivez votre demande…" required></textarea>
              <div class="contact-char-count"><span id="contact-char-count">0</span>/500 caractères</div>
            </div>
            <div class="form-group">
              <label class="checkbox-group">
                <input type="checkbox" id="contact-consent" required />
                <span class="form-label-inline">J'accepte que mes données soient utilisées pour traiter ma demande.</span>
              </label>
            </div>
            <button type="submit" class="btn btn-primary btn-lg w-full" id="btn-contact-submit">
              <i class="fas fa-paper-plane" aria-hidden="true"></i> Envoyer le message
            </button>
            <div id="contact-success" class="contact-success-msg" style="display:none;">
              <i class="fas fa-check-circle"></i> Message envoyé ! Nous vous répondrons sous 24h.
            </div>
          </form>
        </div>

      </div>
    </div>
  </section>

  <!-- ======================================================
       SECTION AIRLINES — Compagnies partenaires
       ====================================================== -->
  <section id="section-airlines" class="annex-section" style="display:none;" aria-labelledby="airlines-title">
    <div class="annex-hero airlines-hero">
      <div class="annex-hero-overlay"></div>
      <div class="container">
        <div class="annex-breadcrumb">
          <button class="breadcrumb-link" data-section="home"><i class="fas fa-home"></i> Accueil</button>
          <i class="fas fa-chevron-right breadcrumb-sep"></i>
          <span>Compagnies partenaires</span>
        </div>
        <h1 id="airlines-title" class="annex-hero-title">
          <i class="fas fa-handshake" aria-hidden="true"></i>
          Nos compagnies partenaires
        </h1>
        <p class="annex-hero-sub">8 compagnies sélectionnées pour leur fiabilité et leurs tarifs compétitifs.</p>
      </div>
    </div>

    <div class="container annex-body">

      <!-- Stats rapides -->
      <div class="airlines-stats reveal">
        <div class="airlines-stat"><strong>8</strong><span>Compagnies</span></div>
        <div class="airlines-stat"><strong>17</strong><span>Destinations</span></div>
        <div class="airlines-stat"><strong>38+</strong><span>Vols quotidiens</span></div>
        <div class="airlines-stat"><strong>100%</strong><span>Fiables &amp; vérifiées</span></div>
      </div>

      <!-- Grille compagnies -->
      <div class="airlines-grid reveal" id="airlines-grid">
        <!-- Injecté par JS via renderAirlines() -->
        <div class="airlines-loading">
          <div class="airlines-skeleton"></div>
          <div class="airlines-skeleton"></div>
          <div class="airlines-skeleton"></div>
          <div class="airlines-skeleton"></div>
        </div>
      </div>

      <!-- Rejoindre réseau -->
      <div class="airlines-join-block reveal">
        <div class="airlines-join-inner">
          <div class="airlines-join-icon"><i class="fas fa-plus-circle"></i></div>
          <div>
            <h3>Vous êtes une compagnie aérienne ?</h3>
            <p>Rejoignez notre réseau et touchez des milliers de voyageurs. Partenariat simple, intégration rapide.</p>
          </div>
          <button class="btn btn-primary" data-section="contact">
            <i class="fas fa-envelope" aria-hidden="true"></i> Nous contacter
          </button>
        </div>
      </div>

    </div>
  </section>

</main>

<!-- ============================================================
     FOOTER
     ============================================================ -->
<footer class="site-footer" role="contentinfo">
  <div class="container">
    <div class="footer-grid">
      <div class="footer-brand">
        <div class="footer-logo">
          <i class="fas fa-plane" aria-hidden="true"></i> FlyNow
        </div>
        <p class="footer-desc">Plateforme de réservation de vols — Projet pédagogique DWWM. Une application full-stack conçue avec Hono, Cloudflare Workers et D1.</p>
      </div>
      <div>
        <div class="footer-col-title">Navigation</div>
        <div class="footer-links">
          <button class="footer-link" data-section="home">Accueil</button>
          <button class="footer-link" data-section="search">Rechercher un vol</button>
          <button class="footer-link" data-section="bookings">Mes réservations</button>
          <button class="footer-link" data-section="profile">Mon profil</button>
        </div>
      </div>
      <div>
        <div class="footer-col-title">Destinations</div>
        <div class="footer-links">
          <button class="footer-link dest-quick" data-dest="NCE">Paris → Nice</button>
          <button class="footer-link dest-quick" data-dest="LHR">Paris → Londres</button>
          <button class="footer-link dest-quick" data-dest="BCN">Paris → Barcelone</button>
          <button class="footer-link dest-quick" data-dest="JFK">Paris → New York</button>
        </div>
      </div>
      <div>
        <div class="footer-col-title">Découvrir</div>
        <div class="footer-links">
          <button class="footer-link" data-section="about">À propos de FlyNow</button>
          <button class="footer-link" data-section="how">Comment ça marche</button>
          <button class="footer-link" data-section="airlines">Compagnies partenaires</button>
          <button class="footer-link" data-section="faq">FAQ</button>
        </div>
      </div>
      <div>
        <div class="footer-col-title">Informations</div>
        <div class="footer-links">
          <button class="footer-link" data-section="contact">Contact &amp; Support</button>
          <button class="footer-link" id="footer-link-legal">Mentions légales</button>
          <button class="footer-link" id="footer-link-rgpd">Politique RGPD</button>
          <a href="/admin" class="footer-link" target="_blank" rel="noopener">Interface Admin</a>
        </div>
      </div>
    </div>
    <div class="footer-bottom">
      <span>© 2026 FlyNow — Projet pédagogique DWWM</span>
      <span>
        <i class="fas fa-lock" style="margin-right:.25rem;" aria-hidden="true"></i>
        PBKDF2 · JWT · Cloudflare D1
      </span>
    </div>
  </div>
</footer>

<!-- ============================================================
     MODALES AUTH
     ============================================================ -->

<!-- Modal Connexion -->
<div class="modal-overlay" id="modal-login" role="dialog" aria-modal="true" aria-labelledby="modal-login-title">
  <div class="modal">
    <button class="modal-close" id="close-login" aria-label="Fermer">
      <i class="fas fa-times" aria-hidden="true"></i>
    </button>
    <h2 class="modal-title" id="modal-login-title">Connexion</h2>
    <p class="modal-subtitle">Accédez à votre espace personnel FlyNow.</p>

    <form class="modal-form" id="login-form" novalidate aria-label="Formulaire de connexion">
      <div class="form-group">
        <label for="login-email" class="form-label">Adresse e-mail <span aria-hidden="true">*</span></label>
        <div class="input-with-icon">
          <i class="fas fa-envelope input-icon" aria-hidden="true"></i>
          <input type="email" id="login-email" class="form-input"
                 placeholder="vous@exemple.fr" required aria-required="true"
                 autocomplete="email" />
        </div>
        <div class="field-error" id="login-email-error" role="alert"></div>
      </div>

      <div class="form-group">
        <label for="login-password" class="form-label">Mot de passe <span aria-hidden="true">*</span></label>
        <div class="input-with-icon">
          <i class="fas fa-lock input-icon" aria-hidden="true"></i>
          <input type="password" id="login-password" class="form-input"
                 placeholder="••••••••" required aria-required="true"
                 autocomplete="current-password" />
        </div>
        <div class="field-error" id="login-password-error" role="alert"></div>
      </div>

      <button type="submit" class="btn btn-primary btn-lg w-full" id="btn-login-submit">
        <i class="fas fa-sign-in-alt" aria-hidden="true"></i> Se connecter
      </button>
    </form>

    <p class="modal-switch">
      Pas encore de compte ?
      <a href="#" id="switch-to-register">Créer un compte</a>
    </p>
  </div>
</div>

<!-- Modal Inscription -->
<div class="modal-overlay" id="modal-register" role="dialog" aria-modal="true" aria-labelledby="modal-register-title">
  <div class="modal">
    <button class="modal-close" id="close-register" aria-label="Fermer">
      <i class="fas fa-times" aria-hidden="true"></i>
    </button>
    <h2 class="modal-title" id="modal-register-title">Créer un compte</h2>
    <p class="modal-subtitle">Rejoignez FlyNow pour gérer vos réservations.</p>

    <form class="modal-form" id="register-form" novalidate aria-label="Formulaire d'inscription">
      <div class="form-group">
        <label for="register-name" class="form-label">Nom complet <span aria-hidden="true">*</span></label>
        <div class="input-with-icon">
          <i class="fas fa-user input-icon" aria-hidden="true"></i>
          <input type="text" id="register-name" class="form-input"
                 placeholder="Marie Dupont" required aria-required="true"
                 autocomplete="name" minlength="2" />
        </div>
        <div class="field-error" id="register-name-error" role="alert"></div>
      </div>

      <div class="form-group">
        <label for="register-email" class="form-label">Adresse e-mail <span aria-hidden="true">*</span></label>
        <div class="input-with-icon">
          <i class="fas fa-envelope input-icon" aria-hidden="true"></i>
          <input type="email" id="register-email" class="form-input"
                 placeholder="vous@exemple.fr" required aria-required="true"
                 autocomplete="email" />
        </div>
        <div class="field-error" id="register-email-error" role="alert"></div>
      </div>

      <div class="form-group">
        <label for="register-password" class="form-label">Mot de passe <span aria-hidden="true">*</span></label>
        <div class="input-with-icon">
          <i class="fas fa-lock input-icon" aria-hidden="true"></i>
          <input type="password" id="register-password" class="form-input"
                 placeholder="8 caractères min." required aria-required="true"
                 autocomplete="new-password" minlength="8" aria-describedby="password-strength-label" />
        </div>
        <!-- Indicateur de force -->
        <div class="password-strength" id="password-strength" role="img" aria-label="Force du mot de passe">
          <div class="strength-bar" id="sb1"></div>
          <div class="strength-bar" id="sb2"></div>
          <div class="strength-bar" id="sb3"></div>
          <div class="strength-bar" id="sb4"></div>
        </div>
        <div class="strength-label" id="password-strength-label" aria-live="polite"></div>
        <div class="field-error" id="register-password-error" role="alert"></div>
      </div>

      <div class="form-group">
        <label class="checkbox-group">
          <input type="checkbox" id="register-consent" required aria-required="true" />
          <span class="form-label-inline">
            J'accepte la <a href="#" id="register-link-privacy" tabindex="0">politique de confidentialité</a>
            et le traitement de mes données personnelles. <span aria-hidden="true">*</span>
          </span>
        </label>
        <div class="field-error" id="register-consent-error" role="alert"></div>
      </div>

      <button type="submit" class="btn btn-primary btn-lg w-full" id="btn-register-submit">
        <i class="fas fa-user-plus" aria-hidden="true"></i> Créer mon compte
      </button>
    </form>

    <p class="modal-switch">
      Déjà un compte ? <a href="#" id="switch-to-login">Se connecter</a>
    </p>
  </div>
</div>

<!-- ============================================================
     TOASTS
     ============================================================ -->
<div class="toast-container" id="toast-container" role="region" aria-label="Notifications" aria-live="polite"></div>

<!-- ============================================================
     SCRIPTS
     ============================================================ -->
<script src="/static/app.js" defer></script>
</body>
</html>`)
})

export default app
