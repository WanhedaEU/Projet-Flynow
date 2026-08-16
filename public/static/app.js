/* ============================================================
   FlyNow — app.js
   SPA frontend complet — Hono + Cloudflare Workers + D1
   Architecture : State singleton + api() helper + showSection()
   Dual-form : hero form (origin/destination) + standalone form (-sa suffix)
   ============================================================ */

'use strict';

/* ============================================================
   1. ÉTAT GLOBAL (State)
   ============================================================ */
const State = {
  user:          null,   // { id, name, email, created_at, gdpr_consent }
  token:         null,   // JWT Bearer
  flights:       [],     // résultats bruts du dernier /search
  allFlights:    [],     // copie pour filtrage côté client
  byDate:        {},     // { "2026-08-01": { min_price, count } } flexible
  meta:          {},     // { price_min, price_max, duration_min, duration_max, airlines[] }
  searchParams:  {},     // derniers paramètres de recherche
  selectedFlight:null,   // vol sélectionné pour réservation
  prevSection:   'home', // pour le bouton "retour"
  destinations:  [],     // liste destinations populaires
};

/* ============================================================
   2. UTILITAIRES
   ============================================================ */

/** Formate une durée en minutes → "1h30" */
function formatDuration(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m > 0 ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

/** Formate un prix entier → "1 234 €" */
function formatPrice(n) {
  return Number(n).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
}

/** Formate une date ISO → "lun. 1 janv. 2026" */
function formatDate(iso) {
  return new Date(iso).toLocaleDateString('fr-FR', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });
}

/** Formate une heure depuis datetime ISO → "08:45" */
function formatTime(iso) {
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

/** Échappe le HTML pour éviter les injections dans les templates */
function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Debounce — retarde l'exécution de fn de `delay` ms */
function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/* ============================================================
   3. HELPER API — fetch centralisé
   ============================================================ */
async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (State.token) headers['Authorization'] = `Bearer ${State.token}`;

  const res = await fetch(path, { ...options, headers });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { error: text }; }

  if (!res.ok) {
    const msg = data?.error || data?.message || `Erreur ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

/* ============================================================
   4. NAVIGATION SPA — showSection()
   ============================================================ */
const SECTIONS = ['home', 'search', 'destinations', 'results', 'booking', 'bookings', 'profile', 'legal', 'about', 'how', 'faq', 'contact', 'airlines'];

function showSection(name, options = {}) {
  if (!SECTIONS.includes(name)) return;

  // Mémorise la section précédente
  const current = SECTIONS.find(s => {
    const el = document.getElementById(`section-${s}`);
    return el && el.style.display !== 'none';
  });
  if (current && current !== name) State.prevSection = current;

  // Affiche / cache
  SECTIONS.forEach(s => {
    const el = document.getElementById(`section-${s}`);
    if (el) el.style.display = s === name ? '' : 'none';
  });

  // Active le lien nav correspondant
  document.querySelectorAll('[data-section]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.section === name);
  });

  // Scroll haut (sauf si option preserveScroll)
  if (!options.preserveScroll) window.scrollTo({ top: 0, behavior: 'smooth' });

  // Actions spécifiques à la section
  if (name === 'bookings')      loadBookings();
  if (name === 'profile')       loadProfile();
  if (name === 'home')          initHome();
  if (name === 'destinations')  loadDestinationsAll();
  if (name === 'airlines')      renderAirlines();
  if (name === 'faq')           initFaq();
  if (name === 'contact')       initContactForm();
  if (name === 'search')        initSearchPage();

  // Ferme le menu mobile si ouvert
  closeMobileMenu();
}

/* ============================================================
   5. TOASTS — notifications éphémères
   ============================================================ */
function showToast(title, message, type = 'info', duration = 5000) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const icons = { success: 'fa-check-circle', error: 'fa-times-circle', warning: 'fa-exclamation-triangle', info: 'fa-info-circle' };
  const icon = icons[type] || icons.info;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.setAttribute('role', 'alert');
  toast.setAttribute('aria-live', 'assertive');
  toast.innerHTML = `
    <div class="toast-icon"><i class="fas ${icon}" aria-hidden="true"></i></div>
    <div class="toast-body">
      <div class="toast-title">${esc(title)}</div>
      ${message ? `<div class="toast-message">${esc(message)}</div>` : ''}
    </div>
    <button class="toast-close" aria-label="Fermer la notification"><i class="fas fa-times" aria-hidden="true"></i></button>
  `;

  const close = () => {
    toast.style.animation = 'toastOut .3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  };
  toast.querySelector('.toast-close').addEventListener('click', close);

  container.appendChild(toast);
  setTimeout(close, duration);
}

/* ============================================================
   6. BANDEAU COOKIES RGPD
   ============================================================ */
function initCookieBanner() {
  const consent = localStorage.getItem('fn_cookies');
  const banner  = document.getElementById('cookie-banner');
  if (!banner) return;

  if (!consent) {
    banner.style.display = '';
    banner.style.animation = 'toastIn .4s ease';
  }

  document.getElementById('btn-accept-cookies')?.addEventListener('click', () => {
    localStorage.setItem('fn_cookies', 'accepted');
    banner.style.display = 'none';
  });
  document.getElementById('btn-refuse-cookies')?.addEventListener('click', () => {
    localStorage.setItem('fn_cookies', 'refused');
    banner.style.display = 'none';
  });
  document.getElementById('link-mentions')?.addEventListener('click', (e) => {
    e.preventDefault();
    showSection('legal');
  });
}

/* ============================================================
   7. HEADER — hamburger + menu mobile + overlay
   ============================================================ */
function initNav() {
  const hamburger = document.getElementById('nav-hamburger');
  const mobileNav = document.getElementById('nav-mobile');
  const overlay   = document.getElementById('nav-overlay');

  function openMobileMenu() {
    mobileNav?.classList.add('open');
    overlay?.classList.add('open');
    hamburger?.setAttribute('aria-expanded', 'true');
    mobileNav?.setAttribute('aria-hidden', 'false');
  }

  hamburger?.addEventListener('click', () => {
    const isOpen = mobileNav?.classList.contains('open');
    isOpen ? closeMobileMenu() : openMobileMenu();
  });

  overlay?.addEventListener('click', closeMobileMenu);

  // Liens de navigation (desktop + mobile)
  document.querySelectorAll('[data-section]').forEach(btn => {
    btn.addEventListener('click', () => {
      const section = btn.dataset.section;
      if (section === 'bookings' && !State.user) { openModal('login'); return; }
      if (section === 'profile'  && !State.user) { openModal('login'); return; }
      showSection(section);
    });
  });

  // Logo → home
  document.getElementById('nav-logo')?.addEventListener('click', (e) => {
    e.preventDefault();
    showSection('home');
  });

  // Boutons auth nav
  document.getElementById('btn-nav-login')?.addEventListener('click', () => openModal('login'));
  document.getElementById('btn-nav-register')?.addEventListener('click', () => openModal('register'));
  document.getElementById('btn-nav-logout')?.addEventListener('click', logout);

  // Boutons auth mobile
  document.getElementById('btn-mobile-login')?.addEventListener('click', () => { closeMobileMenu(); openModal('login'); });
  document.getElementById('btn-mobile-register')?.addEventListener('click', () => { closeMobileMenu(); openModal('register'); });
  document.getElementById('btn-mobile-logout')?.addEventListener('click', () => { closeMobileMenu(); logout(); });
}

function closeMobileMenu() {
  const hamburger = document.getElementById('nav-hamburger');
  const mobileNav = document.getElementById('nav-mobile');
  const overlay   = document.getElementById('nav-overlay');
  mobileNav?.classList.remove('open');
  overlay?.classList.remove('open');
  hamburger?.setAttribute('aria-expanded', 'false');
  mobileNav?.setAttribute('aria-hidden', 'true');
}

/* Met à jour la nav selon l'état de connexion */
function updateAuthUI() {
  const loggedIn = !!State.user;

  // Desktop
  document.getElementById('nav-guest')?.style && (document.getElementById('nav-guest').style.display = loggedIn ? 'none' : '');
  document.getElementById('nav-user-info')?.style && (document.getElementById('nav-user-info').style.display = loggedIn ? '' : 'none');
  if (loggedIn) {
    const el = document.getElementById('nav-user-name');
    if (el) el.textContent = State.user.name || State.user.email;
  }

  // Liens protégés
  ['nav-bookings', 'nav-profile', 'nav-mobile-bookings', 'nav-mobile-profile'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = loggedIn ? '' : 'none';
  });

  // Mobile auth
  document.getElementById('nav-mobile-guest')?.style && (document.getElementById('nav-mobile-guest').style.display = loggedIn ? 'none' : '');
  document.getElementById('nav-mobile-user')?.style && (document.getElementById('nav-mobile-user').style.display = loggedIn ? '' : 'none');
}

/* ============================================================
   8. AUTHENTIFICATION
   ============================================================ */

/* ---- Modales ---- */
function openModal(name) {
  document.getElementById(`modal-${name}`)?.classList.add('open');
  document.body.style.overflow = 'hidden';
  // Focus premier champ
  setTimeout(() => {
    document.getElementById(`${name}-email`)?.focus() ||
    document.getElementById(`${name}-name`)?.focus();
  }, 100);
}

function closeModals() {
  document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('open'));
  document.body.style.overflow = '';
}

function initModals() {
  // Fermeture par overlay
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModals();
    });
  });

  // Boutons fermeture
  document.getElementById('close-login')?.addEventListener('click', closeModals);
  document.getElementById('close-register')?.addEventListener('click', closeModals);

  // Switch login ↔ register
  document.getElementById('switch-to-register')?.addEventListener('click', (e) => {
    e.preventDefault(); closeModals(); openModal('register');
  });
  document.getElementById('switch-to-login')?.addEventListener('click', (e) => {
    e.preventDefault(); closeModals(); openModal('login');
  });

  // Liens confidentialité dans register
  document.getElementById('register-link-privacy')?.addEventListener('click', (e) => {
    e.preventDefault(); closeModals(); showSection('legal');
  });

  // Échap ferme les modales
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModals();
  });

  // Formulaire connexion
  document.getElementById('login-form')?.addEventListener('submit', handleLogin);

  // Formulaire inscription
  document.getElementById('register-form')?.addEventListener('submit', handleRegister);

  // Indicateur force mot de passe
  document.getElementById('register-password')?.addEventListener('input', updatePasswordStrength);
}

/* ---- Connexion ---- */
async function handleLogin(e) {
  e.preventDefault();
  const email    = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const btn      = document.getElementById('btn-login-submit');

  // Reset erreurs
  ['login-email-error', 'login-password-error'].forEach(id => {
    const el = document.getElementById(id); if (el) el.textContent = '';
  });

  if (!email) { setFieldError('login-email-error', 'L\'e-mail est requis.'); return; }
  if (!password) { setFieldError('login-password-error', 'Le mot de passe est requis.'); return; }

  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Connexion…';

  try {
    const data = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    State.token = data.token;
    State.user  = data.user;
    localStorage.setItem('fn_token', data.token);
    updateAuthUI();
    closeModals();
    document.getElementById('login-form').reset();
    showToast('Connexion réussie', `Bienvenue, ${State.user.name || State.user.email} !`, 'success');
  } catch (err) {
    setFieldError('login-password-error', err.message || 'Identifiants incorrects.');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fas fa-sign-in-alt" aria-hidden="true"></i> Se connecter';
  }
}

/* ---- Inscription ---- */
async function handleRegister(e) {
  e.preventDefault();
  const name     = document.getElementById('register-name').value.trim();
  const email    = document.getElementById('register-email').value.trim();
  const password = document.getElementById('register-password').value;
  const consent  = document.getElementById('register-consent').checked;
  const btn      = document.getElementById('btn-register-submit');

  // Reset erreurs
  ['register-name-error', 'register-email-error', 'register-password-error', 'register-consent-error']
    .forEach(id => { const el = document.getElementById(id); if (el) el.textContent = ''; });

  let valid = true;
  if (!name || name.length < 2)  { setFieldError('register-name-error', 'Le nom doit comporter au moins 2 caractères.'); valid = false; }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setFieldError('register-email-error', 'Adresse e-mail invalide.'); valid = false; }
  if (!password || password.length < 8) { setFieldError('register-password-error', 'Le mot de passe doit comporter au moins 8 caractères.'); valid = false; }
  if (!consent) { setFieldError('register-consent-error', 'Vous devez accepter la politique de confidentialité.'); valid = false; }
  if (!valid) return;

  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Création…';

  try {
    const data = await api('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, gdpr_consent: true }),
    });
    State.token = data.token;
    State.user  = data.user;
    localStorage.setItem('fn_token', data.token);
    updateAuthUI();
    closeModals();
    document.getElementById('register-form').reset();
    resetPasswordStrength();
    showToast('Compte créé !', `Bienvenue sur FlyNow, ${State.user.name} !`, 'success');
  } catch (err) {
    setFieldError('register-email-error', err.message || 'Erreur lors de la création du compte.');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fas fa-user-plus" aria-hidden="true"></i> Créer mon compte';
  }
}

/* ---- Force mot de passe ---- */
function updatePasswordStrength() {
  const password = document.getElementById('register-password')?.value || '';
  const bars     = [1, 2, 3, 4].map(n => document.getElementById(`sb${n}`));
  const label    = document.getElementById('password-strength-label');

  let score = 0;
  if (password.length >= 8)  score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  const levels = ['', 'weak', 'medium', 'medium', 'strong'];
  const labels = ['', 'Faible', 'Moyen', 'Bon', 'Fort'];
  const colors = { weak: '#dc2626', medium: '#f59e0b', strong: '#16a34a' };

  bars.forEach((bar, i) => {
    if (!bar) return;
    bar.className = 'strength-bar';
    if (i < score) {
      bar.classList.add(levels[score] || 'weak');
      bar.style.backgroundColor = colors[levels[score]] || '#dc2626';
    } else {
      bar.style.backgroundColor = '';
    }
  });

  if (label) {
    label.textContent = password.length > 0 ? (labels[score] || '') : '';
    label.style.color = colors[levels[score]] || '';
  }
}

function resetPasswordStrength() {
  [1, 2, 3, 4].forEach(n => {
    const bar = document.getElementById(`sb${n}`);
    if (bar) { bar.className = 'strength-bar'; bar.style.backgroundColor = ''; }
  });
  const label = document.getElementById('password-strength-label');
  if (label) { label.textContent = ''; label.style.color = ''; }
}

/* ---- Déconnexion ---- */
function logout() {
  State.user  = null;
  State.token = null;
  localStorage.removeItem('fn_token');
  updateAuthUI();
  showSection('home');
  showToast('Déconnexion', 'Vous avez été déconnecté.', 'info');
}

/* ---- Chargement token persistant ---- */
async function loadUserFromToken() {
  const token = localStorage.getItem('fn_token');
  if (!token) return;
  State.token = token;
  try {
    const data = await api('/api/auth/me');
    State.user = data;
    updateAuthUI();
  } catch {
    State.token = null;
    State.user  = null;
    localStorage.removeItem('fn_token');
  }
}

/* ---- Helpers erreurs champs ---- */
function setFieldError(id, msg) {
  const el = document.getElementById(id);
  if (el) el.textContent = msg;
}

/* ============================================================
   9. SECTION HOME — deals + destinations + scroll-reveal
   ============================================================ */
function initHome() {
  loadDeals();
  loadDestinations();
  loadHeroStats();
  initScrollReveal();
}

/* Compteurs animés dans le hero (stats live depuis API) */
async function loadHeroStats() {
  try {
    const data = await api('/api/flights/destinations/all');
    const destCount  = data.count || 17;
    const flightCount = data.destinations?.reduce((a, d) => a + (d.flight_count || 0), 0) || 38;
    const airlineSet = new Set();
    // On anime les chiffres
    animateCounter('stat-flights',  flightCount, 1200);
    animateCounter('stat-destinations', destCount, 1000);
    // Compagnies depuis les vols
    const minPrice = Math.min(...(data.destinations || []).map(d => d.min_price_economy).filter(Boolean));
    const el = document.getElementById('stat-min-price');
    if (el && minPrice) {
      setTimeout(() => {
        el.textContent = formatPrice(minPrice);
        el.closest('.hero-stat-value')?.classList.add('stat-updated');
      }, 600);
    }
  } catch { /* silencieux */ }
}

function animateCounter(id, target, duration = 1000) {
  const el = document.getElementById(id);
  if (!el) return;
  const start = 0;
  const startTime = performance.now();
  function step(now) {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    // Easing out cubic
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(start + (target - start) * eased) + (el.dataset.suffix || '');
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

/* ---- Offres du moment — alimentées par l'API destinations/all ---- */
async function loadDeals() {
  const grid = document.getElementById('deals-grid');
  if (!grid) return;

  // Données de fallback enrichies
  const FALLBACK_DEALS = [
    { from: 'Paris', fromCode: 'CDG', to: 'Barcelone', code: 'BCN', price: 24.99, countdown: 3,
      img: 'https://images.unsplash.com/photo-1583422409516-2895a77efded?w=600&q=80', emoji: '🇪🇸', tag: 'Populaire' },
    { from: 'Paris', fromCode: 'CDG', to: 'Marrakech', code: 'RAK', price: 49.99, countdown: 7,
      img: 'https://images.unsplash.com/photo-1597212618440-806262de4f6b?w=600&q=80', emoji: '🇲🇦', tag: 'Exotique' },
    { from: 'Paris', fromCode: 'CDG', to: 'Londres',   code: 'LHR', price: 59,    countdown: 1,
      img: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=600&q=80', emoji: '🇬🇧', tag: 'Flash' },
  ];

  let deals = FALLBACK_DEALS;

  // Tenter de charger les vraies données depuis l'API
  try {
    const data = await api('/api/flights/destinations/all');
    const destinations = (data.destinations || []).slice(0, 3);
    if (destinations.length >= 2) {
      deals = destinations.map(d => ({
        from: 'Paris', fromCode: 'CDG',
        to: d.city || d.code,
        code: d.code,
        price: d.min_price_economy,
        countdown: 2 + Math.floor(Math.random() * 8),
        img: DEST_PHOTOS[d.code] || 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?w=600&q=80',
        emoji: d.emoji || '✈️',
        tag: d.min_price_economy < 50 ? '🔥 Prix cassé' : d.flight_count > 3 ? 'Populaire' : 'Disponible',
      }));
    }
  } catch { /* Utiliser fallback */ }

  const shown = deals.slice(0, 3);
  grid.innerHTML = shown.map(d => {
    const saving = Math.round(d.price * 0.3 + 20); // prix barré simulé
    const originalPrice = Math.round(d.price + saving);
    return `
    <article class="deal-card" role="article" aria-label="Offre ${esc(d.from)} vers ${esc(d.to)}">
      <div class="deal-photo" style="background-image:url('${d.img}');" role="img" aria-label="Photo de ${esc(d.to)}">
        <div class="deal-badge">
          <i class="fas fa-bolt" aria-hidden="true"></i> ${esc(d.tag || 'Offre flash')}
        </div>
        <div class="deal-savings">-${Math.round(saving / originalPrice * 100)}%</div>
      </div>
      <div class="deal-body">
        <div class="deal-route">
          <span class="deal-city">${d.emoji ? d.emoji + ' ' : ''}${esc(d.to)}</span>
        </div>
        <div class="deal-from">au départ de ${esc(d.from)}</div>
        <div class="deal-price-block">
          <div class="deal-price-old">${formatPrice(originalPrice)}</div>
          <div class="deal-price-new">Dès <strong>${formatPrice(d.price)}</strong></div>
        </div>
        <div class="deal-countdown-bar">
          <i class="fas fa-fire-alt" aria-hidden="true"></i>
          <span>Expire dans <strong id="deal-timer-${d.code}">—</strong></span>
        </div>
        <button class="btn btn-primary btn-sm w-full deal-cta"
                onclick="quickSearch('CDG','${esc(d.code)}')">
          Réserver maintenant <i class="fas fa-arrow-right" aria-hidden="true"></i>
        </button>
      </div>
    </article>
  `}).join('');

  // Décomptes
  shown.forEach(d => startCountdown(`deal-timer-${d.code}`, d.countdown));
}

function startCountdown(id, days) {
  const el = document.getElementById(id);
  if (!el) return;

  const end = Date.now() + days * 24 * 3600 * 1000;
  function update() {
    const diff = end - Date.now();
    if (diff <= 0) { el.textContent = 'Expiré'; return; }
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    el.textContent = `${String(h).padStart(2,'0')}h ${String(m).padStart(2,'0')}m ${String(s).padStart(2,'0')}s`;
    setTimeout(update, 1000);
  }
  update();
}

/**
 * Lance une recherche rapide depuis deal ou footer
 * Remplit LES DEUX formulaires (hero + standalone) pour cohérence
 */
function quickSearch(origin, dest) {
  const today = new Date().toISOString().slice(0, 10);

  // Remplir le formulaire hero
  const originEl = document.getElementById('origin');
  const destEl   = document.getElementById('destination');
  const dateEl   = document.getElementById('departure-date');
  if (originEl) { originEl.value = origin; originEl.dataset.code = origin; }
  if (destEl)   { destEl.value   = dest;   destEl.dataset.code   = dest;   }
  if (dateEl)   dateEl.value = today;

  // Remplir le formulaire standalone
  const originSa = document.getElementById('origin-sa');
  const destSa   = document.getElementById('destination-sa');
  const dateSa   = document.getElementById('departure-date-sa');
  if (originSa) { originSa.value = origin; originSa.dataset.code = origin; }
  if (destSa)   { destSa.value   = dest;   destSa.dataset.code   = dest;   }
  if (dateSa)   dateSa.value = today;

  // Aller sur la section search et déclencher la recherche depuis le formulaire standalone
  showSection('search');
  setTimeout(() => {
    document.getElementById('search-form-standalone')?.dispatchEvent(new Event('submit'));
  }, 100);
}

/* ---- Destinations populaires ---- */
const DEST_PHOTOS = {
  // France
  CDG: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=600&q=80', // Paris Tour Eiffel
  ORY: 'https://images.unsplash.com/photo-1431274172761-fca41d930114?w=600&q=80', // Paris vue aérienne
  NCE: 'https://images.unsplash.com/photo-1555881400-74d7acaacd8b?w=600&q=80', // Nice Promenade
  LYS: 'https://images.unsplash.com/photo-1524484485831-a92ffc0de03f?w=600&q=80', // Lyon vieux quartier
  MRS: 'https://images.unsplash.com/photo-1580968953330-0b0a62b7b540?w=600&q=80', // Marseille port

  // Royaume-Uni
  LHR: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=600&q=80', // Londres Tower Bridge
  LGW: 'https://images.unsplash.com/photo-1543832923-44667a44c804?w=600&q=80', // Londres Big Ben
  STN: 'https://images.unsplash.com/photo-1529655683826-aba9b3e77383?w=600&q=80', // Londres skyline

  // Espagne
  BCN: 'https://images.unsplash.com/photo-1583422409516-2895a77efded?w=600&q=80', // Barcelone Sagrada
  MAD: 'https://images.unsplash.com/photo-1543783207-ec64e4d95325?w=600&q=80', // Madrid

  // Italie
  FCO: 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=600&q=80', // Rome Colisée
  CIA: 'https://images.unsplash.com/photo-1515542622106-78bda8ba0e5b?w=600&q=80', // Rome vue panoramique
  MXP: 'https://images.unsplash.com/photo-1520350197969-e0d5bb3ccc3a?w=600&q=80', // Milan cathédrale

  // Portugal
  LIS: 'https://images.unsplash.com/photo-1513735492246-483525079686?w=600&q=80', // Lisbonne

  // Pays-Bas
  AMS: 'https://images.unsplash.com/photo-1534351590666-13e3e96b5017?w=600&q=80', // Amsterdam canaux

  // Maroc
  RAK: 'https://images.unsplash.com/photo-1597212618440-806262de4f6b?w=600&q=80', // Marrakech
  CMN: 'https://images.unsplash.com/photo-1539020140153-e479b8c22e70?w=600&q=80', // Casablanca

  // Émirats / Moyen-Orient
  DXB: 'https://images.unsplash.com/photo-1545579133-99bb5ab189bd?w=600&q=80', // Dubaï skyline
  DOH: 'https://images.unsplash.com/photo-1577948000111-9c970dfe3743?w=600&q=80', // Doha

  // Asie
  NRT: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=600&q=80', // Tokyo
  BKK: 'https://images.unsplash.com/photo-1508009603885-50cf7c579365?w=600&q=80', // Bangkok
  SIN: 'https://images.unsplash.com/photo-1525625293386-3f8f99389edd?w=600&q=80', // Singapour

  // Amériques
  JFK: 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=600&q=80', // New York
  LAX: 'https://images.unsplash.com/photo-1534190760961-74e8c1c5c3da?w=600&q=80', // Los Angeles
  MIA: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&q=80', // Miami beach

  // Autres Europe
  FRA: 'https://images.unsplash.com/photo-1467269204594-9661b134dd2b?w=600&q=80', // Francfort
  ATH: 'https://images.unsplash.com/photo-1555993539-1732b0258235?w=600&q=80', // Athènes
  VIE: 'https://images.unsplash.com/photo-1516550893923-42d28e5677af?w=600&q=80', // Vienne
  ZRH: 'https://images.unsplash.com/photo-1515488764276-beab7607c1e6?w=600&q=80', // Zurich
};

async function loadDestinations() {
  const grid = document.getElementById('destinations-grid');
  if (!grid) return;

  try {
    const data = await api('/api/flights/destinations/popular');
    // Normalise : l'API retourne { city, code, country, emoji }
    // renderDestinations attend { name, code, country }
    State.destinations = (data.destinations || []).map(d => ({
      ...d,
      name: d.name || d.city || d.code,
    }));
    renderDestinations(State.destinations);
  } catch {
    // Fallback statique
    State.destinations = [
      { code: 'NCE', name: 'Nice',       country: 'France',     min_price: 79  },
      { code: 'LHR', name: 'Londres',    country: 'Royaume-Uni',min_price: 59  },
      { code: 'BCN', name: 'Barcelone',  country: 'Espagne',    min_price: 89  },
      { code: 'JFK', name: 'New York',   country: 'États-Unis', min_price: 389 },
      { code: 'FCO', name: 'Rome',       country: 'Italie',     min_price: 99  },
      { code: 'AMS', name: 'Amsterdam',  country: 'Pays-Bas',   min_price: 79  },
      { code: 'RAK', name: 'Marrakech',  country: 'Maroc',      min_price: 129 },
      { code: 'DXB', name: 'Dubaï',      country: 'ÉAU',        min_price: 299 },
    ];
    renderDestinations(State.destinations);
  }
}

function renderDestinations(destinations) {
  const grid = document.getElementById('destinations-grid');
  if (!grid) return;

  const shown = destinations.slice(0, 8);
  grid.innerHTML = shown.map(d => {
    const cityName = d.name || d.city || d.code;
    const photo    = DEST_PHOTOS[d.code] || '';
    const emoji    = d.emoji || '';
    return `
    <article class="dest-card" role="article" aria-label="Destination ${esc(cityName)}">
      <div class="dest-photo" style="background-image:url('${photo}');background-size:cover;background-position:center;" role="img" aria-label="Photo de ${esc(cityName)}">
        <div class="dest-overlay">
          ${emoji ? `<div class="dest-emoji">${emoji}</div>` : ''}
          <div class="dest-name">${esc(cityName)}</div>
          <div class="dest-country">${esc(d.country || '')}</div>
          ${d.min_price ? `<div class="dest-price"><i class="fas fa-tag" aria-hidden="true"></i> Dès ${formatPrice(d.min_price)}</div>` : ''}
          <button class="btn btn-outline-white btn-sm dest-cta"
                  onclick="quickSearch('CDG','${esc(d.code)}')">
            <i class="fas fa-plane" aria-hidden="true"></i> Voir les vols
          </button>
        </div>
      </div>
    </article>
  `}).join('');
}

/* ---- Shuffle destinations ---- */
document.getElementById('btn-shuffle-dest')?.addEventListener('click', () => {
  const shuffled = [...State.destinations].sort(() => Math.random() - 0.5);
  renderDestinations(shuffled);
});

/* ============================================================
   SECTION DESTINATIONS — toutes destinations avec prix
   ============================================================ */

/** Cache des destinations complètes (pour filtrage côté client) */
let _allDestinations = [];

async function loadDestinationsAll() {
  const grid  = document.getElementById('dest-all-grid');
  const count = document.getElementById('dest-count-num');
  const empty = document.getElementById('dest-empty');
  if (!grid) return;

  // Skeleton
  grid.innerHTML = Array(6).fill(
    '<div class="dest-all-skeleton" aria-hidden="true"></div>'
  ).join('');
  if (empty) empty.style.display = 'none';

  try {
    const data = await api('/api/flights/destinations/all');
    _allDestinations = (data.destinations || []).map(d => ({
      ...d,
      name: d.name || d.city || d.code,
    }));
  } catch {
    // fallback : destinations populaires sans prix
    _allDestinations = State.destinations.length
      ? State.destinations
      : [
        { code: 'NCE', name: 'Nice',      city: 'Nice',      country: 'France',     emoji: '🌴', continent: 'Europe',    min_price_economy: 79  },
        { code: 'LHR', name: 'Londres',   city: 'Londres',   country: 'Royaume-Uni',emoji: '🇬🇧', continent: 'Europe',    min_price_economy: 59  },
        { code: 'BCN', name: 'Barcelone', city: 'Barcelone', country: 'Espagne',    emoji: '🇪🇸', continent: 'Europe',    min_price_economy: 89  },
        { code: 'JFK', name: 'New York',  city: 'New York',  country: 'États-Unis', emoji: '🗽', continent: 'Amériques', min_price_economy: 389 },
        { code: 'FCO', name: 'Rome',      city: 'Rome',      country: 'Italie',     emoji: '🇮🇹', continent: 'Europe',    min_price_economy: 99  },
        { code: 'DXB', name: 'Dubaï',     city: 'Dubaï',     country: 'Émirats',    emoji: '🇦🇪', continent: 'Moyen-Orient', min_price_economy: 299 },
      ];
  }

  // Init filtres (une seule fois)
  const filterText      = document.getElementById('dest-filter-text');
  const filterContinent = document.getElementById('dest-filter-continent');
  const filterSort      = document.getElementById('dest-filter-sort');

  const applyDestFilters = () => {
    const q    = filterText?.value.toLowerCase().trim() || '';
    const cont = filterContinent?.value || '';
    const sort = filterSort?.value || 'price_asc';

    let filtered = _allDestinations.filter(d => {
      const city = (d.name || d.city || '').toLowerCase();
      const country = (d.country || '').toLowerCase();
      const code = (d.code || '').toLowerCase();
      const matchText = !q || city.includes(q) || country.includes(q) || code.includes(q);
      const matchCont = !cont || d.continent === cont;
      return matchText && matchCont;
    });

    if (sort === 'price_asc')  filtered.sort((a, b) => (a.min_price_economy || 9999) - (b.min_price_economy || 9999));
    if (sort === 'price_desc') filtered.sort((a, b) => (b.min_price_economy || 0)    - (a.min_price_economy || 0));
    if (sort === 'alpha')      filtered.sort((a, b) => (a.name || a.city || '').localeCompare(b.name || b.city || '', 'fr'));

    renderDestinationsAll(filtered);
  };

  // Listeners (idempotents grâce au remplacement du nœud)
  if (filterText)      { filterText.oninput      = debounce(applyDestFilters, 200); }
  if (filterContinent) { filterContinent.onchange = applyDestFilters; }
  if (filterSort)      { filterSort.onchange      = applyDestFilters; }

  applyDestFilters();
}

function renderDestinationsAll(list) {
  const grid  = document.getElementById('dest-all-grid');
  const count = document.getElementById('dest-count-num');
  const empty = document.getElementById('dest-empty');
  if (!grid) return;

  if (count) count.textContent = list.length;

  if (!list.length) {
    grid.innerHTML = '';
    if (empty) empty.style.display = '';
    return;
  }
  if (empty) empty.style.display = 'none';

  grid.innerHTML = list.map(d => {
    const cityName = d.name || d.city || d.code;
    const photo    = DEST_PHOTOS[d.code] || '';
    const priceEco = d.min_price_economy;
    const priceBiz = d.min_price_business;
    const count    = d.flight_count || 0;

    return `
    <article class="dest-all-card reveal" role="article" aria-label="Destination ${esc(cityName)}">
      <!-- Photo -->
      <div class="dest-all-photo" style="${photo ? `background-image:url('${photo}')` : ''}">
        ${d.emoji ? `<span class="dest-all-emoji">${d.emoji}</span>` : ''}
        ${d.continent ? `<span class="dest-all-continent">${esc(d.continent)}</span>` : ''}
      </div>

      <!-- Infos -->
      <div class="dest-all-body">
        <div class="dest-all-header">
          <div>
            <h3 class="dest-all-city">${esc(cityName)}</h3>
            <p class="dest-all-country">
              <i class="fas fa-map-marker-alt" aria-hidden="true"></i>
              ${esc(d.country || '')}
            </p>
          </div>
          <span class="dest-all-code">${esc(d.code)}</span>
        </div>

        <!-- Prix -->
        <div class="dest-all-prices">
          ${priceEco != null ? `
          <div class="dest-all-price-item dest-all-price-eco">
            <span class="dest-price-label">Économique</span>
            <span class="dest-price-value">Dès <strong>${formatPrice(priceEco)}</strong></span>
          </div>` : ''}
          ${priceBiz != null ? `
          <div class="dest-all-price-item dest-all-price-biz">
            <span class="dest-price-label">Business</span>
            <span class="dest-price-value">Dès <strong>${formatPrice(priceBiz)}</strong></span>
          </div>` : ''}
        </div>

        <!-- Footer -->
        <div class="dest-all-footer">
          ${count > 0 ? `<span class="dest-all-flights-count"><i class="fas fa-plane" aria-hidden="true"></i> ${count} vol${count > 1 ? 's' : ''}</span>` : ''}
          <button class="btn btn-primary btn-sm dest-all-cta"
                  onclick="quickSearch('CDG','${esc(d.code)}')">
            <i class="fas fa-search" aria-hidden="true"></i> Voir les vols
          </button>
        </div>
      </div>
    </article>
  `}).join('');

  // Déclenche scroll-reveal sur les nouvelles cartes
  initScrollReveal();
}

/* ---- Scroll-reveal IntersectionObserver ---- */
function initScrollReveal() {
  const elements = document.querySelectorAll('.reveal');
  if (!elements.length) return;

  const obs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('revealed');
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });

  elements.forEach(el => obs.observe(el));
}

/* ---- Hero buttons ---- */
function initHero() {
  // Bouton "Créer un compte" dans le hero
  document.getElementById('hero-btn-register')?.addEventListener('click', () => {
    if (State.user) showSection('profile');
    else openModal('register');
  });
}

/* ============================================================
   10. AUTOCOMPLETE
   ============================================================ */
const acCache = {};

async function fetchAutocomplete(q) {
  if (acCache[q]) return acCache[q];
  try {
    const data = await api(`/api/flights/autocomplete?q=${encodeURIComponent(q)}`);
    // L'API retourne { suggestions: [{city, code}] }
    const raw = data.suggestions || data.results || [];
    // Normalise → { code, label }
    acCache[q] = raw.map(r => ({
      code:  r.code,
      label: r.city || r.label || r.code,
    }));
    return acCache[q];
  } catch { return []; }
}

function initAutocomplete(inputId, listId) {
  const input = document.getElementById(inputId);
  const list  = document.getElementById(listId);
  if (!input || !list) return;

  let activeIndex = -1;

  const doSearch = debounce(async (q) => {
    if (q.length < 2) { list.style.display = 'none'; return; }
    const results = await fetchAutocomplete(q);
    renderAcList(results, list, input, () => { activeIndex = -1; });
  }, 220);

  input.addEventListener('input', () => {
    activeIndex = -1;
    doSearch(input.value.trim());
  });

  input.addEventListener('keydown', (e) => {
    const items = list.querySelectorAll('[role="option"]');
    if (!items.length) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIndex = Math.min(activeIndex + 1, items.length - 1);
      updateAcActive(items, activeIndex);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIndex = Math.max(activeIndex - 1, 0);
      updateAcActive(items, activeIndex);
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      items[activeIndex]?.click();
    } else if (e.key === 'Escape') {
      list.style.display = 'none';
      activeIndex = -1;
    }
  });

  // Ferme si clic ailleurs
  document.addEventListener('click', (e) => {
    if (!input.contains(e.target) && !list.contains(e.target)) {
      list.style.display = 'none';
    }
  });
}

function renderAcList(results, list, input, onSelect) {
  if (!results.length) { list.style.display = 'none'; return; }

  list.innerHTML = results.map((r, i) => `
    <div role="option" class="ac-item" tabindex="-1" data-code="${esc(r.code)}" data-label="${esc(r.label)}" aria-selected="false">
      <i class="fas fa-map-marker-alt" aria-hidden="true" style="color:var(--color-primary);margin-right:.5rem;"></i>
      <span class="ac-label">${esc(r.label)}</span>
      <span class="ac-code">${esc(r.code)}</span>
    </div>
  `).join('');

  list.querySelectorAll('[role="option"]').forEach(item => {
    item.addEventListener('click', () => {
      input.value = item.dataset.label;
      input.dataset.code = item.dataset.code;
      list.style.display = 'none';
      onSelect && onSelect();
    });
  });

  list.style.display = '';
}

function updateAcActive(items, index) {
  items.forEach((item, i) => {
    item.classList.toggle('active', i === index);
    item.setAttribute('aria-selected', i === index ? 'true' : 'false');
  });
}

/* ============================================================
   11. FORMULAIRE DE RECHERCHE — Architecture dual-form
   ============================================================

   Deux formulaires identiques :
   - Hero form    : IDs sans suffixe  (origin, destination, departure-date, …)
   - Standalone   : IDs avec suffixe  (origin-sa, destination-sa, departure-date-sa, …)

   Les deux formulaires sont synchronisés via syncSearchForms().
   handleSearch(e, source) lit les IDs corrects selon source ('hero' | 'sa').
   ============================================================ */

/**
 * Synchronise les champs d'un formulaire vers l'autre.
 * @param {string} from - Suffixe source ('' pour hero, '-sa' pour standalone)
 * @param {string} to   - Suffixe cible
 */
function syncSearchForms(from, to) {
  const fields = ['origin', 'destination', 'departure-date', 'return-date', 'passengers', 'cabin-class'];
  fields.forEach(field => {
    const srcId  = from ? `${field}${from}` : field;
    const dstId  = to   ? `${field}${to}`   : field;
    const src = document.getElementById(srcId);
    const dst = document.getElementById(dstId);
    if (!src || !dst) return;
    dst.value = src.value;
    if (src.dataset.code) dst.dataset.code = src.dataset.code;
  });

  // Synchroniser aussi la checkbox flexible
  const flexSrcId = from ? `flexible-search${from}` : 'flexible-search';
  const flexDstId = to   ? `flexible-search${to}`   : 'flexible-search';
  const flexSrc = document.getElementById(flexSrcId);
  const flexDst = document.getElementById(flexDstId);
  if (flexSrc && flexDst) flexDst.checked = flexSrc.checked;

  // Synchroniser les onglets (oneway / roundtrip)
  const owSrcId = from ? `tab-oneway${from}` : 'tab-oneway';
  const owDstId = to   ? `tab-oneway${to}`   : 'tab-oneway';
  const rtSrcId = from ? `tab-roundtrip${from}` : 'tab-roundtrip';
  const rtDstId = to   ? `tab-roundtrip${to}`   : 'tab-roundtrip';
  const rtSrc = document.getElementById(rtSrcId);
  const rtDst = document.getElementById(rtDstId);
  const owDst = document.getElementById(owDstId);

  if (rtSrc && rtDst && owDst) {
    const isRoundtrip = rtSrc.classList.contains('active');
    rtDst.classList.toggle('active', isRoundtrip);
    rtDst.setAttribute('aria-selected', isRoundtrip ? 'true' : 'false');
    owDst.classList.toggle('active', !isRoundtrip);
    owDst.setAttribute('aria-selected', !isRoundtrip ? 'true' : 'false');

    // Afficher/cacher le champ retour destination
    const rtGroupDstId = to ? `return-date-group${to}` : 'return-date-group';
    const rtGroupDst = document.getElementById(rtGroupDstId);
    if (rtGroupDst) rtGroupDst.style.display = isRoundtrip ? '' : 'none';
  }
}

/**
 * Initialise les onglets aller simple / aller-retour pour UN formulaire.
 * @param {string} onewayId    - ID du bouton onglet aller simple
 * @param {string} roundtripId - ID du bouton onglet aller-retour
 * @param {string} returnGroupId - ID du groupe de champs date retour
 */
function initTabGroup(onewayId, roundtripId, returnGroupId) {
  const onewayBtn   = document.getElementById(onewayId);
  const roundtripBtn = document.getElementById(roundtripId);
  const returnGroup  = document.getElementById(returnGroupId);

  if (!onewayBtn || !roundtripBtn) return;

  onewayBtn.addEventListener('click', () => {
    onewayBtn.classList.add('active');
    onewayBtn.setAttribute('aria-selected', 'true');
    roundtripBtn.classList.remove('active');
    roundtripBtn.setAttribute('aria-selected', 'false');
    if (returnGroup) returnGroup.style.display = 'none';
  });

  roundtripBtn.addEventListener('click', () => {
    roundtripBtn.classList.add('active');
    roundtripBtn.setAttribute('aria-selected', 'true');
    onewayBtn.classList.remove('active');
    onewayBtn.setAttribute('aria-selected', 'false');
    if (returnGroup) returnGroup.style.display = '';
  });
}

/**
 * Inverse les valeurs de départ / arrivée pour un formulaire donné.
 * @param {string} originId      - ID du champ départ
 * @param {string} destinationId - ID du champ arrivée
 */
function swapFields(originId, destinationId) {
  const origin = document.getElementById(originId);
  const dest   = document.getElementById(destinationId);
  if (!origin || !dest) return;
  [origin.value, dest.value]             = [dest.value, origin.value];
  [origin.dataset.code, dest.dataset.code] = [dest.dataset.code || '', origin.dataset.code || ''];
}

/**
 * Initialise les deux formulaires de recherche.
 */
function initSearchForm() {
  const today = new Date().toISOString().slice(0, 10);

  // Dates par défaut — hero
  const dateHero = document.getElementById('departure-date');
  if (dateHero && !dateHero.value) dateHero.value = today;

  // Dates par défaut — standalone
  const dateSa = document.getElementById('departure-date-sa');
  if (dateSa && !dateSa.value) dateSa.value = today;

  // Onglets — hero
  initTabGroup('tab-oneway', 'tab-roundtrip', 'return-date-group');

  // Onglets — standalone
  initTabGroup('tab-oneway-sa', 'tab-roundtrip-sa', 'return-date-group-sa');

  // Swap — hero
  document.getElementById('btn-swap')?.addEventListener('click', () => swapFields('origin', 'destination'));

  // Swap — standalone
  document.getElementById('btn-swap-sa')?.addEventListener('click', () => swapFields('origin-sa', 'destination-sa'));

  // Autocomplete — hero
  initAutocomplete('origin',      'ac-origin');
  initAutocomplete('destination', 'ac-destination');

  // Autocomplete — standalone
  initAutocomplete('origin-sa',      'ac-origin-sa');
  initAutocomplete('destination-sa', 'ac-destination-sa');

  // Soumission hero form → sync vers standalone puis search
  document.getElementById('search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    syncSearchForms('', '-sa');
    handleSearch(e, 'hero');
  });

  // Soumission standalone → sync vers hero puis search
  document.getElementById('search-form-standalone')?.addEventListener('submit', (e) => {
    e.preventDefault();
    syncSearchForms('-sa', '');
    handleSearch(e, 'sa');
  });
}

/**
 * Gère la soumission du formulaire de recherche.
 * @param {Event}  e      - Événement de soumission (peut être null)
 * @param {string} source - 'hero' (IDs sans suffixe) ou 'sa' (IDs avec -sa)
 */
async function handleSearch(e, source = 'hero') {
  e?.preventDefault();

  const suffix = source === 'sa' ? '-sa' : '';

  const origin    = document.getElementById(`origin${suffix}`);
  const dest      = document.getElementById(`destination${suffix}`);
  const dateEl    = document.getElementById(`departure-date${suffix}`);
  const passengers = document.getElementById(`passengers${suffix}`)?.value || '1';
  const cabinClass = document.getElementById(`cabin-class${suffix}`)?.value || 'economy';
  const flexible   = document.getElementById(`flexible-search${suffix}`)?.checked || false;

  // Validation
  if (!origin?.value.trim()) {
    showToast('Champ requis', 'Veuillez saisir une ville de départ.', 'warning');
    origin?.focus(); return;
  }
  if (!dest?.value.trim()) {
    showToast('Champ requis', 'Veuillez saisir une ville d\'arrivée.', 'warning');
    dest?.focus(); return;
  }
  if (!dateEl?.value) {
    showToast('Champ requis', 'Veuillez choisir une date de départ.', 'warning');
    dateEl?.focus(); return;
  }

  const params = {
    origin:         origin.dataset.code || origin.value.trim(),
    destination:    dest.dataset.code   || dest.value.trim(),
    departure_date: dateEl.value,
    passengers,
    cabin_class:    cabinClass,
    flexible:       flexible ? '1' : '0',
  };
  State.searchParams = params;

  // UI chargement — les deux boutons search + barre de progression
  LoadingBar.start();
  const btns = [
    document.getElementById('btn-search'),
    document.getElementById('btn-search-sa'),
  ];
  btns.forEach(btn => {
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Recherche…'; }
  });

  try {
    const qs   = new URLSearchParams(params).toString();
    const data = await api(`/api/flights/search?${qs}`);

    State.flights    = data.flights || [];
    State.allFlights = [...State.flights];
    State.meta       = data.meta   || {};
    State.byDate     = data.by_date || {};

    showSection('results');
    renderResultsTopbar();
    renderFlexibleCalendar();
    initSliders();
    populateAirlineFilter();
    renderFlights(State.flights);
    LoadingBar.done();
  } catch (err) {
    LoadingBar.fail();
    showToast('Erreur de recherche', err.message || 'Impossible de récupérer les vols.', 'error');
  } finally {
    btns.forEach(btn => {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-search" aria-hidden="true"></i> Rechercher un vol'; }
    });
  }
}

/* ============================================================
   12. RÉSULTATS — topbar, calendrier flexible, sliders, filtres
   ============================================================ */

/* ---- Topbar résumé ---- */
function renderResultsTopbar() {
  const topbar  = document.getElementById('results-topbar');
  const summary = document.getElementById('search-summary');
  const count   = document.getElementById('results-count');
  if (!topbar || !summary) return;

  const p = State.searchParams;
  // Récupère les valeurs depuis n'importe lequel des deux formulaires
  const originVal = document.getElementById('origin')?.value || document.getElementById('origin-sa')?.value || p.origin;
  const destVal   = document.getElementById('destination')?.value || document.getElementById('destination-sa')?.value || p.destination;

  summary.innerHTML = `
    <i class="fas fa-plane-departure" aria-hidden="true"></i>
    <strong>${esc(originVal)}</strong>
    <i class="fas fa-long-arrow-alt-right" aria-hidden="true" style="margin:0 .5rem;"></i>
    <strong>${esc(destVal)}</strong>
    &nbsp;·&nbsp; ${esc(p.departure_date)}
    &nbsp;·&nbsp; ${esc(p.passengers)} passager${p.passengers > 1 ? 's' : ''}
    &nbsp;·&nbsp; ${p.cabin_class === 'business' ? 'Business' : 'Économique'}
  `;
  if (count) count.textContent = `${State.flights.length} vol${State.flights.length !== 1 ? 's' : ''}`;
  topbar.style.display = '';
}

/* ---- Calendrier flexible ---- */
function renderFlexibleCalendar() {
  const wrapper = document.getElementById('flexible-calendar');
  const days    = document.getElementById('calendar-days');
  if (!wrapper || !days) return;

  const byDate = State.byDate;
  if (!byDate || !Object.keys(byDate).length) {
    wrapper.style.display = 'none';
    return;
  }

  wrapper.style.display = '';
  const sorted = Object.keys(byDate).sort();
  days.innerHTML = sorted.map(date => {
    const d = byDate[date];
    const isSelected = date === State.searchParams.departure_date;
    return `
      <button class="calendar-day${isSelected ? ' selected' : ''}"
              onclick="calSelectDate('${date}')"
              aria-label="${formatDate(date + 'T12:00:00')} — dès ${formatPrice(d.min_price)}"
              aria-pressed="${isSelected}">
        <div class="cal-date">${new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</div>
        <div class="cal-price">${formatPrice(d.min_price)}</div>
        <div class="cal-count">${d.count} vol${d.count > 1 ? 's' : ''}</div>
      </button>
    `;
  }).join('');
}

function calSelectDate(date) {
  State.searchParams.departure_date = date;
  // Met à jour les deux formulaires
  ['departure-date', 'departure-date-sa'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = date;
  });
  // Re-filtrage côté client des vols correspondant à la date sélectionnée
  const filtered = State.allFlights.filter(f => f.departure_at?.startsWith(date));
  renderFlights(filtered.length ? filtered : State.allFlights);
  // Met à jour le calendrier (highlight)
  renderFlexibleCalendar();
}

/* ---- Sliders prix + durée ---- */
function initSliders() {
  const meta = State.meta;
  if (!meta) return;

  // Prix
  const priceSlider = document.getElementById('filter-price-max');
  const priceLabel  = document.getElementById('range-price-max-label');
  if (priceSlider && meta.price_max) {
    priceSlider.min   = Math.floor(meta.price_min || 0);
    priceSlider.max   = Math.ceil(meta.price_max  || 2000);
    priceSlider.value = priceSlider.max;
    priceSlider.setAttribute('aria-valuemax', priceSlider.max);
    priceSlider.setAttribute('aria-valuenow', priceSlider.max);
    if (priceLabel) priceLabel.textContent = formatPrice(priceSlider.max);
    priceSlider.addEventListener('input', () => {
      if (priceLabel) priceLabel.textContent = formatPrice(priceSlider.value);
      priceSlider.setAttribute('aria-valuenow', priceSlider.value);
      applyFilters();
    });
  }

  // Durée
  const durSlider = document.getElementById('filter-duration-max');
  const durLabel  = document.getElementById('range-duration-max-label');
  if (durSlider && meta.duration_max) {
    durSlider.min   = Math.floor(meta.duration_min || 30);
    durSlider.max   = Math.ceil(meta.duration_max  || 900);
    durSlider.value = durSlider.max;
    durSlider.setAttribute('aria-valuemax', durSlider.max);
    durSlider.setAttribute('aria-valuenow', durSlider.max);
    if (durLabel) durLabel.textContent = formatDuration(durSlider.max);
    durSlider.addEventListener('input', () => {
      if (durLabel) durLabel.textContent = formatDuration(durSlider.value);
      durSlider.setAttribute('aria-valuenow', durSlider.value);
      applyFilters();
    });
  }
}

/* ---- Liste compagnies dans le filtre ---- */
function populateAirlineFilter() {
  const select = document.getElementById('filter-airline');
  if (!select) return;

  const airlines = State.meta?.airlines || [...new Set(State.allFlights.map(f => f.airline).filter(Boolean))];
  select.innerHTML = '<option value="">Toutes les compagnies</option>' +
    airlines.map(a => `<option value="${esc(a)}">${esc(a)}</option>`).join('');
  select.addEventListener('change', applyFilters);
}

/* ---- Filtre + tri côté client ---- */
function applyFilters() {
  const priceMax   = parseFloat(document.getElementById('filter-price-max')?.value || 999999);
  const durMax     = parseFloat(document.getElementById('filter-duration-max')?.value || 999999);
  const airline    = document.getElementById('filter-airline')?.value || '';
  const sortVal    = document.getElementById('sort-select')?.value || 'price_asc';

  // Créneaux horaires
  const activeSlots = [...document.querySelectorAll('.time-slot-cb:checked')].map(cb => cb.value);

  // Prix unitaire (par passager)
  const passengers = parseInt(State.searchParams.passengers || '1', 10);
  const cabinClass = State.searchParams.cabin_class || 'economy';

  let results = State.allFlights.filter(f => {
    const price = cabinClass === 'business' ? f.price_business : f.price_economy;
    if (price > priceMax) return false;
    if (f.duration_min > durMax) return false;
    if (airline && f.airline !== airline) return false;

    // Créneau horaire
    if (activeSlots.length < 4) {
      const hour = new Date(f.departure_at).getHours();
      const slot = hour >= 6 && hour < 12 ? 'morning'
                 : hour >= 12 && hour < 18 ? 'afternoon'
                 : hour >= 18 ? 'evening' : 'night';
      if (!activeSlots.includes(slot)) return false;
    }
    return true;
  });

  // Tri
  results = sortFlights(results, sortVal, cabinClass);

  // Badge filtres actifs
  updateActiveFiltersBadge();

  renderFlights(results);
}

function sortFlights(flights, sort, cabinClass = 'economy') {
  const f = [...flights];
  switch (sort) {
    case 'price_asc':      return f.sort((a, b) => (a[`price_${cabinClass}`] || 0) - (b[`price_${cabinClass}`] || 0));
    case 'price_desc':     return f.sort((a, b) => (b[`price_${cabinClass}`] || 0) - (a[`price_${cabinClass}`] || 0));
    case 'duration_asc':   return f.sort((a, b) => (a.duration_min || 0) - (b.duration_min || 0));
    case 'departure_asc':  return f.sort((a, b) => new Date(a.departure_at) - new Date(b.departure_at));
    case 'departure_desc': return f.sort((a, b) => new Date(b.departure_at) - new Date(a.departure_at));
    default:               return f;
  }
}

function updateActiveFiltersBadge() {
  const badge = document.getElementById('active-filters-count');
  const resetBtn = document.getElementById('btn-reset-filters');

  const priceSlider = document.getElementById('filter-price-max');
  const durSlider   = document.getElementById('filter-duration-max');
  const airline     = document.getElementById('filter-airline');
  const slots       = document.querySelectorAll('.time-slot-cb:checked');

  let count = 0;
  if (priceSlider && parseFloat(priceSlider.value) < parseFloat(priceSlider.max)) count++;
  if (durSlider   && parseFloat(durSlider.value)   < parseFloat(durSlider.max))   count++;
  if (airline?.value) count++;
  if (slots.length < 4) count++;

  if (badge) { badge.textContent = count > 0 ? String(count) : ''; badge.style.display = count > 0 ? '' : 'none'; }
  if (resetBtn) resetBtn.style.display = count > 0 ? '' : 'none';
}

function resetFilters() {
  const priceSlider = document.getElementById('filter-price-max');
  const durSlider   = document.getElementById('filter-duration-max');
  const priceLabel  = document.getElementById('range-price-max-label');
  const durLabel    = document.getElementById('range-duration-max-label');
  const airline     = document.getElementById('filter-airline');

  if (priceSlider) { priceSlider.value = priceSlider.max; if (priceLabel) priceLabel.textContent = formatPrice(priceSlider.max); }
  if (durSlider)   { durSlider.value   = durSlider.max;   if (durLabel)   durLabel.textContent   = formatDuration(durSlider.max); }
  if (airline)     { airline.value = ''; }
  document.querySelectorAll('.time-slot-cb').forEach(cb => { cb.checked = true; });
  updateActiveFiltersBadge();
  renderFlights(State.allFlights);
}

/* ============================================================
   13. RENDU DES VOLS (flight cards)
   ============================================================ */
function renderFlights(flights) {
  const list = document.getElementById('flights-list');
  if (!list) return;

  const count = document.getElementById('results-count');
  if (count) count.textContent = `${flights.length} vol${flights.length !== 1 ? 's' : ''}`;

  if (!flights.length) {
    list.innerHTML = `
      <div class="empty-state" role="status">
        <i class="fas fa-search" aria-hidden="true" style="font-size:3rem;color:var(--color-text-muted);margin-bottom:1rem;"></i>
        <p style="font-size:1.1rem;font-weight:600;margin-bottom:.5rem;">Aucun vol trouvé</p>
        <p style="color:var(--color-text-muted);">Essayez de modifier vos filtres ou d'activer les dates flexibles.</p>
        <button class="btn btn-outline" style="margin-top:1rem;" id="btn-try-flexible">
          <i class="fas fa-calendar-week" aria-hidden="true"></i> Essayer ±3 jours
        </button>
      </div>
    `;
    document.getElementById('btn-try-flexible')?.addEventListener('click', () => {
      // Activer dates flexibles sur les deux formulaires
      ['flexible-search', 'flexible-search-sa'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.checked = true;
      });
      // Relancer depuis le formulaire standalone
      document.getElementById('search-form-standalone')?.dispatchEvent(new Event('submit'));
    });
    return;
  }

  const cabinClass = State.searchParams.cabin_class || 'economy';
  const passengers = parseInt(State.searchParams.passengers || '1', 10);

  // Stats globales pour les barres de prix et comparaisons
  const prices = flights.map(f => cabinClass === 'business' ? f.price_business : f.price_economy).filter(Boolean);
  const minPrice = prices.length ? Math.min(...prices) : null;
  const maxPrice = prices.length ? Math.max(...prices) : null;
  const priceRange = maxPrice - minPrice || 1;

  // Estimation CO2 : ~0.255 kg CO2 par km passager (court-courrier moyen)
  // Distance approx via durée de vol : vitesse croisière ≈ 800 km/h
  function estimateCO2(durationMin) {
    const km = (durationMin / 60) * 800;
    const kg = Math.round(km * 0.255);
    return kg;
  }

  list.innerHTML = flights.map((f, idx) => {
    const price    = cabinClass === 'business' ? f.price_business : f.price_economy;
    const total    = price * passengers;
    const seatsRem = cabinClass === 'business' ? f.seats_business_remaining : f.seats_economy_remaining;
    const lowSeats = seatsRem !== undefined && seatsRem <= 5;
    const seatsOk  = seatsRem === undefined || seatsRem >= passengers;
    const isBest   = minPrice !== null && price === minPrice && seatsOk;

    // Barre de prix relative (0% = min, 100% = max)
    const priceBarPct = Math.round(((price - minPrice) / priceRange) * 100);
    const priceBarColor = isBest ? '#16a34a' : priceBarPct < 40 ? '#0ea5e9' : priceBarPct < 70 ? '#f59e0b' : '#ef4444';

    // Initiales compagnie aérienne pour le logo
    const airlineInitials = (f.airline || '').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 3);
    const airlineColors = ['#1d4ed8','#0ea5e9','#7c3aed','#dc2626','#16a34a','#d97706','#db2777','#0891b2','#65a30d','#9333ea'];
    const colorIdx = (f.airline || '').split('').reduce((acc, c) => acc + c.charCodeAt(0), 0) % airlineColors.length;
    const airlineColor = airlineColors[colorIdx];

    // CO2
    const co2kg = estimateCO2(f.duration_min);
    const co2Label = co2kg < 80 ? 'Faible' : co2kg < 150 ? 'Moyen' : 'Élevé';
    const co2Color = co2kg < 80 ? '#16a34a' : co2kg < 150 ? '#d97706' : '#dc2626';

    // Heure départ categorie (matin/après-midi/soir)
    const depHour = new Date(f.departure_at).getHours();
    const timeLabel = depHour < 12 ? '🌅 Matin' : depHour < 18 ? '☀️ Après-midi' : '🌙 Soir';

    return `
    <article class="flight-card${isBest ? ' flight-card--best' : ''}${!seatsOk ? ' flight-card--unavailable' : ''}"
             role="listitem"
             style="animation-delay:${idx * 55}ms;"
             aria-label="Vol ${esc(f.flight_number)} de ${esc(f.origin)} vers ${esc(f.destination)}">

      <!-- Bandeau compagnie -->
      <div class="flight-airline">
        <div class="airline-logo" style="background:${airlineColor};" title="${esc(f.airline)}">
          ${esc(airlineInitials)}
        </div>
        <div style="min-width:0;flex:1;">
          <div class="airline-badge">${esc(f.airline)}</div>
          <div class="flight-number">${esc(f.flight_number)}</div>
          ${isBest ? '<div class="flight-best-badge"><i class="fas fa-star" aria-hidden="true"></i> Meilleur prix</div>' : ''}
        </div>
      </div>

      <!-- Zone route principale -->
      <div class="flight-main-area">
        <div class="flight-route">
          <div class="flight-endpoint">
            <div class="flight-time">${formatTime(f.departure_at)}</div>
            <div class="flight-city">${esc(f.origin)}</div>
            <div class="flight-code">${esc(f.origin_code)}</div>
          </div>

          <div class="flight-middle">
            <div class="flight-duration">${formatDuration(f.duration_min)}</div>
            <div class="flight-line" aria-hidden="true">
              <div class="flight-line-track"></div>
              <i class="fas fa-plane flight-line-icon"></i>
            </div>
            <div class="flight-direct"><i class="fas fa-check-circle" style="font-size:.65rem;"></i> Direct</div>
          </div>

          <div class="flight-endpoint">
            <div class="flight-time">${formatTime(f.arrival_at)}</div>
            <div class="flight-city">${esc(f.destination)}</div>
            <div class="flight-code">${esc(f.destination_code)}</div>
          </div>
        </div>

        <!-- Meta infos : avion, créneau, CO2 -->
        <div class="flight-meta-row">
          ${f.aircraft ? `<span class="flight-meta-chip"><i class="fas fa-plane-departure"></i> ${esc(f.aircraft)}</span>` : ''}
          <span class="flight-meta-chip">${timeLabel}</span>
          <span class="flight-meta-chip" style="color:${co2Color};">
            <i class="fas fa-leaf"></i> ~${co2kg} kg CO₂ · ${co2Label}
          </span>
        </div>

        <!-- Barre de prix relative (style Skyscanner) -->
        <div class="flight-price-bar-wrap" title="Prix relatif parmi les résultats">
          <div class="flight-price-bar" style="width:${Math.max(8, priceBarPct)}%;background:${priceBarColor};"></div>
        </div>
      </div>

      <!-- Footer prix + CTA -->
      <div class="flight-footer">
        <div class="flight-price">${formatPrice(price)}</div>
        <div class="flight-price-per">/ pers · ${cabinClass === 'business' ? 'Business' : 'Éco'}</div>
        ${passengers > 1 ? `<div class="flight-price-total">Total : <strong>${formatPrice(total)}</strong></div>` : ''}
        ${lowSeats ? `<div class="seats-warning" role="alert"><i class="fas fa-fire-alt" aria-hidden="true"></i> ${seatsRem} place${seatsRem > 1 ? 's' : ''} restante${seatsRem > 1 ? 's' : ''}</div>` : ''}
        <button class="btn ${isBest ? 'btn-success' : 'btn-primary'}"
                style="margin-top:.6rem;width:100%;"
                ${!seatsOk ? 'disabled aria-disabled="true"' : ''}
                onclick='openBooking(${f.id})'
                aria-label="Réserver le vol ${esc(f.flight_number)} pour ${formatPrice(price)} par personne">
          ${seatsOk
            ? `<i class="fas fa-ticket-alt" aria-hidden="true"></i> ${isBest ? 'Réserver — Offre ⭐' : 'Réserver'}`
            : '<i class="fas fa-ban" aria-hidden="true"></i> Complet'}
        </button>
      </div>
    </article>
  `;
  }).join('');
}

/* ============================================================
   14. RÉSULTATS — contrôles (toggle filtres, reset, tri, retour)
   ============================================================ */
function initResultsControls() {
  // Toggle panneau filtres
  document.getElementById('btn-toggle-filters')?.addEventListener('click', () => {
    const panel = document.getElementById('filters-panel');
    const btn   = document.getElementById('btn-toggle-filters');
    if (!panel) return;
    const isOpen = panel.classList.toggle('open');
    btn?.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  });

  // Reset filtres (topbar)
  document.getElementById('btn-reset-filters')?.addEventListener('click', resetFilters);

  // Reset filtres (panneau interne)
  document.getElementById('btn-reset-filters-inner')?.addEventListener('click', resetFilters);

  // Tri
  document.getElementById('sort-select')?.addEventListener('change', applyFilters);

  // Créneaux horaires
  document.querySelectorAll('.time-slot-cb').forEach(cb => {
    cb.addEventListener('change', applyFilters);
  });

  // Retour recherche
  document.getElementById('btn-back-search')?.addEventListener('click', () => showSection('search'));

  // Essayer flexible (bouton dans résultats)
  document.getElementById('btn-try-flexible')?.addEventListener('click', () => {
    ['flexible-search', 'flexible-search-sa'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.checked = true;
    });
    handleSearch(null, 'sa');
  });
}

/* ============================================================
   15. RÉSERVATION
   ============================================================ */
function openBooking(idx) {
  // Guard connexion — ouvre la modale login si non connecté
  if (!State.user) {
    openModal('login');
    return;
  }

  // Récupère le vol depuis State.allFlights par son id (stable même après filtrage/tri)
  const flightId = Number(idx);
  const flight = State.allFlights.find(f => f.id === flightId);
  if (!flight) return;

  State.selectedFlight = flight;

  // Préremplir email depuis user connecté
  const emailInput = document.getElementById('booking-email');
  if (emailInput && State.user?.email) emailInput.value = State.user.email;

  // Préremplir classe depuis recherche
  const cabinSel = document.getElementById('booking-cabin');
  if (cabinSel && State.searchParams.cabin_class) {
    cabinSel.value = State.searchParams.cabin_class;
  }

  // Préremplir nb sièges depuis passagers
  const seatsSel = document.getElementById('booking-seats');
  if (seatsSel && State.searchParams.passengers) {
    seatsSel.value = State.searchParams.passengers;
  }

  // Résumé vol
  renderBookingSummary();

  showSection('booking');
}

function renderBookingSummary() {
  const f = State.selectedFlight;
  const summary = document.getElementById('booking-flight-summary');
  if (!f || !summary) return;

  const cabinSel = document.getElementById('booking-cabin');
  const seatsSel = document.getElementById('booking-seats');
  const cabinClass = cabinSel?.value || 'economy';
  const seats      = parseInt(seatsSel?.value || '1', 10);
  const price      = cabinClass === 'business' ? f.price_business : f.price_economy;
  const total      = price * seats;

  summary.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:.75rem;">
      <div style="display:flex;justify-content:space-between;align-items:center;font-weight:700;font-size:1.1rem;">
        <span>${esc(f.origin_code)}</span>
        <i class="fas fa-long-arrow-alt-right" aria-hidden="true" style="color:var(--color-primary);"></i>
        <span>${esc(f.destination_code)}</span>
      </div>
      <div style="color:var(--color-text-muted);font-size:.9rem;">${esc(f.airline)} · ${esc(f.flight_number)}</div>
      <div style="font-size:.9rem;">
        <div><i class="fas fa-plane-departure" aria-hidden="true" style="width:1.2rem;color:var(--color-primary);"></i> ${formatDate(f.departure_at)} à ${formatTime(f.departure_at)}</div>
        <div><i class="fas fa-plane-arrival" aria-hidden="true" style="width:1.2rem;color:var(--color-primary);"></i> ${formatDate(f.arrival_at)} à ${formatTime(f.arrival_at)}</div>
        <div><i class="fas fa-clock" aria-hidden="true" style="width:1.2rem;color:var(--color-primary);"></i> Durée : ${formatDuration(f.duration_min)}</div>
      </div>
      <hr style="border:none;border-top:1px solid var(--color-border);">
      <div style="display:flex;justify-content:space-between;">
        <span>Classe</span>
        <strong>${cabinClass === 'business' ? 'Business' : 'Économique'}</strong>
      </div>
      <div style="display:flex;justify-content:space-between;">
        <span>Sièges</span>
        <strong>${seats}</strong>
      </div>
      <div style="display:flex;justify-content:space-between;">
        <span>Prix / passager</span>
        <strong>${formatPrice(price)}</strong>
      </div>
      <hr style="border:none;border-top:2px solid var(--color-primary);">
      <div style="display:flex;justify-content:space-between;font-size:1.2rem;font-weight:700;">
        <span>Total</span>
        <span style="color:var(--color-primary);">${formatPrice(total)}</span>
      </div>
    </div>
  `;
}

function initBookingForm() {
  // Mise à jour prix sur changement classe/sièges
  document.getElementById('booking-cabin')?.addEventListener('change', renderBookingSummary);
  document.getElementById('booking-seats')?.addEventListener('change', renderBookingSummary);

  // Retour résultats
  document.getElementById('btn-back-results')?.addEventListener('click', () => showSection('results'));

  // Liens CGU / confidentialité
  document.getElementById('booking-link-cgu')?.addEventListener('click', (e) => { e.preventDefault(); showSection('legal'); });
  document.getElementById('booking-link-privacy')?.addEventListener('click', (e) => { e.preventDefault(); showSection('legal'); });

  // Soumission
  document.getElementById('booking-form')?.addEventListener('submit', handleBookingSubmit);
}

async function handleBookingSubmit(e) {
  e.preventDefault();

  if (!State.user) { openModal('login'); return; }

  const firstName  = document.getElementById('booking-first-name')?.value.trim();
  const lastName   = document.getElementById('booking-last-name')?.value.trim();
  const email      = document.getElementById('booking-email')?.value.trim();
  const passport   = document.getElementById('booking-passport')?.value.trim();
  const nationality= document.getElementById('booking-nationality')?.value.trim();
  const cabinClass = document.getElementById('booking-cabin')?.value || 'economy';
  const seats      = parseInt(document.getElementById('booking-seats')?.value || '1', 10);
  const consent    = document.getElementById('booking-consent')?.checked;
  const btn        = document.getElementById('btn-confirm-booking');

  // Validation
  const consentErr = document.getElementById('booking-consent-error');
  if (consentErr) consentErr.textContent = '';

  if (!firstName || !lastName) { showToast('Champ requis', 'Veuillez saisir votre prénom et nom.', 'warning'); return; }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showToast('Email invalide', 'Veuillez saisir un e-mail valide.', 'warning'); return; }
  if (!consent) { if (consentErr) consentErr.textContent = 'Vous devez accepter les conditions.'; return; }

  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Confirmation…';

  try {
    const data = await api('/api/bookings', {
      method: 'POST',
      body: JSON.stringify({
        flight_id:            State.selectedFlight.id,
        cabin_class:          cabinClass,
        seats_count:          seats,
        passenger_first_name: firstName,
        passenger_last_name:  lastName,
        passenger_email:      email,
        passenger_passport:   passport   || null,
        passenger_nationality:nationality || null,
      }),
    });

    showToast('Réservation confirmée !', `Référence : ${data.reference}`, 'success', 8000);
    document.getElementById('booking-form').reset();
    State.selectedFlight = null;
    showSection('bookings');
  } catch (err) {
    showToast('Erreur de réservation', err.message || 'Impossible de confirmer la réservation.', 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fas fa-check-circle" aria-hidden="true"></i> Confirmer la réservation';
  }
}

/* ============================================================
   16. MES RÉSERVATIONS
   ============================================================ */
async function loadBookings() {
  const container = document.getElementById('bookings-list');
  if (!container) return;

  if (!State.user) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-lock" aria-hidden="true" style="font-size:3rem;color:var(--color-text-muted);margin-bottom:1rem;"></i>
        <p style="font-weight:600;">Connexion requise</p>
        <p style="color:var(--color-text-muted);">Veuillez vous connecter pour voir vos réservations.</p>
        <button class="btn btn-primary" style="margin-top:1rem;" onclick="openModal('login')">Se connecter</button>
      </div>`;
    return;
  }

  container.innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';

  try {
    const data = await api('/api/bookings');
    const bookings = data.bookings || [];

    if (!bookings.length) {
      container.innerHTML = `
        <div class="empty-state">
          <i class="fas fa-ticket-alt" aria-hidden="true" style="font-size:3rem;color:var(--color-text-muted);margin-bottom:1rem;"></i>
          <p style="font-weight:600;">Aucune réservation</p>
          <p style="color:var(--color-text-muted);">Vous n'avez pas encore de réservation.</p>
          <button class="btn btn-primary" style="margin-top:1rem;" onclick="showSection('search')">
            <i class="fas fa-search" aria-hidden="true"></i> Rechercher un vol
          </button>
        </div>`;
      return;
    }

    container.innerHTML = bookings.map(b => renderBookingCard(b)).join('');
  } catch (err) {
    container.innerHTML = `<div class="empty-state" role="alert" style="color:var(--color-danger);">
      <i class="fas fa-exclamation-circle" aria-hidden="true"></i> ${esc(err.message)}
    </div>`;
  }
}

function renderBookingCard(b) {
  const statusLabels = { confirmed: 'Confirmé', cancelled: 'Annulé', pending: 'En attente' };
  const statusClass  = { confirmed: 'status-confirmed', cancelled: 'status-cancelled', pending: 'status-pending' };

  return `
    <article class="booking-card" aria-label="Réservation ${esc(b.reference)}">
      <div class="booking-card-header">
        <div>
          <div class="booking-ref">${esc(b.reference)}</div>
          <div class="booking-route">
            ${esc(b.origin_name || b.origin_code || '—')}
            <i class="fas fa-long-arrow-alt-right" aria-hidden="true" style="margin:0 .5rem;color:var(--color-primary);"></i>
            ${esc(b.destination_name || b.destination_code || '—')}
          </div>
        </div>
        <span class="booking-status ${statusClass[b.status] || ''}">${statusLabels[b.status] || esc(b.status)}</span>
      </div>
      <div class="booking-card-body">
        <div class="booking-detail">
          <i class="fas fa-user" aria-hidden="true"></i>
          ${esc(b.passenger_first_name || '')} ${esc(b.passenger_last_name || '')}
        </div>
        <div class="booking-detail">
          <i class="fas fa-calendar" aria-hidden="true"></i>
          ${b.departure_at ? formatDate(b.departure_at) : '—'} à ${b.departure_at ? formatTime(b.departure_at) : '—'}
        </div>
        <div class="booking-detail">
          <i class="fas fa-star" aria-hidden="true"></i>
          ${b.cabin_class === 'business' ? 'Business' : 'Économique'}
          · ${b.seats_count} siège${b.seats_count > 1 ? 's' : ''}
        </div>
        <div class="booking-detail">
          <i class="fas fa-euro-sign" aria-hidden="true"></i>
          ${formatPrice(b.total_price)}
        </div>
        ${b.flight_number ? `<div class="booking-detail"><i class="fas fa-plane" aria-hidden="true"></i> ${esc(b.flight_number)} · ${esc(b.airline || '')}</div>` : ''}
      </div>
      ${b.status === 'confirmed' ? `
        <div class="booking-card-footer">
          <button class="btn btn-danger btn-sm"
                  onclick="cancelBooking('${esc(b.reference)}')"
                  aria-label="Annuler la réservation ${esc(b.reference)}">
            <i class="fas fa-times" aria-hidden="true"></i> Annuler
          </button>
        </div>` : ''}
    </article>
  `;
}

async function cancelBooking(reference) {
  if (!confirm(`Annuler la réservation ${reference} ? Cette action est irréversible.`)) return;

  try {
    await api(`/api/bookings/${encodeURIComponent(reference)}`, { method: 'DELETE' });
    showToast('Réservation annulée', `La réservation ${reference} a été annulée.`, 'info');
    loadBookings();
  } catch (err) {
    showToast('Erreur', err.message || 'Impossible d\'annuler la réservation.', 'error');
  }
}

/* ============================================================
   17. PROFIL
   ============================================================ */
async function loadProfile() {
  if (!State.user) {
    showSection('home');
    openModal('login');
    return;
  }

  try {
    const data = await api('/api/auth/me');
    State.user = data;

    // Avatar (initiale du nom)
    const initial = (data.name || data.email || '?').charAt(0).toUpperCase();
    document.getElementById('profile-avatar')?.style && (document.getElementById('profile-avatar').textContent = initial);
    document.getElementById('profile-name')?.style   && (document.getElementById('profile-name').textContent   = data.name  || '—');
    document.getElementById('profile-email')?.style  && (document.getElementById('profile-email').textContent  = data.email || '—');

    // Info card
    document.getElementById('profile-info-name')?.style  && (document.getElementById('profile-info-name').textContent  = data.name  || '—');
    document.getElementById('profile-info-email')?.style && (document.getElementById('profile-info-email').textContent = data.email || '—');
    document.getElementById('profile-info-date')?.style  && (document.getElementById('profile-info-date').textContent  =
      data.created_at ? new Date(data.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '—');

    const rgpdEl = document.getElementById('profile-info-rgpd');
    if (rgpdEl) {
      rgpdEl.innerHTML = data.gdpr_consent
        ? '<span style="color:var(--color-success);">✅ Accepté</span>'
        : '<span style="color:var(--color-danger);">❌ Non accepté</span>';
    }

    // Stats (réservations)
    loadProfileStats();
  } catch (err) {
    showToast('Erreur', 'Impossible de charger le profil.', 'error');
  }
}

async function loadProfileStats() {
  try {
    const data = await api('/api/bookings');
    const bookings = data.bookings || [];
    const confirmed = bookings.filter(b => b.status === 'confirmed');
    const total = confirmed.reduce((sum, b) => sum + (b.total_price || 0), 0);

    document.getElementById('profile-stat-flights')?.style && (document.getElementById('profile-stat-flights').textContent = String(confirmed.length));
    document.getElementById('profile-stat-total')?.style   && (document.getElementById('profile-stat-total').textContent   = formatPrice(total));
  } catch { /* Silencieux */ }
}

function initProfile() {
  // Voir mes réservations
  document.getElementById('btn-view-bookings-profile')?.addEventListener('click', () => showSection('bookings'));

  // Supprimer le compte
  document.getElementById('btn-delete-account')?.addEventListener('click', handleDeleteAccount);
}

async function handleDeleteAccount() {
  const confirmed = confirm(
    '⚠️ Supprimer définitivement votre compte ?\n\nToutes vos données et réservations seront effacées (RGPD).\n\nCette action est irréversible.'
  );
  if (!confirmed) return;

  const password = prompt('Confirmez votre mot de passe pour continuer :');
  if (!password) return;

  try {
    await api('/api/auth/me', { method: 'DELETE', body: JSON.stringify({ password }) });
    showToast('Compte supprimé', 'Votre compte a été supprimé conformément au RGPD.', 'info');
    logout();
  } catch (err) {
    showToast('Erreur', err.message || 'Impossible de supprimer le compte.', 'error');
  }
}

/* ============================================================
   17b. PAGE RECHERCHE — sélecteur passagers + routes populaires
   ============================================================ */

/* ---- État passagers + classe ---- */
const PaxState = { adult: 1, child: 0, infant: 0, cabinClass: 'economy' };
const CLASS_LABELS = { economy: 'Économique', business: 'Business', first: 'Première' };

function updatePaxLabel() {
  const total = PaxState.adult + PaxState.child + PaxState.infant;
  const label = document.getElementById('sp-pax-label');
  if (label) label.textContent = `${total} passager${total > 1 ? 's' : ''}`;

  // Mettre à jour l'input hidden passengers-sa
  const paxInput = document.getElementById('passengers-sa');
  if (paxInput) paxInput.value = String(PaxState.adult + PaxState.child);

  // Afficher la classe choisie
  const classDisplay = document.getElementById('sp-class-display-text');
  if (classDisplay) classDisplay.textContent = CLASS_LABELS[PaxState.cabinClass] || 'Économique';

  // Mettre à jour l'input hidden cabin-class-sa
  const classInput = document.getElementById('cabin-class-sa');
  if (classInput) classInput.value = PaxState.cabinClass;

  // Désactiver boutons − quand valeur min
  document.querySelectorAll('.sp-pax-btn').forEach(btn => {
    const pax = btn.dataset.pax;
    const dir = parseInt(btn.dataset.dir);
    if (dir === -1) btn.disabled = PaxState[pax] <= (pax === 'adult' ? 1 : 0);
    if (dir === 1)  btn.disabled = (PaxState.adult + PaxState.child + PaxState.infant) >= 9;
  });
}

function initSearchPagePassengers() {
  const trigger = document.getElementById('sp-pax-trigger');
  const panel   = document.getElementById('sp-pax-panel');
  const confirm = document.getElementById('sp-pax-confirm');
  if (!trigger || !panel || panel.dataset.spPaxBound) return;
  panel.dataset.spPaxBound = '1';

  // Toggle panel
  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = panel.classList.contains('open');
    panel.classList.toggle('open', !isOpen);
    trigger.setAttribute('aria-expanded', String(!isOpen));
  });

  // Ferme en cliquant dehors
  document.addEventListener('click', (e) => {
    if (!trigger.contains(e.target) && !panel.contains(e.target)) {
      panel.classList.remove('open');
      trigger.setAttribute('aria-expanded', 'false');
    }
  });

  // Boutons +/−
  panel.querySelectorAll('.sp-pax-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const pax = btn.dataset.pax;
      const dir = parseInt(btn.dataset.dir);
      const next = (PaxState[pax] || 0) + dir;
      const min = pax === 'adult' ? 1 : 0;
      if (next < min || next > 9) return;
      PaxState[pax] = next;
      const valEl = document.getElementById(`sp-pax-${pax}`);
      if (valEl) valEl.textContent = String(next);
      updatePaxLabel();
    });
  });

  // Sélecteur classe
  panel.querySelectorAll('.sp-class-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      panel.querySelectorAll('.sp-class-pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      PaxState.cabinClass = pill.dataset.class;
      updatePaxLabel();
    });
  });

  // Confirmer
  confirm?.addEventListener('click', () => {
    panel.classList.remove('open');
    trigger.setAttribute('aria-expanded', 'false');
  });

  updatePaxLabel();
}

/* ---- Routes populaires ---- */
const POPULAR_ROUTES = [
  { from: 'CDG', to: 'NCE', dest: 'Nice',       price: 49,  trend: true,  bg: 'https://images.unsplash.com/photo-1555881400-74d7acaacd8b?w=600&q=80' },
  { from: 'CDG', to: 'LHR', dest: 'Londres',    price: 79,  trend: true,  bg: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=600&q=80' },
  { from: 'CDG', to: 'BCN', dest: 'Barcelone',  price: 59,  trend: false, bg: 'https://images.unsplash.com/photo-1523531294919-4bcd7c65e216?w=600&q=80' },
  { from: 'CDG', to: 'AMS', dest: 'Amsterdam',  price: 69,  trend: false, bg: 'https://images.unsplash.com/photo-1534351590666-13e3e96b5017?w=600&q=80' },
  { from: 'CDG', to: 'FCO', dest: 'Rome',       price: 89,  trend: true,  bg: 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=600&q=80' },
  { from: 'CDG', to: 'LIS', dest: 'Lisbonne',   price: 74,  trend: false, bg: 'https://images.unsplash.com/photo-1555881400-74d7acaacd8b?w=600&q=80' },
];

function renderPopularRoutes() {
  const grid = document.getElementById('sp-routes-grid');
  if (!grid || grid.dataset.rendered) return;
  grid.dataset.rendered = '1';

  grid.innerHTML = POPULAR_ROUTES.map(r => `
    <div class="sp-route-card reveal" onclick="quickSearch('${r.from}','${r.to}')" role="button" tabindex="0"
         aria-label="Rechercher vols Paris vers ${r.dest} dès ${r.price} €"
         onkeydown="if(event.key==='Enter')quickSearch('${r.from}','${r.to}')">
      <div class="sp-route-card-bg" style="background-image:url('${r.bg}')"></div>
      <div class="sp-route-card-overlay"></div>
      ${r.trend ? '<div class="sp-route-trend"><i class="fas fa-fire-alt"></i> Tendance</div>' : ''}
      <div class="sp-route-card-body">
        <div>
          <div class="sp-route-dest">${r.dest}</div>
          <div class="sp-route-from">Paris CDG →</div>
        </div>
        <div class="sp-route-price-badge">dès ${r.price} €</div>
      </div>
    </div>
  `).join('');

  setTimeout(initScrollReveal, 50);
}

/* Hook appelé lors de showSection('search') */
function initSearchPage() {
  initSearchPagePassengers();
  renderPopularRoutes();
}

/* ============================================================
   17c. PAGES ANNEXES — about, how, faq, contact, airlines
   ============================================================ */

/* --- Nav dropdown desktop "Plus" --- */
function initNavDropdown() {
  const btn   = document.getElementById('nav-dropdown-btn');
  const menu  = document.getElementById('nav-dropdown');
  const wrap  = document.getElementById('nav-dropdown-wrap');
  if (!btn || !menu) return;

  const open  = () => { menu.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); };
  const close = () => { menu.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); };

  btn.addEventListener('click', (e) => { e.stopPropagation(); menu.classList.contains('open') ? close() : open(); });
  document.addEventListener('click', (e) => { if (!wrap?.contains(e.target)) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
}

/* --- FAQ accordéon + recherche + catégories --- */
function initFaq() {
  const list  = document.getElementById('faq-list');
  const input = document.getElementById('faq-search-input');
  if (!list) return;

  // Accordéon
  list.querySelectorAll('.faq-question').forEach(btn => {
    if (btn.dataset.faqBound) return;
    btn.dataset.faqBound = '1';
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      const isOpen = item.classList.contains('open');
      list.querySelectorAll('.faq-item.open').forEach(i => {
        i.classList.remove('open');
        i.querySelector('.faq-question').setAttribute('aria-expanded', 'false');
      });
      if (!isOpen) {
        item.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });

  // Catégories
  document.querySelectorAll('.faq-cat-btn').forEach(catBtn => {
    if (catBtn.dataset.faqCatBound) return;
    catBtn.dataset.faqCatBound = '1';
    catBtn.addEventListener('click', () => {
      document.querySelectorAll('.faq-cat-btn').forEach(b => b.classList.remove('active'));
      catBtn.classList.add('active');
      const cat = catBtn.dataset.cat;
      filterFaq(cat, input?.value || '');
    });
  });

  // Recherche
  if (input && !input.dataset.faqSearchBound) {
    input.dataset.faqSearchBound = '1';
    input.addEventListener('input', () => {
      const activeCat = document.querySelector('.faq-cat-btn.active')?.dataset.cat || 'all';
      filterFaq(activeCat, input.value);
    });
  }
}

function filterFaq(cat, query) {
  const q = query.toLowerCase().trim();
  document.querySelectorAll('#faq-list .faq-item').forEach(item => {
    const matchCat   = cat === 'all' || item.dataset.cat === cat;
    const matchQuery = !q || item.textContent.toLowerCase().includes(q);
    item.style.display = (matchCat && matchQuery) ? '' : 'none';
  });
}

/* --- Contact form --- */
function initContactForm() {
  const form    = document.getElementById('contact-form');
  const textarea = document.getElementById('contact-message');
  const counter  = document.getElementById('contact-char-count');
  if (!form || form.dataset.contactBound) return;
  form.dataset.contactBound = '1';

  // Compteur caractères
  textarea?.addEventListener('input', () => {
    const len = textarea.value.length;
    if (counter) counter.textContent = len;
    if (len > 500) textarea.value = textarea.value.slice(0, 500);
  });

  // Soumission simulée
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btn-contact-submit');
    const success = document.getElementById('contact-success');
    const consent = document.getElementById('contact-consent');
    const name    = document.getElementById('contact-name')?.value.trim();
    const email   = document.getElementById('contact-email')?.value.trim();
    const subject = document.getElementById('contact-subject')?.value;
    const msg     = textarea?.value.trim();

    if (!name || !email || !subject || !msg) { showToast('Champs manquants', 'Veuillez remplir tous les champs obligatoires.', 'warning'); return; }
    if (!consent?.checked) { showToast('Consentement requis', 'Veuillez accepter la politique de confidentialité.', 'warning'); return; }

    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Envoi en cours…';
    await new Promise(r => setTimeout(r, 1200)); // Simulation réseau
    form.style.display = 'none';
    if (success) success.style.display = 'flex';
    showToast('Message envoyé !', 'Nous vous répondrons sous 24h.', 'success');
  });
}

/* --- Compagnies partenaires --- */
const AIRLINE_PROFILES = [
  { name: 'Air France',        code: 'AF', color: '#002157', accent: '#e3000f', hub: 'Paris CDG',    routes: ['CDG→NCE','CDG→LYS','CDG→MRS','CDG→NTE'], note: 'Compagnie nationale française, membre SkyTeam.' },
  { name: 'Lufthansa',         code: 'LH', color: '#05164d', accent: '#ffd700', hub: 'Frankfurt FRA', routes: ['CDG→FRA','CDG→MUC','CDG→DUS'],            note: 'Leader européen, alliance Star Alliance.' },
  { name: 'British Airways',   code: 'BA', color: '#075aaa', accent: '#eb2226', hub: 'London LHR',   routes: ['CDG→LHR','CDG→LGW'],                       note: 'Porte-drapeau britannique, alliance Oneworld.' },
  { name: 'Ryanair',           code: 'FR', color: '#073590', accent: '#f8b700', hub: 'Dublin DUB',   routes: ['CDG→BCN','CDG→MAD','CDG→LIS'],             note: 'Pionnier du low-cost européen.' },
  { name: 'easyJet',           code: 'U2', color: '#ff6600', accent: '#ffffff', hub: 'London LTN',   routes: ['CDG→AMS','CDG→GVA','CDG→ZRH'],             note: 'Low-cost avec des options flexibles.' },
  { name: 'Iberia',            code: 'IB', color: '#c60b1e', accent: '#ffd700', hub: 'Madrid MAD',   routes: ['CDG→MAD','CDG→BCN'],                       note: 'Compagnie nationale espagnole, alliance Oneworld.' },
  { name: 'Swiss Int. Airlines',code:'LX', color: '#d20a11', accent: '#ffffff', hub: 'Zurich ZRH',   routes: ['CDG→ZRH','CDG→GVA'],                       note: 'Excellence suisse, alliance Star Alliance.' },
  { name: 'KLM Royal Dutch',   code: 'KL', color: '#00a1de', accent: '#ffffff', hub: 'Amsterdam AMS',routes: ['CDG→AMS','CDG→DUB'],                       note: 'Plus ancienne compagnie en activité, SkyTeam.' },
];

function renderAirlines() {
  const grid = document.getElementById('airlines-grid');
  if (!grid || grid.dataset.rendered) return;
  grid.dataset.rendered = '1';

  const airlineColors = ['#1d4ed8','#0ea5e9','#7c3aed','#dc2626','#16a34a','#d97706','#db2777','#0891b2'];

  grid.innerHTML = AIRLINE_PROFILES.map((a, i) => `
    <div class="airline-card reveal" style="animation-delay:${i * 60}ms">
      <div class="airline-card-header" style="background:${a.color}">
        <div class="airline-card-logo" style="background:${a.accent};color:${a.color}">${a.code}</div>
        <div class="airline-card-name">${a.name}</div>
      </div>
      <div class="airline-card-body">
        <div class="airline-card-hub"><i class="fas fa-map-marker-alt"></i> Hub : <strong>${a.hub}</strong></div>
        <p class="airline-card-note">${a.note}</p>
        <div class="airline-card-routes">
          ${a.routes.map(r => `<span class="airline-route-pill">${r}</span>`).join('')}
        </div>
      </div>
      <div class="airline-card-footer">
        <button class="btn btn-sm btn-outline" onclick="quickSearchByCode('${a.routes[0]}')">
          <i class="fas fa-search"></i> Voir les vols
        </button>
      </div>
    </div>
  `).join('');

  // Déclenche le scroll-reveal sur les nouvelles cartes
  setTimeout(initScrollReveal, 50);
}

function quickSearchByCode(route) {
  const [orig, dest] = route.split('→');
  if (orig && dest) quickSearch(orig, dest);
}

/* ============================================================
   18. FOOTER — liens de navigation
   ============================================================ */
function initFooter() {
  // Liens navigation footer (data-section)
  document.querySelectorAll('.footer-link[data-section]').forEach(btn => {
    btn.addEventListener('click', () => {
      const section = btn.dataset.section;
      if ((section === 'bookings' || section === 'profile') && !State.user) { openModal('login'); return; }
      showSection(section);
    });
  });

  // Destinations rapides footer
  document.querySelectorAll('.footer-link.dest-quick').forEach(btn => {
    btn.addEventListener('click', () => {
      const dest = btn.dataset.dest;
      if (dest) quickSearch('CDG', dest);
    });
  });

  // Mentions légales
  document.getElementById('footer-link-legal')?.addEventListener('click', () => showSection('legal'));
  document.getElementById('footer-link-rgpd')?.addEventListener('click',  () => showSection('legal'));

  // Retour depuis mentions légales
  document.getElementById('btn-back-from-legal')?.addEventListener('click', () => showSection(State.prevSection || 'home'));
}

/* ============================================================
   19. INITIALISATION GLOBALE
   ============================================================ */
async function init() {
  // Cookies RGPD
  initCookieBanner();

  // Navigation
  initNav();

  // Dropdown nav "Plus" (pages annexes)
  initNavDropdown();

  // Page recherche (sélecteur passagers + routes)
  initSearchPage();

  // Modales auth
  initModals();

  // Hero (bouton register uniquement — le formulaire de recherche est géré par initSearchForm)
  initHero();

  // Formulaire recherche — dual-form (hero + standalone)
  initSearchForm();

  // Contrôles résultats
  initResultsControls();

  // Formulaire réservation
  initBookingForm();

  // Profil
  initProfile();

  // Footer
  initFooter();

  // Chargement session persistante
  await loadUserFromToken();

  // Page d'accueil
  initHome();

  // Scroll-reveal global
  initScrollReveal();

  // Header scroll-aware (ombre au scroll)
  initScrollHeader();

  // Gestion URL hash
  handleUrlHash();
}

/* ============================================================
   20. BARRE DE PROGRESSION GLOBALE (NProgress-like)
   ============================================================ */
const LoadingBar = (() => {
  let bar = null;
  let timer = null;
  let pct = 0;

  function getBar() {
    if (!bar) {
      bar = document.getElementById('loading-bar');
      if (!bar) {
        bar = document.createElement('div');
        bar.id = 'loading-bar';
        bar.style.cssText = 'position:fixed;top:0;left:0;height:3px;width:0%;z-index:9999;transition:width .3s ease,opacity .4s ease;background:linear-gradient(90deg,#1d4ed8,#3b82f6,#f97316);box-shadow:0 0 8px rgba(59,130,246,.6);opacity:0;pointer-events:none;';
        document.body.prepend(bar);
      }
    }
    return bar;
  }

  return {
    start() {
      clearInterval(timer);
      pct = 10;
      const b = getBar();
      b.style.opacity = '1';
      b.style.width = pct + '%';
      timer = setInterval(() => {
        if (pct < 80) { pct += (80 - pct) * 0.12; b.style.width = pct + '%'; }
      }, 200);
    },
    done() {
      clearInterval(timer);
      const b = getBar();
      b.style.width = '100%';
      setTimeout(() => { b.style.opacity = '0'; setTimeout(() => { b.style.width = '0'; pct = 0; }, 400); }, 300);
    },
    fail() {
      clearInterval(timer);
      const b = getBar();
      b.style.background = '#dc2626';
      b.style.width = '100%';
      setTimeout(() => { b.style.opacity = '0'; setTimeout(() => { b.style.width = '0'; b.style.background = 'linear-gradient(90deg,#1d4ed8,#3b82f6,#f97316)'; pct = 0; }, 400); }, 500);
    },
  };
})();

/* ============================================================
   21. SCROLL HEADER — ombre progressive au scroll
   ============================================================ */
function initScrollHeader() {
  const header = document.querySelector('.site-header');
  if (!header) return;

  let ticking = false;
  const onScroll = () => {
    if (!ticking) {
      requestAnimationFrame(() => {
        const scrolled = window.scrollY > 10;
        header.classList.toggle('scrolled', scrolled);
        ticking = false;
      });
      ticking = true;
    }
  };

  window.addEventListener('scroll', onScroll, { passive: true });

  // Topbar résultats cliquable → retour formulaire recherche
  document.addEventListener('click', e => {
    const topbar = e.target.closest('#results-topbar');
    if (topbar) showSection('search');
  });
}

/* Gère les liens directs (#search, #bookings…) */
function handleUrlHash() {
  const hash = window.location.hash.slice(1);
  if (SECTIONS.includes(hash)) showSection(hash);
}

/* Lance l'init quand le DOM est prêt */
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
