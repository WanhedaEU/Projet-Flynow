import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serveStatic } from 'hono/cloudflare-workers'
import authRoutes from './routes/auth'
import flightRoutes from './routes/flights'
import bookingRoutes from './routes/bookings'
import adminRoutes from './routes/admin'

type Bindings = {
  DB: D1Database
}

const app = new Hono<{ Bindings: Bindings }>()

// CORS
app.use('/api/*', cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
}))

// Routes API
app.route('/api/auth', authRoutes)
app.route('/api/flights', flightRoutes)
app.route('/api/bookings', bookingRoutes)

// Interface admin BDD (doit être AVANT le catch-all SPA)
app.route('/admin', adminRoutes)
// Alias /admin/ → /admin (trailing slash)
app.get('/admin/', (c) => c.redirect('/admin', 301))

// Fichiers statiques
app.use('/static/*', serveStatic({ root: './' }))

// Page principale (SPA) – catch-all en dernier
app.get('*', (c) => {

  return c.html(`<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />

  <!-- SEO -->
  <title>FlyNow – Réservez vos vols en ligne</title>
  <meta name="description" content="FlyNow : trouvez et réservez vos vols au meilleur prix. Interface simple, sécurisée et accessible. Comparez les offres et voyagez sereinement." />
  <meta name="keywords" content="réservation vol, billet avion, comparateur vols, voyage, FlyNow" />
  <meta name="robots" content="index, follow" />
  <meta name="author" content="FlyNow" />
  <link rel="canonical" href="/" />

  <!-- Open Graph -->
  <meta property="og:title" content="FlyNow – Réservez vos vols en ligne" />
  <meta property="og:description" content="Trouvez et réservez vos vols au meilleur prix avec FlyNow." />
  <meta property="og:type" content="website" />
  <meta property="og:image" content="/static/og-image.png" />

  <!-- Favicon -->
  <link rel="icon" href="/static/favicon.svg" type="image/svg+xml" />

  <!-- Styles -->
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" />
  <link rel="stylesheet" href="/static/style.css" />

  <!-- RGPD : consentement cookies -->
  <script>
    window.__cookiesAccepted = localStorage.getItem('fn_cookies') === 'accepted';
  </script>
</head>
<body>

<!-- ================= BANDEAU COOKIES RGPD ================= -->
<div id="cookie-banner" class="cookie-banner" role="dialog" aria-label="Consentement aux cookies" style="display:none;">
  <div class="cookie-content">
    <p><i class="fas fa-cookie-bite" aria-hidden="true"></i>
      FlyNow utilise des cookies pour améliorer votre expérience et assurer la sécurité de votre compte.
      <a href="#mentions-legales" id="link-mentions">En savoir plus</a>.
    </p>
    <div class="cookie-actions">
      <button id="btn-accept-cookies" class="btn btn-primary btn-sm" aria-label="Accepter tous les cookies">Accepter</button>
      <button id="btn-refuse-cookies" class="btn btn-outline btn-sm" aria-label="Refuser les cookies non essentiels">Refuser</button>
    </div>
  </div>
</div>

<!-- ================= HEADER / NAVIGATION ================= -->
<header class="site-header" role="banner">
  <nav class="navbar container" role="navigation" aria-label="Navigation principale">
    <a href="#" id="logo-link" class="logo" aria-label="FlyNow – Accueil">
      <i class="fas fa-plane-departure" aria-hidden="true"></i>
      <span>Fly<strong>Now</strong></span>
    </a>

    <button class="nav-toggle" id="nav-toggle" aria-controls="nav-menu" aria-expanded="false" aria-label="Ouvrir le menu de navigation">
      <span class="hamburger"></span>
      <span class="hamburger"></span>
      <span class="hamburger"></span>
    </button>

    <ul class="nav-menu" id="nav-menu" role="menubar">
      <li role="none"><a href="#" class="nav-link active" id="nav-home" role="menuitem">Accueil</a></li>
      <li role="none"><a href="#search-section" class="nav-link" id="nav-search" role="menuitem">Rechercher</a></li>
      <li role="none" id="nav-bookings-li" style="display:none;"><a href="#" class="nav-link" id="nav-bookings" role="menuitem">Mes réservations</a></li>
      <li role="none" id="nav-profile-li" style="display:none;"><a href="#" class="nav-link" id="nav-profile" role="menuitem">Mon compte</a></li>
      <li role="none" id="nav-auth-li">
        <button class="btn btn-primary btn-sm" id="btn-open-login" aria-label="Se connecter ou créer un compte">
          <i class="fas fa-user" aria-hidden="true"></i> Connexion
        </button>
      </li>
      <li role="none" id="nav-logout-li" style="display:none;">
        <button class="btn btn-outline btn-sm" id="btn-logout" aria-label="Se déconnecter">
          <i class="fas fa-sign-out-alt" aria-hidden="true"></i> Déconnexion
        </button>
      </li>
    </ul>
  </nav>
</header>

<!-- ================= HERO ================= -->
<main id="main-content">
<section id="hero-section" class="hero" aria-labelledby="hero-title">
  <!-- Ciel animé avec étoiles/particules -->
  <div class="hero-sky" aria-hidden="true">
    <canvas id="hero-canvas"></canvas>
  </div>
  <div class="hero-overlay"></div>

  <div class="hero-content container">
    <!-- Badge live -->
    <div class="hero-badge" aria-live="polite">
      <span class="hero-badge-dot"></span>
      <span id="hero-live-text">38 vols disponibles aujourd'hui</span>
    </div>

    <h1 id="hero-title" class="hero-title">
      <span id="hero-tagline" class="hero-tagline-rotate">Votre prochain vol,</span><br />
      <span class="accent">au meilleur prix</span>
    </h1>
    <p class="hero-subtitle">Comparez, réservez et voyagez en toute simplicité.</p>

    <!-- Stats en temps réel -->
    <div class="hero-stats" aria-label="Chiffres clés FlyNow">
      <div class="hero-stat">
        <span class="hero-stat-val" id="hstat-routes">38</span>
        <span class="hero-stat-label">vols disponibles</span>
      </div>
      <div class="hero-stat-sep" aria-hidden="true"></div>
      <div class="hero-stat">
        <span class="hero-stat-val" id="hstat-destinations">8</span>
        <span class="hero-stat-label">destinations</span>
      </div>
      <div class="hero-stat-sep" aria-hidden="true"></div>
      <div class="hero-stat">
        <span class="hero-stat-val">19€</span>
        <span class="hero-stat-label">à partir de</span>
      </div>
    </div>

    <div class="hero-actions">
      <a href="#search-section" class="btn btn-primary btn-lg hero-cta" id="hero-cta-search" aria-label="Rechercher un vol maintenant">
        <i class="fas fa-search" aria-hidden="true"></i> Rechercher un vol
      </a>
      <button class="btn btn-glass btn-lg" id="hero-cta-explore" aria-label="Explorer les destinations">
        <i class="fas fa-compass" aria-hidden="true"></i> Explorer
      </button>
    </div>

    <!-- Barre de recherche rapide inline -->
    <div class="hero-quicksearch" role="search" aria-label="Recherche rapide">
      <div class="hqs-field">
        <i class="fas fa-plane-departure" aria-hidden="true"></i>
        <input id="hqs-from" type="text" placeholder="D'où partez-vous ?" autocomplete="off" aria-label="Ville de départ" />
      </div>
      <button class="hqs-swap" id="hqs-btn-swap" aria-label="Inverser">
        <i class="fas fa-exchange-alt" aria-hidden="true"></i>
      </button>
      <div class="hqs-field">
        <i class="fas fa-plane-arrival" aria-hidden="true"></i>
        <input id="hqs-to" type="text" placeholder="Où allez-vous ?" autocomplete="off" aria-label="Destination" />
      </div>
      <button class="btn btn-primary hqs-submit" id="hqs-submit" aria-label="Rechercher">
        <i class="fas fa-search" aria-hidden="true"></i>
        <span>Rechercher</span>
      </button>
    </div>
  </div>

  <!-- Vague décorative -->
  <div class="hero-wave" aria-hidden="true">
    <svg viewBox="0 0 1440 80" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M0,40 C360,80 1080,0 1440,40 L1440,80 L0,80 Z" fill="#f8fafc"/>
    </svg>
  </div>
</section>

<!-- ================= BANDEAU CONFIANCE ================= -->
<section id="trust-section" class="trust-section" aria-label="Indicateurs de confiance">
  <div class="container trust-bar">
    <div class="trust-item">
      <i class="fas fa-shield-alt" aria-hidden="true"></i>
      <span>Paiement <strong>100% sécurisé</strong></span>
    </div>
    <div class="trust-sep" aria-hidden="true"></div>
    <div class="trust-item">
      <i class="fas fa-undo-alt" aria-hidden="true"></i>
      <span>Annulation <strong>gratuite</strong></span>
    </div>
    <div class="trust-sep" aria-hidden="true"></div>
    <div class="trust-item">
      <i class="fas fa-bolt" aria-hidden="true"></i>
      <span>Confirmation <strong>instantanée</strong></span>
    </div>
    <div class="trust-sep" aria-hidden="true"></div>
    <div class="trust-item">
      <i class="fas fa-headset" aria-hidden="true"></i>
      <span>Support <strong>24h/24</strong></span>
    </div>
  </div>
</section>

<!-- ================= OFFRES DU MOMENT ================= -->
<section id="deals-section" class="deals-section reveal" aria-labelledby="deals-title">
  <div class="container">
    <div class="section-header">
      <div>
        <h2 id="deals-title" class="section-title">✈️ Offres du moment</h2>
        <p class="section-subtitle">Vols à prix réduits, disponibles pour une durée limitée</p>
      </div>
      <div class="deals-timer" aria-label="Temps restant pour les offres">
        <i class="fas fa-fire" aria-hidden="true"></i>
        <span>Expire dans</span>
        <strong id="deals-countdown" aria-live="polite">--:--:--</strong>
      </div>
    </div>
    <div id="deals-grid" class="deals-grid" role="list" aria-label="Offres de vols">
      <!-- Rempli dynamiquement -->
      <div class="deals-skeleton" aria-hidden="true"></div>
      <div class="deals-skeleton" aria-hidden="true"></div>
      <div class="deals-skeleton" aria-hidden="true"></div>
    </div>
  </div>
</section>

<!-- ================= DESTINATIONS POPULAIRES ================= -->
<section id="destinations-section" class="destinations-section reveal" aria-labelledby="dest-title">
  <div class="container">
    <div class="section-header">
      <div>
        <h2 id="dest-title" class="section-title">🌍 Destinations populaires</h2>
        <p class="section-subtitle">Inspirez-vous — cliquez pour lancer la recherche directement</p>
      </div>
      <button class="btn btn-outline btn-sm" id="btn-shuffle-dest" aria-label="Afficher d'autres destinations">
        <i class="fas fa-random" aria-hidden="true"></i> Autres destinations
      </button>
    </div>
    <div id="destinations-grid" class="destinations-grid" role="list" aria-label="Destinations populaires">
      <div class="destinations-loading" aria-live="polite">
        <i class="fas fa-spinner fa-spin" aria-hidden="true"></i>
      </div>
    </div>
  </div>
</section>

<!-- ================= AVANTAGES ================= -->
<section id="features-section" class="features reveal" aria-labelledby="features-title">
  <div class="container">
    <h2 id="features-title" class="section-title">Pourquoi choisir FlyNow ?</h2>
    <div class="features-grid" role="list">
      <article class="feature-card" role="listitem">
        <div class="feature-icon-wrap" aria-hidden="true">
          <i class="fas fa-shield-alt"></i>
        </div>
        <div class="feature-body">
          <h3>Paiement sécurisé</h3>
          <p>Vos données sont protégées par chiffrement PBKDF2-SHA256 et tokens JWT signés HS256.</p>
        </div>
        <div class="feature-pill">SSL · JWT</div>
      </article>
      <article class="feature-card" role="listitem">
        <div class="feature-icon-wrap" aria-hidden="true">
          <i class="fas fa-tags"></i>
        </div>
        <div class="feature-body">
          <h3>Meilleur prix garanti</h3>
          <p>Filtres avancés, calendrier flexible ±3 jours et alertes prix pour ne jamais payer trop cher.</p>
        </div>
        <div class="feature-pill">Prix Min</div>
      </article>
      <article class="feature-card" role="listitem">
        <div class="feature-icon-wrap" aria-hidden="true">
          <i class="fas fa-bolt"></i>
        </div>
        <div class="feature-body">
          <h3>Réservation express</h3>
          <p>Confirmez votre billet en moins de 60 secondes. Votre e-ticket est disponible instantanément.</p>
        </div>
        <div class="feature-pill">60 sec</div>
      </article>
      <article class="feature-card" role="listitem">
        <div class="feature-icon-wrap" aria-hidden="true">
          <i class="fas fa-mobile-alt"></i>
        </div>
        <div class="feature-body">
          <h3>100% mobile</h3>
          <p>Application responsive optimisée pour tous les écrans, avec navigation au clavier complète.</p>
        </div>
        <div class="feature-pill">RGAA</div>
      </article>
    </div>
  </div>
</section>

<!-- ================= TÉMOIGNAGES ================= -->
<section id="reviews-section" class="reviews-section reveal" aria-labelledby="reviews-title">
  <div class="container">
    <h2 id="reviews-title" class="section-title">Ce que disent nos voyageurs</h2>
    <div class="reviews-grid" role="list">
      <article class="review-card" role="listitem">
        <div class="review-stars" aria-label="5 étoiles sur 5">★★★★★</div>
        <blockquote class="review-text">
          "Interface ultra fluide, j'ai réservé mon Paris-Londres en moins d'une minute. Le billet était dispo immédiatement !"
        </blockquote>
        <div class="review-author">
          <div class="review-avatar" aria-hidden="true">SL</div>
          <div>
            <strong>Sophie L.</strong>
            <span>Paris · vol CDG→LHR</span>
          </div>
        </div>
      </article>
      <article class="review-card review-featured" role="listitem">
        <div class="review-stars" aria-label="5 étoiles sur 5">★★★★★</div>
        <blockquote class="review-text">
          "Le calendrier ±3 jours m'a permis d'économiser 120€ sur mon vol vers Barcelone. Fonctionnalité géniale !"
        </blockquote>
        <div class="review-author">
          <div class="review-avatar review-avatar-accent" aria-hidden="true">MK</div>
          <div>
            <strong>Marc K.</strong>
            <span>Lyon · vol LYS→BCN</span>
          </div>
        </div>
      </article>
      <article class="review-card" role="listitem">
        <div class="review-stars" aria-label="4 étoiles sur 5">★★★★☆</div>
        <blockquote class="review-text">
          "Très bonne expérience. Les filtres par créneau horaire et compagnie sont vraiment pratiques."
        </blockquote>
        <div class="review-author">
          <div class="review-avatar" aria-hidden="true">AB</div>
          <div>
            <strong>Amira B.</strong>
            <span>Marseille · vol MRS→CDG</span>
          </div>
        </div>
      </article>
    </div>
    <!-- Note globale -->
    <div class="reviews-global" aria-label="Note globale">
      <div class="reviews-score">4.8</div>
      <div>
        <div class="reviews-stars-big" aria-label="4.8 étoiles sur 5">★★★★★</div>
        <p>Note moyenne · <strong>2 847 avis vérifiés</strong></p>
      </div>
    </div>
  </div>
</section>

<!-- ================= FORMULAIRE DE RECHERCHE ================= -->
<section id="search-section" class="search-section" aria-labelledby="search-title">
  <div class="container">
    <h2 id="search-title" class="section-title">Rechercher un vol</h2>
    <form id="search-form" class="search-form" novalidate aria-label="Formulaire de recherche de vols">

      <div class="search-tabs" role="tablist" aria-label="Type de voyage">
        <button type="button" class="tab-btn active" role="tab" aria-selected="true" data-tab="oneway" id="tab-oneway">Aller simple</button>
        <button type="button" class="tab-btn" role="tab" aria-selected="false" data-tab="roundtrip" id="tab-roundtrip">Aller-retour</button>
      </div>

      <div class="search-fields">
        <div class="form-group">
          <label for="origin" class="form-label">Départ <span aria-hidden="true">*</span></label>
          <div class="input-with-icon">
            <i class="fas fa-plane-departure input-icon" aria-hidden="true"></i>
            <input type="text" id="origin" name="origin" class="form-input" placeholder="Ville ou aéroport" autocomplete="off" required aria-required="true" aria-describedby="origin-hint" />
          </div>
          <span id="origin-hint" class="input-hint">Ex : Paris, CDG, Nice, NCE</span>
        </div>

        <button type="button" class="swap-btn" id="btn-swap" aria-label="Inverser départ et arrivée" title="Inverser">
          <i class="fas fa-exchange-alt" aria-hidden="true"></i>
        </button>

        <div class="form-group">
          <label for="destination" class="form-label">Arrivée <span aria-hidden="true">*</span></label>
          <div class="input-with-icon">
            <i class="fas fa-plane-arrival input-icon" aria-hidden="true"></i>
            <input type="text" id="destination" name="destination" class="form-input" placeholder="Ville ou aéroport" autocomplete="off" required aria-required="true" aria-describedby="destination-hint" />
          </div>
          <span id="destination-hint" class="input-hint">Ex : Londres, LHR, New York, JFK</span>
        </div>

        <div class="form-group">
          <label for="departure-date" class="form-label">Date départ <span aria-hidden="true">*</span></label>
          <div class="input-with-icon">
            <i class="fas fa-calendar input-icon" aria-hidden="true"></i>
            <input type="date" id="departure-date" name="departure_date" class="form-input" required aria-required="true" />
          </div>
        </div>

        <div class="form-group" id="return-date-group" style="display:none;">
          <label for="return-date" class="form-label">Date retour</label>
          <div class="input-with-icon">
            <i class="fas fa-calendar-check input-icon" aria-hidden="true"></i>
            <input type="date" id="return-date" name="return_date" class="form-input" />
          </div>
        </div>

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

      <div class="search-actions">
        <button type="submit" class="btn btn-primary btn-lg" id="btn-search" aria-label="Lancer la recherche de vols">
          <i class="fas fa-search" aria-hidden="true"></i> Rechercher
        </button>
      </div>

      <div id="search-error" class="alert alert-error" role="alert" aria-live="assertive" style="display:none;"></div>
    </form>
  </div>
</section>

<!-- ================= RÉSULTATS DE RECHERCHE ================= -->
<section id="results-section" class="results-section" aria-labelledby="results-title" style="display:none;">
  <div class="container">

    <!-- En-tête : titre + compteur + bouton retour -->
    <div class="results-topbar">
      <div class="results-title-group">
        <button class="btn btn-outline btn-sm" id="btn-back-search" aria-label="Modifier la recherche">
          <i class="fas fa-arrow-left" aria-hidden="true"></i> Modifier
        </button>
        <h2 id="results-title" class="section-title">
          Vols disponibles
          <span id="results-count" class="results-count" aria-live="polite"></span>
        </h2>
      </div>
      <button class="btn btn-outline btn-sm" id="btn-toggle-filters" aria-expanded="false" aria-controls="filters-panel">
        <i class="fas fa-sliders-h" aria-hidden="true"></i> Filtres
      </button>
    </div>

    <!-- Résumé de la recherche en cours -->
    <div id="search-summary" class="search-summary" aria-live="polite"></div>

    <!-- Vue calendrier ±3 jours (flexible) -->
    <div id="flexible-calendar" class="flexible-calendar" style="display:none;" aria-label="Prix par date autour de votre recherche">
      <h3 class="cal-title"><i class="fas fa-calendar-alt" aria-hidden="true"></i> Prix par date (±3 jours)</h3>
      <div id="cal-grid" class="cal-grid" role="list"></div>
    </div>

    <!-- Panneau filtres avancés (rétractable) -->
    <div id="filters-panel" class="filters-panel" style="display:none;" role="region" aria-label="Filtres avancés">
      <div class="filters-grid">

        <!-- Filtre compagnie -->
        <div class="filter-group">
          <label for="filter-airline" class="filter-label">
            <i class="fas fa-building" aria-hidden="true"></i> Compagnie
          </label>
          <select id="filter-airline" class="form-input form-select" aria-label="Filtrer par compagnie">
            <option value="">Toutes</option>
          </select>
        </div>

        <!-- Filtre tri -->
        <div class="filter-group">
          <label for="sort-by" class="filter-label">
            <i class="fas fa-sort" aria-hidden="true"></i> Trier par
          </label>
          <select id="sort-by" class="form-input form-select" aria-label="Trier les résultats">
            <option value="price_asc">Prix croissant</option>
            <option value="price_desc">Prix décroissant</option>
            <option value="duration_asc">Durée la plus courte</option>
            <option value="departure_asc">Départ le plus tôt</option>
            <option value="departure_desc">Départ le plus tard</option>
          </select>
        </div>

        <!-- Filtre prix max -->
        <div class="filter-group">
          <label for="filter-price-max" class="filter-label">
            <i class="fas fa-euro-sign" aria-hidden="true"></i> Prix max
            <span id="price-max-display" class="filter-value-display"></span>
          </label>
          <input type="range" id="filter-price-max" class="filter-range"
                 min="0" max="5000" step="10" value="5000"
                 aria-label="Prix maximum par personne" />
          <div class="range-labels">
            <span>0 €</span><span id="range-price-max-label">5 000 €</span>
          </div>
        </div>

        <!-- Filtre durée max -->
        <div class="filter-group">
          <label for="filter-duration-max" class="filter-label">
            <i class="fas fa-clock" aria-hidden="true"></i> Durée max
            <span id="duration-max-display" class="filter-value-display"></span>
          </label>
          <input type="range" id="filter-duration-max" class="filter-range"
                 min="30" max="800" step="15" value="800"
                 aria-label="Durée maximale du vol" />
          <div class="range-labels">
            <span>30 min</span><span id="range-duration-max-label">13h20</span>
          </div>
        </div>

        <!-- Filtre heure de départ -->
        <div class="filter-group">
          <label class="filter-label">
            <i class="fas fa-sun" aria-hidden="true"></i> Heure de départ
          </label>
          <div class="time-slots" role="group" aria-label="Plages horaires de départ">
            <label class="time-slot-label">
              <input type="checkbox" class="time-slot-cb" value="morning" checked aria-label="Matin 6h-12h" />
              <span>🌅 Matin<br/><small>6h – 12h</small></span>
            </label>
            <label class="time-slot-label">
              <input type="checkbox" class="time-slot-cb" value="afternoon" checked aria-label="Après-midi 12h-18h" />
              <span>☀️ Après-midi<br/><small>12h – 18h</small></span>
            </label>
            <label class="time-slot-label">
              <input type="checkbox" class="time-slot-cb" value="evening" checked aria-label="Soir 18h-24h" />
              <span>🌙 Soir<br/><small>18h – 24h</small></span>
            </label>
            <label class="time-slot-label">
              <input type="checkbox" class="time-slot-cb" value="night" checked aria-label="Nuit 0h-6h" />
              <span>🌃 Nuit<br/><small>0h – 6h</small></span>
            </label>
          </div>
        </div>

        <!-- Bouton reset filtres -->
        <div class="filter-group filter-reset-group">
          <button class="btn btn-outline btn-sm" id="btn-reset-filters" aria-label="Réinitialiser tous les filtres">
            <i class="fas fa-undo" aria-hidden="true"></i> Réinitialiser
          </button>
          <span id="active-filters-count" class="active-filters-badge" style="display:none;"></span>
        </div>

      </div>
    </div>

    <!-- Zone de chargement -->
    <div id="search-loading" class="loading-state" aria-live="polite" style="display:none;">
      <i class="fas fa-spinner fa-spin" aria-hidden="true"></i>
      <span>Recherche des meilleurs vols...</span>
    </div>

    <!-- Liste des résultats -->
    <div id="results-list" class="results-list" role="list" aria-label="Liste des vols disponibles"></div>

    <!-- État vide -->
    <div id="no-results" class="empty-state" style="display:none;">
      <i class="fas fa-plane-slash" aria-hidden="true"></i>
      <h3>Aucun vol trouvé</h3>
      <p id="no-results-hint">Essayez d'autres dates, d'élargir vos filtres ou de modifier la destination.</p>
      <div class="no-results-actions">
        <button class="btn btn-primary btn-sm" id="btn-reset-filters-empty" aria-label="Effacer tous les filtres">
          <i class="fas fa-undo" aria-hidden="true"></i> Effacer les filtres
        </button>
        <button class="btn btn-outline btn-sm" id="btn-try-flexible" aria-label="Voir les vols sur des dates proches">
          <i class="fas fa-calendar-alt" aria-hidden="true"></i> Dates flexibles ±3j
        </button>
      </div>
    </div>

  </div>
</section>

<!-- ================= PAGE DE RÉSERVATION ================= -->
<section id="booking-section" class="booking-section" aria-labelledby="booking-title" style="display:none;">
  <div class="container">
    <button class="btn btn-outline btn-sm back-btn" id="btn-back-results" aria-label="Retour aux résultats">
      <i class="fas fa-arrow-left" aria-hidden="true"></i> Retour aux vols
    </button>

    <h2 id="booking-title" class="section-title">Finaliser la réservation</h2>

    <div class="booking-layout">
      <!-- Récapitulatif vol -->
      <aside class="booking-summary" aria-label="Récapitulatif du vol sélectionné">
        <h3 class="summary-title"><i class="fas fa-plane" aria-hidden="true"></i> Votre vol</h3>
        <div id="booking-flight-info"></div>
        <div class="price-breakdown" id="price-breakdown"></div>
      </aside>

      <!-- Formulaire réservation -->
      <div class="booking-form-wrapper">
        <form id="booking-form" novalidate aria-label="Formulaire de réservation de vol">
          <fieldset class="form-section">
            <legend><i class="fas fa-user" aria-hidden="true"></i> Informations passager</legend>

            <div class="form-row">
              <div class="form-group">
                <label for="pax-firstname" class="form-label">Prénom <span aria-hidden="true">*</span></label>
                <input type="text" id="pax-firstname" name="first_name" class="form-input" required aria-required="true" autocomplete="given-name" />
                <span class="field-error" id="err-firstname" role="alert"></span>
              </div>
              <div class="form-group">
                <label for="pax-lastname" class="form-label">Nom <span aria-hidden="true">*</span></label>
                <input type="text" id="pax-lastname" name="last_name" class="form-input" required aria-required="true" autocomplete="family-name" />
                <span class="field-error" id="err-lastname" role="alert"></span>
              </div>
            </div>

            <div class="form-group">
              <label for="pax-email" class="form-label">Email <span aria-hidden="true">*</span></label>
              <input type="email" id="pax-email" name="email" class="form-input" required aria-required="true" autocomplete="email" />
              <span class="field-error" id="err-email" role="alert"></span>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label for="pax-passport" class="form-label">Numéro de passeport</label>
                <input type="text" id="pax-passport" name="passport" class="form-input" autocomplete="off" placeholder="Ex : FR1234567" />
              </div>
              <div class="form-group">
                <label for="pax-nationality" class="form-label">Nationalité</label>
                <input type="text" id="pax-nationality" name="nationality" class="form-input" autocomplete="country-name" placeholder="Ex : Française" />
              </div>
            </div>
          </fieldset>

          <fieldset class="form-section">
            <legend><i class="fas fa-chair" aria-hidden="true"></i> Options de vol</legend>
            <div class="form-group">
              <label for="booking-cabin" class="form-label">Classe de cabine</label>
              <select id="booking-cabin" name="cabin_class" class="form-input form-select">
                <option value="economy">Économique</option>
                <option value="business">Business</option>
              </select>
            </div>
            <div class="form-group">
              <label for="booking-seats" class="form-label">Nombre de sièges</label>
              <select id="booking-seats" name="seats_count" class="form-input form-select" aria-describedby="seats-hint">
                <option value="1">1 siège</option>
                <option value="2">2 sièges</option>
                <option value="3">3 sièges</option>
                <option value="4">4 sièges</option>
              </select>
              <span id="seats-hint" class="input-hint">Le prix sera ajusté automatiquement.</span>
            </div>
          </fieldset>

          <!-- RGPD -->
          <div class="form-group consent-group">
            <input type="checkbox" id="booking-consent" name="consent" required aria-required="true" />
            <label for="booking-consent" class="form-label-inline">
              J'accepte que mes données soient traitées conformément à la
              <a href="#mentions-legales" class="link">politique de confidentialité</a> de FlyNow. <span aria-hidden="true">*</span>
            </label>
            <span class="field-error" id="err-consent" role="alert"></span>
          </div>

          <div id="booking-error" class="alert alert-error" role="alert" aria-live="assertive" style="display:none;"></div>
          <div id="booking-success" class="alert alert-success" role="alert" aria-live="assertive" style="display:none;"></div>

          <div class="booking-actions">
            <button type="submit" class="btn btn-primary btn-lg btn-full" id="btn-confirm-booking" aria-label="Confirmer et payer la réservation">
              <i class="fas fa-lock" aria-hidden="true"></i> Confirmer la réservation
            </button>
            <p class="security-note"><i class="fas fa-shield-alt" aria-hidden="true"></i> Paiement sécurisé SSL · Données chiffrées</p>
          </div>
        </form>
      </div>
    </div>
  </div>
</section>

<!-- ================= MES RÉSERVATIONS ================= -->
<section id="my-bookings-section" class="my-bookings-section" aria-labelledby="bookings-title" style="display:none;">
  <div class="container">
    <h2 id="bookings-title" class="section-title">
      <i class="fas fa-ticket-alt" aria-hidden="true"></i> Mes réservations
    </h2>
    <div id="bookings-loading" class="loading-state" aria-live="polite" style="display:none;">
      <i class="fas fa-spinner fa-spin" aria-hidden="true"></i>
      <span>Chargement de vos réservations...</span>
    </div>
    <div id="bookings-list" class="bookings-list" role="list"></div>
    <div id="no-bookings" class="empty-state" style="display:none;">
      <i class="fas fa-inbox" aria-hidden="true"></i>
      <h3>Aucune réservation</h3>
      <p>Vous n'avez pas encore réservé de vol avec FlyNow.</p>
      <button class="btn btn-primary" id="btn-go-search">Rechercher un vol</button>
    </div>
  </div>
</section>

<!-- ================= MON COMPTE ================= -->
<section id="profile-section" class="profile-section" aria-labelledby="profile-title" style="display:none;">
  <div class="container">
    <h2 id="profile-title" class="section-title">
      <i class="fas fa-user-circle" aria-hidden="true"></i> Mon compte
    </h2>
    <div class="profile-layout">
      <div class="profile-card">
        <div class="profile-avatar" aria-hidden="true"><i class="fas fa-user-circle"></i></div>
        <div id="profile-info" class="profile-info"></div>
        <div class="profile-actions">
          <button class="btn btn-outline btn-sm" id="btn-delete-account" aria-label="Supprimer définitivement mon compte (action irréversible)">
            <i class="fas fa-trash-alt" aria-hidden="true"></i> Supprimer mon compte
          </button>
        </div>
      </div>
      <div class="profile-stats" id="profile-stats">
        <article class="stat-card">
          <span class="stat-value" id="stat-flights">-</span>
          <span class="stat-label">Vols réservés</span>
        </article>
        <article class="stat-card">
          <span class="stat-value" id="stat-amount">-</span>
          <span class="stat-label">Total dépensé</span>
        </article>
      </div>
    </div>
  </div>
</section>

<!-- ================= CONFIRMATION DE RÉSERVATION ================= -->
<section id="confirmation-section" class="confirmation-section" aria-labelledby="confirm-title" style="display:none;">
  <div class="container">
    <div class="confirmation-wrapper">
      <div class="confirmation-icon" aria-hidden="true">
        <i class="fas fa-check-circle"></i>
      </div>
      <h2 id="confirm-title" class="confirmation-title">Réservation confirmée !</h2>
      <p class="confirmation-subtitle">Votre billet a été émis avec succès. Conservez votre référence.</p>

      <!-- Billet stylisé -->
      <div class="ticket" id="ticket-card" role="region" aria-label="Billet de vol">
        <div class="ticket-header">
          <span class="ticket-logo"><i class="fas fa-plane-departure" aria-hidden="true"></i> FlyNow</span>
          <span class="ticket-ref" id="ticket-ref">–</span>
        </div>
        <div class="ticket-route">
          <div class="ticket-point">
            <div class="ticket-code" id="ticket-origin-code">–</div>
            <div class="ticket-city" id="ticket-origin-city">–</div>
            <div class="ticket-time" id="ticket-dep-time">–</div>
          </div>
          <div class="ticket-middle">
            <div class="ticket-plane-line">
              <i class="fas fa-plane" aria-hidden="true"></i>
            </div>
            <div class="ticket-duration" id="ticket-duration">–</div>
          </div>
          <div class="ticket-point">
            <div class="ticket-code" id="ticket-dest-code">–</div>
            <div class="ticket-city" id="ticket-dest-city">–</div>
            <div class="ticket-time" id="ticket-arr-time">–</div>
          </div>
        </div>
        <div class="ticket-tear" aria-hidden="true"></div>
        <div class="ticket-footer">
          <div class="ticket-detail">
            <span class="ticket-label">Passager</span>
            <span class="ticket-value" id="ticket-passenger">–</span>
          </div>
          <div class="ticket-detail">
            <span class="ticket-label">Date</span>
            <span class="ticket-value" id="ticket-date">–</span>
          </div>
          <div class="ticket-detail">
            <span class="ticket-label">Classe</span>
            <span class="ticket-value" id="ticket-cabin">–</span>
          </div>
          <div class="ticket-detail">
            <span class="ticket-label">Sièges</span>
            <span class="ticket-value" id="ticket-seats">–</span>
          </div>
          <div class="ticket-detail">
            <span class="ticket-label">Compagnie</span>
            <span class="ticket-value" id="ticket-airline">–</span>
          </div>
          <div class="ticket-detail">
            <span class="ticket-label">Vol</span>
            <span class="ticket-value" id="ticket-flight-number">–</span>
          </div>
          <div class="ticket-detail ticket-total">
            <span class="ticket-label">Total payé</span>
            <span class="ticket-value" id="ticket-total">–</span>
          </div>
        </div>
      </div>

      <div class="confirmation-actions">
        <button class="btn btn-outline" id="btn-print-ticket" aria-label="Imprimer le billet">
          <i class="fas fa-print" aria-hidden="true"></i> Imprimer
        </button>
        <button class="btn btn-primary" id="btn-go-bookings" aria-label="Voir toutes mes réservations">
          <i class="fas fa-ticket-alt" aria-hidden="true"></i> Mes réservations
        </button>
        <button class="btn btn-outline" id="btn-new-search" aria-label="Effectuer une nouvelle recherche">
          <i class="fas fa-search" aria-hidden="true"></i> Nouvelle recherche
        </button>
      </div>
    </div>
  </div>
</section>

<!-- ================= DÉTAIL RÉSERVATION (depuis Mes réservations) ================= -->
<section id="booking-detail-section" class="booking-detail-section" aria-labelledby="detail-title" style="display:none;">
  <div class="container">
    <button class="btn btn-outline btn-sm back-btn" id="btn-back-bookings" aria-label="Retour à mes réservations">
      <i class="fas fa-arrow-left" aria-hidden="true"></i> Retour
    </button>
    <h2 id="detail-title" class="section-title">Détail de la réservation</h2>
    <div id="booking-detail-content"></div>
  </div>
</section>

<!-- ================= PAGES LÉGALES (Mentions / CGU / RGPD / Accessibilité) ================= -->
<section id="legal-section" class="legal-section" aria-labelledby="legal-title" style="display:none;">
  <div class="container">
    <button class="btn btn-outline btn-sm back-btn" id="btn-back-legal" aria-label="Retour à l'accueil">
      <i class="fas fa-arrow-left" aria-hidden="true"></i> Retour
    </button>
    <div id="legal-content" class="legal-content"></div>
  </div>
</section>

<!-- ================= MODALE CONNEXION / INSCRIPTION ================= -->
<div id="auth-modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" style="display:none;">
  <div class="modal-overlay" id="modal-overlay"></div>
  <div class="modal-box">
    <button class="modal-close" id="btn-close-modal" aria-label="Fermer la fenêtre de connexion">
      <i class="fas fa-times" aria-hidden="true"></i>
    </button>

    <div class="modal-tabs" role="tablist" aria-label="Connexion ou création de compte">
      <button type="button" class="modal-tab active" role="tab" aria-selected="true" id="tab-login" data-target="login-form">Se connecter</button>
      <button type="button" class="modal-tab" role="tab" aria-selected="false" id="tab-register" data-target="register-form">Créer un compte</button>
    </div>

    <!-- Formulaire Connexion -->
    <form id="login-form" novalidate aria-label="Formulaire de connexion">
      <h2 id="modal-title" class="modal-title">Connexion</h2>

      <div class="form-group">
        <label for="login-email" class="form-label">Adresse email <span aria-hidden="true">*</span></label>
        <div class="input-with-icon">
          <i class="fas fa-envelope input-icon" aria-hidden="true"></i>
          <input type="email" id="login-email" name="email" class="form-input" required aria-required="true" autocomplete="email" placeholder="votre@email.fr" />
        </div>
        <span class="field-error" id="err-login-email" role="alert"></span>
      </div>

      <div class="form-group">
        <label for="login-password" class="form-label">Mot de passe <span aria-hidden="true">*</span></label>
        <div class="input-with-icon">
          <i class="fas fa-lock input-icon" aria-hidden="true"></i>
          <input type="password" id="login-password" name="password" class="form-input" required aria-required="true" autocomplete="current-password" placeholder="••••••••" />
          <button type="button" class="toggle-pw" aria-label="Afficher ou masquer le mot de passe" data-target="login-password">
            <i class="fas fa-eye" aria-hidden="true"></i>
          </button>
        </div>
        <span class="field-error" id="err-login-password" role="alert"></span>
      </div>

      <div id="login-alert" class="alert" role="alert" aria-live="assertive" style="display:none;"></div>

      <button type="submit" class="btn btn-primary btn-full" id="btn-login" aria-label="Se connecter à mon compte FlyNow">
        <i class="fas fa-sign-in-alt" aria-hidden="true"></i> Se connecter
      </button>

      <p class="demo-hint"><strong>Compte démo :</strong> demo@flynow.fr / Demo1234!</p>
    </form>

    <!-- Formulaire Inscription -->
    <form id="register-form" novalidate aria-label="Formulaire de création de compte" style="display:none;">
      <h2 class="modal-title">Créer un compte</h2>

      <div class="form-group">
        <label for="reg-name" class="form-label">Prénom et nom <span aria-hidden="true">*</span></label>
        <div class="input-with-icon">
          <i class="fas fa-user input-icon" aria-hidden="true"></i>
          <input type="text" id="reg-name" name="name" class="form-input" required aria-required="true" autocomplete="name" placeholder="Marie Dupont" />
        </div>
        <span class="field-error" id="err-reg-name" role="alert"></span>
      </div>

      <div class="form-group">
        <label for="reg-email" class="form-label">Adresse email <span aria-hidden="true">*</span></label>
        <div class="input-with-icon">
          <i class="fas fa-envelope input-icon" aria-hidden="true"></i>
          <input type="email" id="reg-email" name="email" class="form-input" required aria-required="true" autocomplete="email" placeholder="votre@email.fr" />
        </div>
        <span class="field-error" id="err-reg-email" role="alert"></span>
      </div>

      <div class="form-group">
        <label for="reg-password" class="form-label">Mot de passe <span aria-hidden="true">*</span></label>
        <div class="input-with-icon">
          <i class="fas fa-lock input-icon" aria-hidden="true"></i>
          <input type="password" id="reg-password" name="password" class="form-input" required aria-required="true" autocomplete="new-password" placeholder="8 car. min, 1 majuscule, 1 chiffre" aria-describedby="pw-rules" />
          <button type="button" class="toggle-pw" aria-label="Afficher ou masquer le mot de passe" data-target="reg-password">
            <i class="fas fa-eye" aria-hidden="true"></i>
          </button>
        </div>
        <span id="pw-rules" class="input-hint">8 caractères minimum, 1 majuscule, 1 chiffre.</span>
        <div id="pw-strength" class="pw-strength" aria-live="polite"></div>
        <span class="field-error" id="err-reg-password" role="alert"></span>
      </div>

      <div class="form-group consent-group">
        <input type="checkbox" id="reg-consent" name="gdpr_consent" required aria-required="true" />
        <label for="reg-consent" class="form-label-inline">
          J'accepte la <a href="#mentions-legales" class="link">politique de confidentialité</a> et les <a href="#cgu" class="link">CGU</a>. <span aria-hidden="true">*</span>
        </label>
        <span class="field-error" id="err-reg-consent" role="alert"></span>
      </div>

      <div id="register-alert" class="alert" role="alert" aria-live="assertive" style="display:none;"></div>

      <button type="submit" class="btn btn-primary btn-full" id="btn-register" aria-label="Créer mon compte FlyNow">
        <i class="fas fa-user-plus" aria-hidden="true"></i> Créer mon compte
      </button>
    </form>
  </div>
</div>

<!-- ================= MODAL CONFIRMATION SUPPRESSION ================= -->
<div id="confirm-modal" class="modal" role="dialog" aria-modal="true" aria-labelledby="confirm-modal-title" style="display:none;">
  <div class="modal-overlay" id="confirm-overlay"></div>
  <div class="modal-box modal-sm">
    <h2 id="confirm-modal-title" class="modal-title">Confirmer l'action</h2>
    <p id="confirm-message" class="confirm-message"></p>
    <div class="modal-actions">
      <button class="btn btn-outline" id="btn-confirm-cancel">Annuler</button>
      <button class="btn btn-danger" id="btn-confirm-ok">Confirmer</button>
    </div>
  </div>
</div>

<!-- ================= TOAST NOTIFICATIONS ================= -->
<div id="toast-container" class="toast-container" aria-live="polite" aria-atomic="true" role="status"></div>

</main>

<!-- ================= FOOTER ================= -->
<footer class="site-footer" role="contentinfo">
  <div class="container footer-grid">
    <div class="footer-brand">
      <a href="#" class="logo" aria-label="FlyNow - Accueil">
        <i class="fas fa-plane-departure" aria-hidden="true"></i>
        <span>Fly<strong>Now</strong></span>
      </a>
      <p>La plateforme de réservation de vols simple, rapide et sécurisée.</p>
    </div>
    <nav aria-label="Liens légaux">
      <ul class="footer-links">
        <li><a href="#mentions-legales" id="link-mentions-footer">Mentions légales</a></li>
        <li><a href="#cgu" id="link-cgu">CGU</a></li>
        <li><a href="#confidentialite" id="link-rgpd">Confidentialité (RGPD)</a></li>
        <li><a href="#accessibilite" id="link-a11y">Accessibilité</a></li>
      </ul>
    </nav>
    <div class="footer-social">
      <a href="https://twitter.com" aria-label="FlyNow sur Twitter" rel="noopener noreferrer" target="_blank"><i class="fab fa-twitter" aria-hidden="true"></i></a>
      <a href="https://facebook.com" aria-label="FlyNow sur Facebook" rel="noopener noreferrer" target="_blank"><i class="fab fa-facebook" aria-hidden="true"></i></a>
      <a href="https://instagram.com" aria-label="FlyNow sur Instagram" rel="noopener noreferrer" target="_blank"><i class="fab fa-instagram" aria-hidden="true"></i></a>
      <a href="https://linkedin.com" aria-label="FlyNow sur LinkedIn" rel="noopener noreferrer" target="_blank"><i class="fab fa-linkedin" aria-hidden="true"></i></a>
    </div>
  </div>
  <div class="footer-bottom">
    <p>&copy; <span id="year"></span> FlyNow. Tous droits réservés. | Projet pédagogique.</p>
  </div>
</footer>

<!-- Scripts -->
<script src="/static/app.js"></script>
</body>
</html>`)
})

export default app
