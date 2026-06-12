/* ============================================================
   FlyNow – Application Front-End
   Fetch API → Hono back-end, SPA sans framework
   ============================================================ */

'use strict';

// ============================================================
// ÉTAT GLOBAL
// ============================================================
const State = {
  token: localStorage.getItem('fn_token'),
  user: JSON.parse(localStorage.getItem('fn_user') || 'null'),
  selectedFlight: null,
  searchParams: { flexible: false },
  allFlights: [],
  searchMeta: {},      // stats prix/durée renvoyées par l'API (pour init sliders)
  searchByDate: null,  // map date→{count, min_price_*} pour le calendrier flexible
};

// ============================================================
// UTILITAIRES
// ============================================================

const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => ctx.querySelectorAll(sel);

function formatTime(iso) {
  if (!iso) return '--';
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}
function formatDate(iso) {
  if (!iso) return '--';
  return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}
function formatDateTime(iso) {
  if (!iso) return '--';
  return `${formatDate(iso)} à ${formatTime(iso)}`;
}
function formatDuration(min) {
  if (!min) return '--';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}h${m > 0 ? String(m).padStart(2, '0') : '00'}`;
}
function formatPrice(n) {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n || 0);
}
function formatDate2(iso) {
  if (!iso) return '--';
  const d = new Date(iso);
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

// Toast notifications
let toastTimer;
function showToast(msg, type = 'info') {
  const container = $('#toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  const icon = type === 'success' ? 'check-circle' : type === 'error' ? 'times-circle' : 'info-circle';
  toast.innerHTML = `<i class="fas fa-${icon}" aria-hidden="true"></i><span>${msg}</span>`;
  container.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '0'; toast.style.transform = 'translateX(100%)'; setTimeout(() => toast.remove(), 300); }, 3500);
}

// Appel API générique
async function api(method, path, body = null, requiresAuth = false) {
  const headers = { 'Content-Type': 'application/json' };
  if (requiresAuth && State.token) headers['Authorization'] = `Bearer ${State.token}`;
  const opts = { method, headers };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(path, opts);
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

// Afficher / masquer les erreurs de champ
function setFieldError(id, msg) {
  const el = document.getElementById(id);
  if (el) { el.textContent = msg || ''; el.style.display = msg ? 'block' : 'none'; }
  const input = document.getElementById(id.replace('err-', '').replace('err-reg-', 'reg-').replace('err-login-', 'login-').replace('err-pax-', 'pax-'));
  if (input) { msg ? input.classList.add('error') : input.classList.remove('error'); }
}
function clearErrors(...ids) { ids.forEach(id => setFieldError(id, '')); }
function showErrors(fields = {}) {
  Object.entries(fields).forEach(([k, v]) => {
    const errId = `err-${k}`;
    setFieldError(errId, v);
  });
}

// ============================================================
// NAVIGATION (SPA)
// ============================================================
// Toutes les sections qui peuvent être affichées / masquées
const SECTIONS = [
  'hero-section', 'trust-section', 'deals-section', 'features-section',
  'destinations-section', 'reviews-section',
  'search-section', 'results-section', 'booking-section', 'confirmation-section',
  'booking-detail-section', 'my-bookings-section', 'profile-section', 'legal-section'
];

// Sections qui constituent "l'accueil"
const HOME_SECTIONS = [
  'hero-section', 'trust-section', 'deals-section',
  'destinations-section', 'features-section', 'reviews-section', 'search-section'
];

function showSection(...ids) {
  SECTIONS.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = ids.includes(id) ? '' : 'none';
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function showHome() {
  showSection(...HOME_SECTIONS);
  // Relancer les animations scroll-reveal
  setTimeout(initScrollReveal, 100);
}

// ============================================================
// AUTHENTIFICATION
// ============================================================

function updateNavForAuth() {
  const isLoggedIn = !!State.token;
  $('#nav-auth-li').style.display = isLoggedIn ? 'none' : '';
  $('#nav-logout-li').style.display = isLoggedIn ? '' : 'none';
  $('#nav-bookings-li').style.display = isLoggedIn ? '' : 'none';
  $('#nav-profile-li').style.display = isLoggedIn ? '' : 'none';
}

function login(token, user) {
  State.token = token;
  State.user = user;
  localStorage.setItem('fn_token', token);
  localStorage.setItem('fn_user', JSON.stringify(user));
  updateNavForAuth();
  closeAuthModal();
  showToast(`Bienvenue, ${user.name} !`, 'success');
}

function logout() {
  State.token = null;
  State.user = null;
  localStorage.removeItem('fn_token');
  localStorage.removeItem('fn_user');
  updateNavForAuth();
  showHome();
  showToast('Vous avez été déconnecté(e).', 'info');
}

// Modale auth
function openAuthModal(tab = 'login') {
  const modal = $('#auth-modal');
  modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
  switchAuthTab(tab);
  setTimeout(() => {
    const firstInput = tab === 'login' ? $('#login-email') : $('#reg-name');
    if (firstInput) firstInput.focus();
  }, 100);
}
function closeAuthModal() {
  $('#auth-modal').style.display = 'none';
  document.body.style.overflow = '';
}
function switchAuthTab(tab) {
  const loginForm = $('#login-form');
  const regForm = $('#register-form');
  const tabLogin = $('#tab-login');
  const tabReg = $('#tab-register');
  if (tab === 'login') {
    loginForm.style.display = '';
    regForm.style.display = 'none';
    tabLogin.classList.add('active');
    tabReg.classList.remove('active');
    tabLogin.setAttribute('aria-selected', 'true');
    tabReg.setAttribute('aria-selected', 'false');
  } else {
    loginForm.style.display = 'none';
    regForm.style.display = '';
    tabLogin.classList.remove('active');
    tabReg.classList.add('active');
    tabLogin.setAttribute('aria-selected', 'false');
    tabReg.setAttribute('aria-selected', 'true');
  }
  clearErrors('err-login-email', 'err-login-password', 'err-reg-name', 'err-reg-email', 'err-reg-password', 'err-reg-consent');
  $('#login-alert').style.display = 'none';
  $('#register-alert').style.display = 'none';
}

// Formulaire connexion
$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  clearErrors('err-login-email', 'err-login-password');
  const email = $('#login-email').value.trim();
  const password = $('#login-password').value;
  if (!email) { setFieldError('err-login-email', 'Email requis.'); return; }
  if (!password) { setFieldError('err-login-password', 'Mot de passe requis.'); return; }

  const btn = $('#btn-login');
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Connexion…';

  const { ok, data } = await api('POST', '/api/auth/login', { email, password });

  btn.disabled = false;
  btn.innerHTML = '<i class="fas fa-sign-in-alt" aria-hidden="true"></i> Se connecter';

  if (ok) {
    login(data.token, data.user);
  } else {
    const alert = $('#login-alert');
    alert.textContent = data.error || 'Erreur de connexion.';
    alert.className = 'alert alert-error';
    alert.style.display = '';
    if (data.fields) showErrors(data.fields);
  }
});

// Formulaire inscription
$('#register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  clearErrors('err-reg-name', 'err-reg-email', 'err-reg-password', 'err-reg-consent');

  const name = $('#reg-name').value.trim();
  const email = $('#reg-email').value.trim();
  const password = $('#reg-password').value;
  const gdpr_consent = $('#reg-consent').checked;

  let valid = true;
  if (!name || name.length < 2) { setFieldError('err-reg-name', 'Nom requis (2 car. min).'); valid = false; }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setFieldError('err-reg-email', 'Email invalide.'); valid = false; }
  if (!password || password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    setFieldError('err-reg-password', '8 car. min, 1 majuscule, 1 chiffre.'); valid = false;
  }
  if (!gdpr_consent) { setFieldError('err-reg-consent', 'Veuillez accepter les conditions.'); valid = false; }
  if (!valid) return;

  const btn = $('#btn-register');
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Création…';

  const { ok, data } = await api('POST', '/api/auth/register', { name, email, password, gdpr_consent });

  btn.disabled = false;
  btn.innerHTML = '<i class="fas fa-user-plus" aria-hidden="true"></i> Créer mon compte';

  if (ok) {
    login(data.token, data.user);
    showToast('Compte créé avec succès !', 'success');
  } else {
    const alert = $('#register-alert');
    alert.textContent = data.error || 'Erreur lors de la création.';
    alert.className = 'alert alert-error';
    alert.style.display = '';
    if (data.fields) showErrors(data.fields);
  }
});

// Indicateur force mot de passe
$('#reg-password').addEventListener('input', function () {
  const pw = this.value;
  const container = $('#pw-strength');
  if (!pw) { container.innerHTML = ''; return; }
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  const levels = ['', 'Faible', 'Moyen', 'Fort', 'Très fort'];
  const classes = ['', 'pw-bar-weak', 'pw-bar-medium', 'pw-bar-strong', 'pw-bar-strong'];
  const colors = ['', '#dc2626', '#d97706', '#16a34a', '#16a34a'];
  container.innerHTML = `
    <div class="pw-bar ${classes[score]}" style="background:${colors[score]};height:4px;border-radius:2px;width:${score * 25}%;transition:all .3s"></div>
    <span class="pw-label" style="color:${colors[score]};font-size:.78rem;">${levels[score]}</span>
  `;
});

// ============================================================
// RECHERCHE DE VOLS
// ============================================================

// Définir la date min = aujourd'hui
const today = new Date().toISOString().split('T')[0];
$('#departure-date').min = today;
$('#departure-date').value = today;
$('#return-date').min = today;

// Tabs aller simple / aller-retour
$$('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    $$('.tab-btn').forEach(b => { b.classList.remove('active'); b.setAttribute('aria-selected', 'false'); });
    btn.classList.add('active');
    btn.setAttribute('aria-selected', 'true');
    const returnGroup = $('#return-date-group');
    returnGroup.style.display = btn.dataset.tab === 'roundtrip' ? '' : 'none';
  });
});

// Inverser départ / arrivée
$('#btn-swap').addEventListener('click', () => {
  const orig = $('#origin');
  const dest = $('#destination');
  [orig.value, dest.value] = [dest.value, orig.value];
  // Réinitialiser les autocompletes si actifs
  closeAutocomplete('origin');
  closeAutocomplete('destination');
});

// ============================================================
// AUTOCOMPLETE AÉROPORT
// Debounced fetch vers /api/flights/autocomplete?q=
// Navigation clavier (↑ ↓ Entrée Echap)
// ============================================================
const AC_CACHE = {}; // cache mémoire pour éviter les requêtes redondantes
let acTimers = {};   // timers debounce par champ

function closeAutocomplete(fieldId) {
  const list = document.getElementById(`ac-${fieldId}`);
  if (list) { list.innerHTML = ''; list.style.display = 'none'; }
}

function buildAutocomplete(fieldId) {
  const input = document.getElementById(fieldId);
  if (!input) return;

  // Créer le conteneur dropdown s'il n'existe pas encore
  let list = document.getElementById(`ac-${fieldId}`);
  if (!list) {
    list = document.createElement('ul');
    list.id = `ac-${fieldId}`;
    list.className = 'autocomplete-dropdown';
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', 'Suggestions d\'aéroports');
    input.parentNode.style.position = 'relative';
    input.parentNode.appendChild(list);
  }

  // Fermer si clic en dehors
  document.addEventListener('click', (e) => {
    if (!input.parentNode.contains(e.target)) closeAutocomplete(fieldId);
  });

  input.setAttribute('autocomplete', 'off');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', `ac-${fieldId}`);

  input.addEventListener('input', () => {
    clearTimeout(acTimers[fieldId]);
    const q = input.value.trim();
    if (q.length < 2) { closeAutocomplete(fieldId); return; }

    acTimers[fieldId] = setTimeout(async () => {
      const key = q.toLowerCase();
      let suggestions;
      if (AC_CACHE[key]) {
        suggestions = AC_CACHE[key];
      } else {
        try {
          const res = await fetch(`/api/flights/autocomplete?q=${encodeURIComponent(q)}`);
          const json = await res.json();
          suggestions = json.suggestions || [];
          AC_CACHE[key] = suggestions;
        } catch { suggestions = []; }
      }
      renderAcList(fieldId, suggestions, input, list);
    }, 220); // délai debounce 220 ms
  });

  input.addEventListener('keydown', (e) => {
    const items = list.querySelectorAll('.ac-item');
    const focused = list.querySelector('.ac-item.focused');
    const idx = [...items].indexOf(focused);

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[idx + 1]?.classList.add('focused');
      items[idx + 1]?.scrollIntoView({ block: 'nearest' });
      focused?.classList.remove('focused');
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (idx > 0) {
        items[idx - 1].classList.add('focused');
        items[idx - 1].scrollIntoView({ block: 'nearest' });
        focused?.classList.remove('focused');
      }
    } else if (e.key === 'Enter' && focused) {
      e.preventDefault();
      input.value = focused.dataset.value;
      closeAutocomplete(fieldId);
    } else if (e.key === 'Escape') {
      closeAutocomplete(fieldId);
    }
  });
}

function renderAcList(fieldId, suggestions, input, list) {
  if (!suggestions.length) { closeAutocomplete(fieldId); return; }
  list.innerHTML = suggestions.map((s, i) => `
    <li class="ac-item" role="option" tabindex="-1"
        data-value="${s.value}"
        aria-label="${s.label}">
      <span class="ac-code">${s.code}</span>
      <span class="ac-label">${s.label}</span>
    </li>
  `).join('');
  list.style.display = '';

  list.querySelectorAll('.ac-item').forEach(item => {
    item.addEventListener('mousedown', (e) => {
      e.preventDefault(); // évite blur avant click
      input.value = item.dataset.value;
      closeAutocomplete(fieldId);
    });
    item.addEventListener('mouseover', () => {
      list.querySelectorAll('.ac-item').forEach(i => i.classList.remove('focused'));
      item.classList.add('focused');
    });
  });
}

// Initialiser l'autocomplete sur les deux champs
buildAutocomplete('origin');
buildAutocomplete('destination');

// ============================================================
// SOUMISSION RECHERCHE (enrichie : flexible, meta, summary)
// ============================================================
$('#search-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const origin = $('#origin').value.trim();
  const destination = $('#destination').value.trim();
  const date = $('#departure-date').value;

  if (!origin || !destination) {
    $('#search-error').textContent = 'Veuillez renseigner le départ et l\'arrivée.';
    $('#search-error').style.display = '';
    return;
  }
  $('#search-error').style.display = 'none';
  closeAutocomplete('origin');
  closeAutocomplete('destination');

  const cabinClass = $('#cabin-class').value;
  const passengers = parseInt($('#passengers').value) || 1;
  // Lire l'état flexible depuis le bouton toggle s'il existe
  const isFlexible = State.searchParams.flexible || false;

  State.searchParams = { origin, destination, date, cabin_class: cabinClass, passengers, flexible: isFlexible };

  // Afficher la section résultats
  showSection('results-section');
  $('#search-loading').style.display = '';
  $('#results-list').innerHTML = '';
  $('#no-results').style.display = 'none';
  $('#results-topbar').style.display = 'none';
  $('#flexible-calendar').style.display = 'none';

  const params = new URLSearchParams({
    origin, destination, date,
    cabin_class: cabinClass,
    passengers: String(passengers),
    flexible: isFlexible ? '1' : '0'
  });
  const { ok, data } = await api('GET', `/api/flights/search?${params}`);

  $('#search-loading').style.display = 'none';

  if (!ok || !data.flights?.length) {
    $('#no-results').style.display = '';
    // Afficher le hint contextuel
    const hint = $('#no-results-hint');
    if (hint) hint.textContent = isFlexible
      ? 'Aucun vol trouvé même avec des dates flexibles.'
      : 'Essayez d\'autres dates, d\'élargir vos filtres ou de modifier la destination.';
    return;
  }

  State.allFlights = data.flights;
  State.searchMeta = data.meta || {};
  State.searchByDate = data.by_date || null;

  // Initialiser les sliders depuis les stats de l'API
  initSliders(data.meta, cabinClass);

  // Remplir le filtre compagnies depuis la réponse
  const airlines = [...new Set(data.flights.map(f => f.airline))];
  const select = $('#filter-airline');
  select.innerHTML = '<option value="">Toutes les compagnies</option>';
  airlines.forEach(a => select.insertAdjacentHTML('beforeend', `<option value="${a}">${a}</option>`));

  // Topbar : compteur + résumé
  renderResultsTopbar(data.count || data.flights.length, data.searched || {});

  // Calendrier flexible si applicable
  if (isFlexible && data.by_date) renderFlexibleCalendar(data.by_date, cabinClass);

  // Rendu des vols
  renderFlights(data.flights);
});

// ============================================================
// TOPBAR RÉSULTATS : compteur + résumé de recherche
// ============================================================
function renderResultsTopbar(count, searched) {
  const topbar = $('#results-topbar');
  if (!topbar) return;

  const countEl = $('#results-count');
  if (countEl) countEl.textContent = `${count} vol${count > 1 ? 's' : ''} trouvé${count > 1 ? 's' : ''}`;

  const summary = $('#search-summary');
  if (summary && searched.origin) {
    const cabinLabel = searched.cabin_class === 'business' ? 'Business' : 'Éco.';
    const paxLabel = `${searched.passengers || 1} passager${(searched.passengers || 1) > 1 ? 's' : ''}`;
    const dateLabel = searched.date ? new Date(searched.date + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : '';
    summary.innerHTML = `
      <i class="fas fa-map-marker-alt" aria-hidden="true"></i>
      <strong>${searched.origin}</strong>
      <i class="fas fa-arrow-right" aria-hidden="true" style="font-size:.7rem;color:var(--color-text-muted)"></i>
      <strong>${searched.destination}</strong>
      ${dateLabel ? `<span class="sum-sep">·</span><i class="fas fa-calendar-alt" aria-hidden="true"></i>${dateLabel}` : ''}
      <span class="sum-sep">·</span><i class="fas fa-users" aria-hidden="true"></i>${paxLabel}
      <span class="sum-sep">·</span><span>${cabinLabel}</span>
    `;
  }
  topbar.style.display = '';
  updateFiltersActiveBadge();
}

// ============================================================
// CALENDRIER FLEXIBLE ±3 jours
// ============================================================
function renderFlexibleCalendar(byDate, cabinClass) {
  const calSection = $('#flexible-calendar');
  const calGrid = $('#cal-grid');
  if (!calSection || !calGrid) return;

  const sortedDates = Object.keys(byDate).sort();
  calGrid.innerHTML = sortedDates.map(dateStr => {
    const info = byDate[dateStr];
    const minPrice = cabinClass === 'business' ? info.min_price_business : info.min_price_economy;
    const label = new Date(dateStr + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
    const isTarget = dateStr === State.searchParams.date;
    return `
      <button class="cal-day${isTarget ? ' cal-day-target' : ''}"
              onclick="calSelectDate('${dateStr}')"
              aria-label="${info.count} vol${info.count > 1 ? 's' : ''} le ${label}, à partir de ${formatPrice(minPrice)}"
              aria-pressed="${isTarget}">
        <span class="cal-day-label">${label}</span>
        <span class="cal-day-price">${formatPrice(minPrice)}</span>
        <span class="cal-day-count">${info.count} vol${info.count > 1 ? 's' : ''}</span>
      </button>
    `;
  }).join('');
  calSection.style.display = '';
}

// Sélectionner une date depuis le calendrier flexible
window.calSelectDate = function(dateStr) {
  State.searchParams.date = dateStr;
  $('#departure-date').value = dateStr;
  // Re-filtrer sur les vols de cette date (côté client)
  const filtered = State.allFlights.filter(f => f.departure_at && f.departure_at.startsWith(dateStr));
  // Si aucun résultat local, relancer la recherche
  if (!filtered.length) {
    State.searchParams.flexible = false;
    $('#search-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    return;
  }
  // Sinon afficher les vols de la date choisie
  State.allFlights = filtered; // restreindre aux vols du jour sélectionné
  renderFlights(filtered);
  renderResultsTopbar(filtered.length, { ...State.searchParams, date: dateStr });
  // Mettre à jour l'état actif dans le calendrier
  document.querySelectorAll('.cal-day').forEach(btn => {
    const isActive = btn.getAttribute('onclick')?.includes(dateStr);
    btn.classList.toggle('cal-day-target', isActive);
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
  });
};

// ============================================================
// SLIDERS (prix max, durée max) — initialisation & live labels
// ============================================================
function initSliders(meta, cabinClass) {
  if (!meta) return;

  // Prix max
  const sliderPrice = $('#range-price');
  const labelPrice = $('#label-price-max');
  if (sliderPrice && meta.price_max != null) {
    const maxPrice = cabinClass === 'business' ? (meta.price_max_business || meta.price_max) : meta.price_max;
    sliderPrice.min = 0;
    sliderPrice.max = Math.ceil(maxPrice * 1.05); // +5% marge
    sliderPrice.value = sliderPrice.max;
    if (labelPrice) labelPrice.textContent = formatPrice(parseFloat(sliderPrice.value));
  }

  // Durée max
  const sliderDur = $('#range-duration');
  const labelDur = $('#label-duration-max');
  if (sliderDur && meta.duration_max != null) {
    sliderDur.min = 0;
    sliderDur.max = meta.duration_max;
    sliderDur.value = meta.duration_max;
    if (labelDur) labelDur.textContent = formatDuration(parseInt(sliderDur.value));
  }
}

$('#range-price')?.addEventListener('input', function () {
  const label = $('#label-price-max');
  if (label) label.textContent = formatPrice(parseFloat(this.value));
  applyFilters();
});

$('#range-duration')?.addEventListener('input', function () {
  const label = $('#label-duration-max');
  if (label) label.textContent = formatDuration(parseInt(this.value));
  applyFilters();
});

// ============================================================
// PANNEAU FILTRES : toggle, reset, time-slots
// ============================================================

// Ouvrir / fermer le panneau filtres avancés
$('#btn-toggle-filters')?.addEventListener('click', function () {
  const panel = $('#filters-panel');
  if (!panel) return;
  const isHidden = panel.style.display === 'none' || !panel.style.display;
  panel.style.display = isHidden ? '' : 'none';
  this.setAttribute('aria-expanded', isHidden);
  const icon = this.querySelector('i');
  if (icon) {
    icon.className = nextOpen ? 'fas fa-times' : 'fas fa-sliders-h';
  }
  // Mettre à jour le texte du bouton si un span texte existe
  const labelSpan = this.querySelector('.filter-btn-label');
  if (labelSpan) labelSpan.textContent = nextOpen ? 'Masquer' : 'Filtres';
  updateFiltersActiveBadge();
});

// Réinitialiser tous les filtres
function resetFilters() {
  const select = $('#filter-airline');
  if (select) select.value = '';
  const sortBy = $('#sort-by');
  if (sortBy) sortBy.value = 'price_asc';

  const sliderPrice = $('#range-price');
  if (sliderPrice) {
    sliderPrice.value = sliderPrice.max;
    const lp = $('#label-price-max');
    if (lp) lp.textContent = formatPrice(parseFloat(sliderPrice.max));
  }
  const sliderDur = $('#range-duration');
  if (sliderDur) {
    sliderDur.value = sliderDur.max;
    const ld = $('#label-duration-max');
    if (ld) ld.textContent = formatDuration(parseInt(sliderDur.max));
  }
  // Décocher les créneaux horaires
  $$('.slot-checkbox').forEach(cb => { cb.checked = false; });

  applyFilters();
  updateFiltersActiveBadge();
}

$('#btn-reset-filters')?.addEventListener('click', resetFilters);
$('#btn-reset-filters-empty')?.addEventListener('click', resetFilters);

// Filtres créneaux horaires (événements)
$$('.slot-checkbox').forEach(cb => cb.addEventListener('change', () => {
  applyFilters();
  updateFiltersActiveBadge();
}));

// Compagnies & tri : écoute déjà plus bas, on rebranche ici proprement
$('#filter-airline')?.addEventListener('change', () => { applyFilters(); updateFiltersActiveBadge(); });
$('#sort-by')?.addEventListener('change', applyFilters);

// Badge compteur filtres actifs
function updateFiltersActiveBadge() {
  const badge = $('#filters-active-badge');
  if (!badge) return;
  let count = 0;
  if ($('#filter-airline')?.value) count++;
  const sliderPrice = $('#range-price');
  if (sliderPrice && parseFloat(sliderPrice.value) < parseFloat(sliderPrice.max)) count++;
  const sliderDur = $('#range-duration');
  if (sliderDur && parseInt(sliderDur.value) < parseInt(sliderDur.max)) count++;
  const activeSlots = [...$$('.slot-checkbox')].filter(cb => cb.checked);
  if (activeSlots.length) count++;

  badge.textContent = count > 0 ? String(count) : '';
  badge.style.display = count > 0 ? '' : 'none';
}

// ============================================================
// APPLYFILTERS — version enrichie
// ============================================================
function applyFilters() {
  let flights = [...State.allFlights];
  const cabin = State.searchParams.cabin_class || 'economy';

  // Filtre compagnie
  const airline = $('#filter-airline')?.value || '';
  if (airline) flights = flights.filter(f => f.airline === airline);

  // Filtre prix max
  const sliderPrice = $('#range-price');
  if (sliderPrice) {
    const priceMax = parseFloat(sliderPrice.value);
    flights = flights.filter(f => {
      const p = cabin === 'business' ? f.price_business : f.price_economy;
      return p <= priceMax;
    });
  }

  // Filtre durée max
  const sliderDur = $('#range-duration');
  if (sliderDur) {
    const durMax = parseInt(sliderDur.value);
    flights = flights.filter(f => f.duration_min <= durMax);
  }

  // Filtre créneaux horaires (morning 6-12, afternoon 12-18, evening 18-22, night 22-6)
  const activeSlots = [...$$('.slot-checkbox')].filter(cb => cb.checked).map(cb => cb.value);
  if (activeSlots.length) {
    flights = flights.filter(f => {
      const h = new Date(f.departure_at).getHours();
      return activeSlots.some(slot => {
        if (slot === 'morning')   return h >= 6  && h < 12;
        if (slot === 'afternoon') return h >= 12 && h < 18;
        if (slot === 'evening')   return h >= 18 && h < 22;
        if (slot === 'night')     return h >= 22 || h < 6;
        return false;
      });
    });
  }

  // Tri
  const sortBy = $('#sort-by')?.value || 'price_asc';
  flights.sort((a, b) => {
    if (sortBy === 'price_asc')     return (cabin === 'business' ? a.price_business - b.price_business : a.price_economy - b.price_economy);
    if (sortBy === 'price_desc')    return (cabin === 'business' ? b.price_business - a.price_business : b.price_economy - a.price_economy);
    if (sortBy === 'duration_asc')  return a.duration_min - b.duration_min;
    if (sortBy === 'departure_asc') return new Date(a.departure_at) - new Date(b.departure_at);
    if (sortBy === 'arrival_asc')   return new Date(a.arrival_at) - new Date(b.arrival_at);
    return 0;
  });

  renderFlights(flights);

  // Mettre à jour le compteur dans la topbar
  const countEl = $('#results-count');
  if (countEl) countEl.textContent = `${flights.length} vol${flights.length > 1 ? 's' : ''} trouvé${flights.length > 1 ? 's' : ''}`;
}

// ============================================================
// RENDERVOLS — version enrichie (badge date en mode flexible)
// ============================================================
function renderFlights(flights) {
  const list = $('#results-list');
  const cabin = State.searchParams.cabin_class || 'economy';
  const pax = State.searchParams.passengers || 1;
  const isFlexible = State.searchParams.flexible;

  if (!flights.length) { $('#no-results').style.display = ''; list.innerHTML = ''; return; }
  $('#no-results').style.display = 'none';

  list.innerHTML = flights.map(f => {
    const price = cabin === 'business' ? f.price_business : f.price_economy;
    const total = price * pax;
    const remaining = cabin === 'business' ? f.seats_business_remaining : f.seats_economy_remaining;
    const seatClass = remaining > 9 ? 'seats-many' : remaining > 3 ? 'seats-few' : 'seats-last';
    const seatLabel = remaining > 9 ? `${remaining} sièges` : remaining > 0 ? `Plus que ${remaining} !` : 'Complet';
    // Badge date affiché en mode flexible (plusieurs dates possibles)
    const dateBadge = isFlexible && f.departure_at
      ? `<span class="flight-date-badge"><i class="fas fa-calendar-alt" aria-hidden="true"></i>${formatDate(f.departure_at)}</span>`
      : '';

    return `
    <article class="flight-card" role="listitem" data-id="${f.id}" aria-label="Vol ${f.flight_number} ${f.origin_code} vers ${f.destination_code}">
      ${dateBadge}
      <div class="flight-main">
        <div class="flight-route">
          <div class="route-point">
            <div class="route-time">${formatTime(f.departure_at)}</div>
            <div class="route-code">${f.origin_code}</div>
            <div class="route-city" title="${f.origin}">${f.origin}</div>
          </div>
          <div class="route-middle">
            <div class="route-line">
              <i class="fas fa-plane" aria-hidden="true" style="font-size:.8rem;color:var(--color-primary)"></i>
            </div>
            <div class="route-duration">${formatDuration(f.duration_min)}</div>
          </div>
          <div class="route-point">
            <div class="route-time">${formatTime(f.arrival_at)}</div>
            <div class="route-code">${f.destination_code}</div>
            <div class="route-city" title="${f.destination}">${f.destination}</div>
          </div>
        </div>
        <div class="flight-meta">
          <span class="airline-badge"><i class="fas fa-building" aria-hidden="true"></i>${f.airline}</span>
          <span class="airline-badge"><i class="fas fa-plane" aria-hidden="true"></i>${f.aircraft}</span>
          <span class="airline-badge"><i class="fas fa-hashtag" aria-hidden="true"></i>${f.flight_number}</span>
          <span class="seats-badge ${seatClass}" aria-label="${seatLabel} disponibles">${seatLabel}</span>
        </div>
      </div>
      <div class="flight-action">
        <div class="flight-price">
          <div class="price-amount">${formatPrice(price)}</div>
          <div class="price-label">par personne · ${cabin === 'business' ? 'Business' : 'Économique'}</div>
          ${pax > 1 ? `<div class="price-label" style="font-weight:700;color:var(--color-text)">Total : ${formatPrice(total)}</div>` : ''}
        </div>
        <button class="btn btn-primary" onclick="selectFlight(${f.id})" aria-label="Réserver ce vol ${f.flight_number} pour ${formatPrice(total)}">
          <i class="fas fa-ticket-alt" aria-hidden="true"></i> Réserver
        </button>
      </div>
    </article>`;
  }).join('');
}

// ============================================================
// RÉSERVATION
// ============================================================
window.selectFlight = function (flightId) {
  const flight = State.allFlights.find(f => f.id === flightId);
  if (!flight) return;
  State.selectedFlight = flight;

  if (!State.token) {
    openAuthModal('login');
    showToast('Connectez-vous pour réserver.', 'info');
    return;
  }
  showBookingSection(flight);
};

function showBookingSection(flight) {
  showSection('booking-section');
  const cabin = State.searchParams.cabin_class || 'economy';
  const pax = State.searchParams.passengers || 1;
  const unitPrice = cabin === 'business' ? flight.price_business : flight.price_economy;

  // Infos vol dans le récapitulatif
  $('#booking-flight-info').innerHTML = `
    <div class="summary-route">
      <div class="summary-leg">
        <span class="code">${flight.origin_code}</span>
        <span class="time">${formatTime(flight.departure_at)}</span>
        <span style="color:var(--color-text-muted);font-size:.8rem">${flight.origin}</span>
      </div>
      <div class="summary-line"></div>
      <div class="summary-leg">
        <span class="code">${flight.destination_code}</span>
        <span class="time">${formatTime(flight.arrival_at)}</span>
        <span style="color:var(--color-text-muted);font-size:.8rem">${flight.destination}</span>
      </div>
    </div>
    <div class="summary-info"><i class="fas fa-calendar" aria-hidden="true"></i>${formatDate(flight.departure_at)}</div>
    <div class="summary-info"><i class="fas fa-clock" aria-hidden="true"></i>Durée : ${formatDuration(flight.duration_min)}</div>
    <div class="summary-info"><i class="fas fa-building" aria-hidden="true"></i>${flight.airline} · ${flight.aircraft}</div>
    <div class="summary-info"><i class="fas fa-hashtag" aria-hidden="true"></i>Vol ${flight.flight_number}</div>
  `;

  // Pré-remplir
  $('#booking-cabin').value = cabin;
  $('#booking-seats').value = pax;
  if (State.user) {
    $('#pax-email').value = State.user.email || '';
    const nameParts = (State.user.name || '').split(' ');
    $('#pax-firstname').value = nameParts[0] || '';
    $('#pax-lastname').value = nameParts.slice(1).join(' ') || '';
  }

  updatePriceBreakdown(unitPrice, pax, cabin);
}

function updatePriceBreakdown(unitPrice, seats, cabin) {
  const total = unitPrice * seats;
  $('#price-breakdown').innerHTML = `
    <div class="price-row"><span>Tarif unitaire (${cabin === 'business' ? 'Business' : 'Éco.'})</span><span>${formatPrice(unitPrice)}</span></div>
    <div class="price-row"><span>× ${seats} siège(s)</span><span>${formatPrice(unitPrice * seats)}</span></div>
    <div class="price-row"><span>Taxes et frais</span><span>Inclus</span></div>
    <div class="price-row total"><span>Total à payer</span><span>${formatPrice(total)}</span></div>
  `;
}

// Mise à jour prix dynamique lors du changement de cabin/sièges
function refreshBookingPrice() {
  if (!State.selectedFlight) return;
  const cabin = $('#booking-cabin').value;
  const seats = parseInt($('#booking-seats').value);
  const unitPrice = cabin === 'business' ? State.selectedFlight.price_business : State.selectedFlight.price_economy;
  updatePriceBreakdown(unitPrice, seats, cabin);
}
$('#booking-cabin').addEventListener('change', refreshBookingPrice);
$('#booking-seats').addEventListener('change', refreshBookingPrice);

// Soumission réservation
$('#booking-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!State.selectedFlight) return;

  clearErrors('err-firstname', 'err-lastname', 'err-email', 'err-consent');
  $('#booking-error').style.display = 'none';
  $('#booking-success').style.display = 'none';

  const firstName = $('#pax-firstname').value.trim();
  const lastName = $('#pax-lastname').value.trim();
  const email = $('#pax-email').value.trim();
  const passport = $('#pax-passport').value.trim();
  const nationality = $('#pax-nationality').value.trim();
  const cabin = $('#booking-cabin').value;
  const seats = parseInt($('#booking-seats').value);
  const consent = $('#booking-consent').checked;

  let valid = true;
  if (!firstName) { setFieldError('err-firstname', 'Prénom requis.'); valid = false; }
  if (!lastName) { setFieldError('err-lastname', 'Nom requis.'); valid = false; }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setFieldError('err-email', 'Email invalide.'); valid = false; }
  if (!consent) { setFieldError('err-consent', 'Consentement requis.'); valid = false; }
  if (!valid) return;

  const btn = $('#btn-confirm-booking');
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Confirmation en cours…';

  const payload = {
    flight_id: State.selectedFlight.id,
    cabin_class: cabin,
    passenger_first_name: firstName,
    passenger_last_name: lastName,
    passenger_email: email,
    passenger_passport: passport,
    passenger_nationality: nationality,
    seats_count: seats,
    consent: true
  };

  const { ok, data } = await api('POST', '/api/bookings', payload, true);

  btn.disabled = false;
  btn.innerHTML = '<i class="fas fa-lock" aria-hidden="true"></i> Confirmer la réservation';

  if (ok && data.booking) {
    showToast(`Réservation ${data.booking.reference} confirmée !`, 'success');
    $('#booking-form').reset();
    showConfirmation(data.booking);
  } else {
    const err = data.error || 'Une erreur est survenue.';
    $('#booking-error').textContent = err;
    $('#booking-error').style.display = '';
    if (data.fields) showErrors(data.fields);
    showToast(err, 'error');
  }
});

// ============================================================
// MES RÉSERVATIONS
// ============================================================
async function loadBookings() {
  showSection('my-bookings-section');
  $('#bookings-loading').style.display = '';
  $('#bookings-list').innerHTML = '';
  $('#no-bookings').style.display = 'none';

  const { ok, data } = await api('GET', '/api/bookings', null, true);
  $('#bookings-loading').style.display = 'none';

  if (!ok || !data.bookings?.length) {
    $('#no-bookings').style.display = '';
    return;
  }
  renderBookings(data.bookings);
}

function renderBookings(bookings) {
  $('#bookings-list').innerHTML = bookings.map(b => `
    <article class="booking-card ${b.status === 'cancelled' ? 'cancelled' : ''}" role="listitem" aria-label="Réservation ${b.reference}">
      <div>
        <div class="booking-ref">
          <button class="btn-ref-link" onclick="showBookingDetail('${b.reference}')" aria-label="Voir le détail de la réservation ${b.reference}">
            <i class="fas fa-ticket-alt" aria-hidden="true"></i> REF : ${b.reference}
          </button>
        </div>
        <div class="booking-route">${b.origin_code} <i class="fas fa-arrow-right" aria-hidden="true"></i> ${b.destination_code}</div>
        <div class="booking-detail"><i class="fas fa-plane" aria-hidden="true"></i>Vol ${b.flight_number} · ${b.airline}</div>
        <div class="booking-detail"><i class="fas fa-calendar" aria-hidden="true"></i>${formatDateTime(b.departure_at)}</div>
        <div class="booking-detail"><i class="fas fa-user" aria-hidden="true"></i>${b.passenger_first_name} ${b.passenger_last_name}</div>
        <div class="booking-detail"><i class="fas fa-chair" aria-hidden="true"></i>${b.seats_count} siège(s) · ${b.cabin_class === 'business' ? 'Business' : 'Économique'}</div>
        <div class="booking-detail"><i class="fas fa-clock" aria-hidden="true"></i>Réservé le ${formatDate2(b.created_at)}</div>
      </div>
      <div class="booking-actions-col">
        <div class="booking-price">${formatPrice(b.total_price)}</div>
        <span class="booking-status ${b.status === 'confirmed' ? 'status-confirmed' : 'status-cancelled'}" aria-label="Statut : ${b.status === 'confirmed' ? 'Confirmé' : 'Annulé'}">
          <i class="fas fa-${b.status === 'confirmed' ? 'check-circle' : 'times-circle'}" aria-hidden="true"></i>
          ${b.status === 'confirmed' ? 'Confirmé' : 'Annulé'}
        </span>
        <button class="btn btn-outline btn-sm" onclick="showBookingDetail('${b.reference}')" aria-label="Voir le détail de la réservation ${b.reference}">
          <i class="fas fa-eye" aria-hidden="true"></i> Voir
        </button>
        ${b.status === 'confirmed' ? `
          <button class="btn btn-outline btn-sm" onclick="cancelBooking('${b.reference}')" aria-label="Annuler la réservation ${b.reference}">
            <i class="fas fa-times" aria-hidden="true"></i> Annuler
          </button>` : ''}
      </div>
    </article>
  `).join('');
}

window.cancelBooking = function (reference) {
  openConfirmModal(
    `Voulez-vous vraiment annuler la réservation <strong>${reference}</strong> ? Cette action est irréversible.`,
    async () => {
      const { ok, data } = await api('DELETE', `/api/bookings/${reference}`, null, true);
      if (ok) {
        showToast(`Réservation ${reference} annulée.`, 'success');
        loadBookings();
      } else {
        showToast(data.error || 'Erreur lors de l\'annulation.', 'error');
      }
    }
  );
};

// ============================================================
// PROFIL
// ============================================================
async function loadProfile() {
  showSection('profile-section');
  const { ok, data } = await api('GET', '/api/auth/me', null, true);
  if (!ok) return;

  const u = data.user;
  const s = data.stats;
  $('#profile-info').innerHTML = `
    <h3>${u.name}</h3>
    <p>${u.email}</p>
    <p class="profile-since">Membre depuis le ${formatDate2(u.created_at)}</p>
  `;
  $('#stat-flights').textContent = s?.count ?? 0;
  $('#stat-amount').textContent = formatPrice(s?.total ?? 0);
}

// ============================================================
// DESTINATIONS POPULAIRES
// ============================================================
async function loadDestinations() {
  const grid = $('#destinations-grid');
  if (!grid) return;
  try {
    const { ok, data } = await api('GET', '/api/flights/destinations/popular');
    if (!ok || !data.destinations?.length) { grid.innerHTML = ''; return; }
    grid.innerHTML = data.destinations.map(d => `
      <button class="destination-card" role="listitem"
        aria-label="Rechercher des vols vers ${d.city}, ${d.country}"
        onclick="quickSearch('${d.code}', '${d.city}')">
        <span class="dest-emoji" aria-hidden="true">${d.emoji}</span>
        <span class="dest-city">${d.city}</span>
        <span class="dest-country">${d.country}</span>
        <span class="dest-code">${d.code}</span>
      </button>
    `).join('');
  } catch { grid.innerHTML = ''; }
}

window.quickSearch = function(code, city) {
  // Pré-remplit le formulaire de recherche et scroll dessus
  $('#destination').value = city;
  $('#origin').value = '';
  showSection('hero-section', 'features-section', 'destinations-section', 'search-section');
  setTimeout(() => {
    const searchSection = document.getElementById('search-section');
    if (searchSection) searchSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('#destination').focus();
  }, 100);
};

// ============================================================
// CONFIRMATION DE RÉSERVATION (page billet)
// ============================================================
function showConfirmation(booking) {
  // Remplir le billet
  $('#ticket-ref').textContent        = booking.reference;
  $('#ticket-origin-code').textContent  = booking.origin_code;
  $('#ticket-origin-city').textContent  = booking.origin;
  $('#ticket-dep-time').textContent   = formatTime(booking.departure_at);
  $('#ticket-dest-code').textContent    = booking.destination_code;
  $('#ticket-dest-city').textContent    = booking.destination;
  $('#ticket-arr-time').textContent   = formatTime(booking.arrival_at);
  $('#ticket-duration').textContent   = formatDuration(booking.duration_min);
  $('#ticket-passenger').textContent  = `${booking.passenger_first_name} ${booking.passenger_last_name}`;
  $('#ticket-date').textContent       = formatDate(booking.departure_at);
  $('#ticket-cabin').textContent      = booking.cabin_class === 'business' ? 'Business' : 'Économique';
  $('#ticket-seats').textContent      = `${booking.seats_count} siège(s)`;
  $('#ticket-airline').textContent    = booking.airline;
  $('#ticket-flight-number').textContent = booking.flight_number;
  $('#ticket-total').textContent      = formatPrice(booking.total_price);
  showSection('confirmation-section');
}

// ============================================================
// DÉTAIL D'UNE RÉSERVATION (depuis la liste)
// ============================================================
window.showBookingDetail = async function(reference) {
  showSection('booking-detail-section');
  const content = $('#booking-detail-content');
  content.innerHTML = '<div class="loading-state"><i class="fas fa-spinner fa-spin"></i><span>Chargement…</span></div>';

  const { ok, data } = await api('GET', `/api/bookings/${reference}`, null, true);
  if (!ok || !data.booking) {
    content.innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-circle"></i><h3>Réservation introuvable</h3></div>';
    return;
  }
  const b = data.booking;
  const statusClass = b.status === 'confirmed' ? 'status-confirmed' : 'status-cancelled';
  const statusLabel = b.status === 'confirmed' ? 'Confirmée' : 'Annulée';

  content.innerHTML = `
    <div class="ticket ticket-detail-view" role="region" aria-label="Billet de vol ${b.reference}">
      <div class="ticket-header">
        <span class="ticket-logo"><i class="fas fa-plane-departure" aria-hidden="true"></i> FlyNow</span>
        <span class="ticket-ref">${b.reference}</span>
      </div>
      <div class="ticket-route">
        <div class="ticket-point">
          <div class="ticket-code">${b.origin_code}</div>
          <div class="ticket-city">${b.origin}</div>
          <div class="ticket-time">${formatTime(b.departure_at)}</div>
        </div>
        <div class="ticket-middle">
          <div class="ticket-plane-line"><i class="fas fa-plane" aria-hidden="true"></i></div>
          <div class="ticket-duration">${formatDuration(b.duration_min)}</div>
        </div>
        <div class="ticket-point">
          <div class="ticket-code">${b.destination_code}</div>
          <div class="ticket-city">${b.destination}</div>
          <div class="ticket-time">${formatTime(b.arrival_at)}</div>
        </div>
      </div>
      <div class="ticket-tear" aria-hidden="true"></div>
      <div class="ticket-footer">
        <div class="ticket-detail">
          <span class="ticket-label">Passager</span>
          <span class="ticket-value">${b.passenger_first_name} ${b.passenger_last_name}</span>
        </div>
        <div class="ticket-detail">
          <span class="ticket-label">Email</span>
          <span class="ticket-value">${b.passenger_email}</span>
        </div>
        <div class="ticket-detail">
          <span class="ticket-label">Date de départ</span>
          <span class="ticket-value">${formatDateTime(b.departure_at)}</span>
        </div>
        <div class="ticket-detail">
          <span class="ticket-label">Date d'arrivée</span>
          <span class="ticket-value">${formatDateTime(b.arrival_at)}</span>
        </div>
        <div class="ticket-detail">
          <span class="ticket-label">Classe</span>
          <span class="ticket-value">${b.cabin_class === 'business' ? 'Business' : 'Économique'}</span>
        </div>
        <div class="ticket-detail">
          <span class="ticket-label">Sièges</span>
          <span class="ticket-value">${b.seats_count} siège(s)</span>
        </div>
        <div class="ticket-detail">
          <span class="ticket-label">Compagnie</span>
          <span class="ticket-value">${b.airline} · ${b.aircraft}</span>
        </div>
        <div class="ticket-detail">
          <span class="ticket-label">N° de vol</span>
          <span class="ticket-value">${b.flight_number}</span>
        </div>
        ${b.passenger_passport ? `<div class="ticket-detail"><span class="ticket-label">Passeport</span><span class="ticket-value">${b.passenger_passport}</span></div>` : ''}
        ${b.passenger_nationality ? `<div class="ticket-detail"><span class="ticket-label">Nationalité</span><span class="ticket-value">${b.passenger_nationality}</span></div>` : ''}
        <div class="ticket-detail">
          <span class="ticket-label">Réservé le</span>
          <span class="ticket-value">${formatDate2(b.created_at)}</span>
        </div>
        <div class="ticket-detail ticket-total">
          <span class="ticket-label">Total payé</span>
          <span class="ticket-value">${formatPrice(b.total_price)}</span>
        </div>
        <div class="ticket-detail">
          <span class="ticket-label">Statut</span>
          <span class="booking-status ${statusClass}">${statusLabel}</span>
        </div>
      </div>
    </div>
    <div class="detail-actions">
      <button class="btn btn-outline" onclick="window.print()" aria-label="Imprimer le billet">
        <i class="fas fa-print" aria-hidden="true"></i> Imprimer
      </button>
      ${b.status === 'confirmed' ? `
      <button class="btn btn-danger btn-sm" onclick="cancelBooking('${b.reference}')" aria-label="Annuler cette réservation">
        <i class="fas fa-times" aria-hidden="true"></i> Annuler la réservation
      </button>` : ''}
    </div>
  `;
};

// ============================================================
// PAGES LÉGALES
// ============================================================
const LEGAL_PAGES = {
  'mentions-legales': {
    title: 'Mentions légales',
    icon: 'fa-balance-scale',
    content: `
      <h2>Mentions légales</h2>
      <h3>Éditeur du site</h3>
      <p><strong>FlyNow</strong> — Projet pédagogique de fin d'études.<br>
      Adresse : 12 rue de l'Innovation, 75001 Paris, France.<br>
      Email : <a href="mailto:contact@flynow.fr">contact@flynow.fr</a></p>

      <h3>Hébergement</h3>
      <p>Le site est hébergé sur <strong>Cloudflare Pages</strong> (Cloudflare, Inc., 101 Townsend St, San Francisco, CA 94107, USA).</p>

      <h3>Propriété intellectuelle</h3>
      <p>L'ensemble des contenus présents sur ce site (textes, visuels, logo, code source) sont la propriété exclusive de FlyNow ou de ses auteurs. Toute reproduction sans autorisation est interdite.</p>

      <h3>Limitation de responsabilité</h3>
      <p>FlyNow est un projet pédagogique. Les vols et prix affichés sont fictifs et ne constituent pas des offres commerciales réelles. FlyNow ne saurait être tenu responsable de toute décision prise sur la base des informations présentées.</p>

      <h3>Droit applicable</h3>
      <p>Le présent site est soumis au droit français. Tout litige relatif à son utilisation sera soumis aux juridictions compétentes de Paris.</p>
    `
  },
  'cgu': {
    title: "Conditions Générales d'Utilisation",
    icon: 'fa-file-contract',
    content: `
      <h2>Conditions Générales d'Utilisation (CGU)</h2>
      <p><em>Dernière mise à jour : juin 2024</em></p>

      <h3>1. Objet</h3>
      <p>Les présentes CGU ont pour objet de définir les modalités et conditions d'utilisation du service FlyNow, plateforme de recherche et de réservation de vols en ligne.</p>

      <h3>2. Accès au service</h3>
      <p>L'accès au service est gratuit. La création d'un compte est nécessaire pour effectuer une réservation. L'utilisateur s'engage à fournir des informations exactes lors de son inscription.</p>

      <h3>3. Obligations de l'utilisateur</h3>
      <ul>
        <li>Ne pas utiliser le service à des fins frauduleuses ou illicites</li>
        <li>Ne pas tenter de porter atteinte au bon fonctionnement du site</li>
        <li>Maintenir la confidentialité de ses identifiants de connexion</li>
        <li>Notifier FlyNow de tout accès non autorisé à son compte</li>
      </ul>

      <h3>4. Réservations</h3>
      <p>Les réservations effectuées sur FlyNow sont soumises à disponibilité. Le prix affiché est définitif au moment de la confirmation. Toute annulation doit être effectuée depuis votre espace "Mes réservations".</p>

      <h3>5. Données personnelles</h3>
      <p>Le traitement de vos données est décrit dans notre <button class="btn-link-legal" onclick="showLegal('confidentialite')">Politique de confidentialité (RGPD)</button>.</p>

      <h3>6. Modification des CGU</h3>
      <p>FlyNow se réserve le droit de modifier les présentes CGU à tout moment. Les utilisateurs seront informés par email de toute modification substantielle.</p>
    `
  },
  'confidentialite': {
    title: 'Politique de confidentialité (RGPD)',
    icon: 'fa-user-shield',
    content: `
      <h2>Politique de confidentialité</h2>
      <p><em>Conformément au Règlement Général sur la Protection des Données (RGPD — UE 2016/679)</em></p>

      <h3>1. Responsable du traitement</h3>
      <p><strong>FlyNow</strong>, 12 rue de l'Innovation, 75001 Paris — <a href="mailto:dpo@flynow.fr">dpo@flynow.fr</a></p>

      <h3>2. Données collectées</h3>
      <ul>
        <li><strong>Compte :</strong> nom, adresse email, mot de passe haché (PBKDF2-SHA256)</li>
        <li><strong>Réservations :</strong> prénom, nom, email passager, numéro de passeport (optionnel), nationalité (optionnel)</li>
        <li><strong>Technique :</strong> cookies de session (JWT stocké en localStorage), logs d'accès anonymisés</li>
      </ul>

      <h3>3. Base légale</h3>
      <p>Les traitements sont fondés sur :</p>
      <ul>
        <li>L'exécution du contrat (réservation de vol — Art. 6.1.b)</li>
        <li>Le consentement explicite (cookies non essentiels — Art. 6.1.a)</li>
        <li>L'obligation légale (conservation des transactions — Art. 6.1.c)</li>
      </ul>

      <h3>4. Durée de conservation</h3>
      <ul>
        <li>Données de compte : jusqu'à suppression du compte</li>
        <li>Données de réservation : 3 ans après la date du vol</li>
        <li>Logs techniques : 12 mois</li>
      </ul>

      <h3>5. Vos droits (Art. 15 à 22 RGPD)</h3>
      <ul>
        <li><strong>Accès :</strong> consultez votre profil depuis "Mon compte"</li>
        <li><strong>Rectification :</strong> modifiez vos informations depuis votre compte</li>
        <li><strong>Effacement :</strong> supprimez votre compte via le bouton dédié dans "Mon compte"</li>
        <li><strong>Portabilité :</strong> contactez <a href="mailto:dpo@flynow.fr">dpo@flynow.fr</a></li>
        <li><strong>Opposition / Limitation :</strong> contactez notre DPO</li>
      </ul>

      <h3>6. Sécurité</h3>
      <p>Les mots de passe sont hachés avec PBKDF2-SHA256 (100 000 itérations). Les communications sont chiffrées via TLS 1.3. Les tokens d'authentification expirent après 7 jours.</p>

      <h3>7. Cookies</h3>
      <p>Nous utilisons uniquement un cookie de session (token JWT en localStorage) strictement nécessaire au fonctionnement du service. Aucun cookie publicitaire ni de tracking tiers n'est utilisé.</p>

      <h3>8. Réclamation</h3>
      <p>Vous pouvez introduire une réclamation auprès de la <strong>CNIL</strong> : <a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer">www.cnil.fr</a></p>
    `
  },
  'accessibilite': {
    title: 'Déclaration d\'accessibilité',
    icon: 'fa-universal-access',
    content: `
      <h2>Déclaration d'accessibilité</h2>
      <p><em>Conformément au Référentiel Général d'Amélioration de l'Accessibilité (RGAA 4.1)</em></p>

      <h3>État de conformité</h3>
      <p>FlyNow est en <strong>conformité partielle</strong> avec le RGAA 4.1. Les non-conformités et les dérogations sont listées ci-dessous.</p>

      <h3>Résultats des tests</h3>
      <ul>
        <li><strong>Navigation clavier :</strong> ✅ Entièrement navigable au clavier (focus-visible, tabindex cohérent)</li>
        <li><strong>Structure sémantique :</strong> ✅ Landmarks ARIA (banner, navigation, main, contentinfo), hiérarchie H1→H3 respectée</li>
        <li><strong>Formulaires :</strong> ✅ Labels associés, aria-required, aria-describedby, messages d'erreur role="alert"</li>
        <li><strong>Images :</strong> ✅ aria-hidden sur les icônes décoratives, alternatives textuelles sur les images informatives</li>
        <li><strong>Couleurs :</strong> ✅ Contraste minimum 4.5:1 en texte normal, support prefers-contrast: high</li>
        <li><strong>Mouvement :</strong> ✅ Support prefers-reduced-motion (animations désactivées)</li>
        <li><strong>Modales :</strong> ✅ role="dialog", aria-modal="true", piège du focus, fermeture Echap</li>
        <li><strong>Responsive :</strong> ✅ Mobile-first, reflow sans perte d'information jusqu'à 320px</li>
      </ul>

      <h3>Non-conformités connues</h3>
      <ul>
        <li>Les pages légales ne sont pas accessibles sans JavaScript (SPA)</li>
        <li>L'interface d'administration (/admin) n'est pas couverte par cette déclaration</li>
      </ul>

      <h3>Contact accessibilité</h3>
      <p>Pour signaler un problème d'accessibilité : <a href="mailto:a11y@flynow.fr">a11y@flynow.fr</a></p>
      <p>Délai de réponse : 5 jours ouvrés.</p>

      <h3>Voies de recours</h3>
      <p>Si vous constatez un défaut d'accessibilité vous empêchant d'accéder à un contenu ou à une fonctionnalité, vous pouvez contacter le <a href="https://www.defenseurdesdroits.fr" target="_blank" rel="noopener noreferrer">Défenseur des droits</a>.</p>
    `
  }
};

function showLegal(page) {
  const legal = LEGAL_PAGES[page];
  if (!legal) return;
  const content = $('#legal-content');
  content.innerHTML = `
    <div class="legal-page" role="article">
      <div class="legal-header">
        <i class="fas ${legal.icon} legal-icon" aria-hidden="true"></i>
        <h2 id="legal-title" class="legal-page-title">${legal.title}</h2>
      </div>
      <div class="legal-body">${legal.content}</div>
    </div>
  `;
  // Réactiver les liens inter-pages légales
  content.querySelectorAll('.btn-link-legal').forEach(btn => {
    btn.addEventListener('click', function() {
      const target = this.getAttribute('onclick').match(/showLegal\('([^']+)'\)/)?.[1];
      if (target) showLegal(target);
    });
  });
  showSection('legal-section');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

$('#btn-delete-account').addEventListener('click', () => {
  openConfirmModal(
    'Voulez-vous supprimer définitivement votre compte et toutes vos données ? Cette action est irréversible (RGPD).',
    async () => {
      const { ok, data } = await api('DELETE', '/api/auth/me', null, true);
      if (ok) {
        logout();
        showToast('Votre compte a été supprimé.', 'success');
      } else {
        showToast(data.error || 'Erreur lors de la suppression.', 'error');
      }
    }
  );
});

// ============================================================
// MODALE CONFIRMATION GÉNÉRIQUE
// ============================================================
let confirmCallback = null;

function openConfirmModal(message, onConfirm) {
  $('#confirm-message').innerHTML = message;
  confirmCallback = onConfirm;
  $('#confirm-modal').style.display = 'flex';
  document.body.style.overflow = 'hidden';
  setTimeout(() => $('#btn-confirm-ok').focus(), 100);
}
function closeConfirmModal() {
  $('#confirm-modal').style.display = 'none';
  document.body.style.overflow = '';
  confirmCallback = null;
}
$('#btn-confirm-cancel').addEventListener('click', closeConfirmModal);
$('#confirm-overlay').addEventListener('click', closeConfirmModal);
$('#btn-confirm-ok').addEventListener('click', async () => {
  closeConfirmModal();
  if (confirmCallback) await confirmCallback();
});

// ============================================================
// ÉVÉNEMENTS NAVIGATION
// ============================================================

// Logo → accueil
$('#logo-link').addEventListener('click', (e) => { e.preventDefault(); showHome(); });

// Bouton connexion
$('#btn-open-login').addEventListener('click', () => openAuthModal('login'));

// Fermer modale
$('#btn-close-modal').addEventListener('click', closeAuthModal);
$('#modal-overlay').addEventListener('click', closeAuthModal);

// Tabs modale
$('#tab-login').addEventListener('click', () => switchAuthTab('login'));
$('#tab-register').addEventListener('click', () => switchAuthTab('register'));

// Déconnexion
$('#btn-logout').addEventListener('click', logout);

// Mes réservations
$('#nav-bookings').addEventListener('click', (e) => {
  e.preventDefault();
  if (!State.token) { openAuthModal(); return; }
  loadBookings();
});

// Mon compte
$('#nav-profile').addEventListener('click', (e) => {
  e.preventDefault();
  if (!State.token) { openAuthModal(); return; }
  loadProfile();
});

// Retour résultats
$('#btn-back-results').addEventListener('click', () => showSection('results-section'));

// Aller vers recherche depuis mes réservations
$('#btn-go-search')?.addEventListener('click', () => showSection('search-section'));

// Hamburger mobile
const navToggle = $('#nav-toggle');
const navMenu = $('#nav-menu');
navToggle.addEventListener('click', () => {
  const open = navMenu.classList.toggle('open');
  navToggle.setAttribute('aria-expanded', open);
});
// Fermer menu mobile au clic sur lien
navMenu.querySelectorAll('a, button').forEach(el => {
  el.addEventListener('click', () => { navMenu.classList.remove('open'); navToggle.setAttribute('aria-expanded', 'false'); });
});

// Fermer modale avec Escape
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeAuthModal(); closeConfirmModal(); }
});

// Toggle afficher/masquer mot de passe
$$('.toggle-pw').forEach(btn => {
  btn.addEventListener('click', function () {
    const inputId = this.dataset.target;
    const input = document.getElementById(inputId);
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    this.innerHTML = `<i class="fas fa-${show ? 'eye-slash' : 'eye'}" aria-hidden="true"></i>`;
    this.setAttribute('aria-label', show ? 'Masquer le mot de passe' : 'Afficher le mot de passe');
  });
});

// ============================================================
// ÉVÉNEMENTS NOUVELLES SECTIONS
// ============================================================

// Résultats → retour au formulaire de recherche
document.getElementById('btn-back-search')?.addEventListener('click', () => {
  showSection('hero-section', 'features-section', 'destinations-section', 'search-section');
  setTimeout(() => {
    const s = document.getElementById('search-section');
    if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 100);
});

// Résultats → relancer en mode dates flexibles ±3j
document.getElementById('btn-try-flexible')?.addEventListener('click', () => {
  State.searchParams.flexible = true;
  $('#search-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
});

// Confirmation → boutons d'action
document.getElementById('btn-print-ticket')?.addEventListener('click', () => window.print());
document.getElementById('btn-go-bookings')?.addEventListener('click', () => {
  if (!State.token) { openAuthModal(); return; }
  loadBookings();
});
document.getElementById('btn-new-search')?.addEventListener('click', () => {
  State.searchParams.flexible = false;
  showSection('hero-section', 'features-section', 'destinations-section', 'search-section');
});

// Détail réservation → retour à la liste
document.getElementById('btn-back-bookings')?.addEventListener('click', () => {
  if (!State.token) { openAuthModal(); return; }
  loadBookings();
});

// Section légale → retour accueil
document.getElementById('btn-back-legal')?.addEventListener('click', () => showHome());

// Footer : liens légaux
document.getElementById('link-mentions-footer')?.addEventListener('click', (e) => { e.preventDefault(); showLegal('mentions-legales'); });
document.getElementById('link-cgu')?.addEventListener('click', (e) => { e.preventDefault(); showLegal('cgu'); });
document.getElementById('link-rgpd')?.addEventListener('click', (e) => { e.preventDefault(); showLegal('confidentialite'); });
document.getElementById('link-a11y')?.addEventListener('click', (e) => { e.preventDefault(); showLegal('accessibilite'); });
document.getElementById('link-mentions')?.addEventListener('click', (e) => { e.preventDefault(); showLegal('mentions-legales'); });

// ============================================================
// BANDEAU COOKIES RGPD
// ============================================================
(function initCookies() {
  const banner = $('#cookie-banner');
  if (!localStorage.getItem('fn_cookies')) {
    banner.style.display = '';
  }
  $('#btn-accept-cookies').addEventListener('click', () => {
    localStorage.setItem('fn_cookies', 'accepted');
    banner.style.display = 'none';
  });
  $('#btn-refuse-cookies').addEventListener('click', () => {
    localStorage.setItem('fn_cookies', 'refused');
    banner.style.display = 'none';
  });
})();

// ============================================================
// ANIMATION HERO — CANVAS PARTICULES AVIONS
// ============================================================
function initHeroCanvas() {
  const canvas = document.getElementById('hero-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  function resize() {
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  // Étoiles de fond + avions animés
  const stars = Array.from({ length: 120 }, () => ({
    x: Math.random(), y: Math.random(),
    r: Math.random() * 1.5 + 0.3,
    a: Math.random() * 0.6 + 0.2,
    speed: Math.random() * 0.0002 + 0.00005
  }));

  const planes = Array.from({ length: 5 }, () => ({
    x: Math.random(),
    y: Math.random() * 0.7 + 0.05,
    speed: Math.random() * 0.00015 + 0.00008,
    size: Math.random() * 10 + 8,
    trail: []
  }));

  let raf;
  function draw() {
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Étoiles
    stars.forEach(s => {
      s.y -= s.speed;
      if (s.y < 0) s.y = 1;
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${s.a})`;
      ctx.fill();
    });

    // Avions
    planes.forEach(p => {
      p.x += p.speed;
      if (p.x > 1.05) { p.x = -0.05; p.trail = []; }
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 30) p.trail.shift();

      // Traîné (contrail)
      if (p.trail.length > 1) {
        for (let i = 1; i < p.trail.length; i++) {
          const alpha = (i / p.trail.length) * 0.25;
          ctx.beginPath();
          ctx.moveTo(p.trail[i-1].x * W, p.trail[i-1].y * H);
          ctx.lineTo(p.trail[i].x * W, p.trail[i].y * H);
          ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      // Icône avion (Unicode ✈)
      ctx.save();
      ctx.translate(p.x * W, p.y * H);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = `${p.size}px serif`;
      ctx.fillText('✈', 0, 0);
      ctx.restore();
    });

    raf = requestAnimationFrame(draw);
  }
  draw();

  // Arrêter l'animation si la section n'est plus visible (perf)
  const observer = new IntersectionObserver(entries => {
    if (!entries[0].isIntersecting) { cancelAnimationFrame(raf); }
    else { draw(); }
  }, { threshold: 0.1 });
  observer.observe(canvas.closest('.hero') || canvas);
}

// ============================================================
// TAGLINES ROTATIFS DANS LE HERO
// ============================================================
const TAGLINES = [
  'Votre prochain vol,',
  'Vos vacances de rêve,',
  'Votre escapade weekend,',
  'Votre aventure ultime,',
];
function initTaglineRotation() {
  const el = document.getElementById('hero-tagline');
  if (!el) return;
  let idx = 0;
  setInterval(() => {
    idx = (idx + 1) % TAGLINES.length;
    el.style.opacity = '0';
    el.style.transform = 'translateY(-8px)';
    setTimeout(() => {
      el.textContent = TAGLINES[idx];
      el.style.opacity = '1';
      el.style.transform = 'translateY(0)';
    }, 300);
  }, 3500);
}

// ============================================================
// BARRE DE RECHERCHE RAPIDE DANS LE HERO (hqs)
// ============================================================
function initHeroQuickSearch() {
  const btnSwap = document.getElementById('hqs-btn-swap');
  const fromIn = document.getElementById('hqs-from');
  const toIn = document.getElementById('hqs-to');
  const submit = document.getElementById('hqs-submit');

  btnSwap?.addEventListener('click', () => {
    [fromIn.value, toIn.value] = [toIn.value, fromIn.value];
  });

  submit?.addEventListener('click', () => {
    const from = fromIn?.value.trim();
    const to = toIn?.value.trim();
    // Copier dans le formulaire principal et déclencher la recherche
    const originInput = document.getElementById('origin');
    const destInput = document.getElementById('destination');
    if (originInput) originInput.value = from || '';
    if (destInput) destInput.value = to || '';
    // Scroller vers le formulaire complet
    const searchSection = document.getElementById('search-section');
    if (searchSection) {
      searchSection.style.display = '';
      searchSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (from && to) {
      // Soumettre automatiquement après 400ms (laisse le scroll se faire)
      setTimeout(() => {
        document.getElementById('search-form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      }, 500);
    }
  });

  // Entrée sur le champ → soumettre aussi
  [fromIn, toIn].forEach(input => {
    input?.addEventListener('keydown', e => { if (e.key === 'Enter') submit?.click(); });
  });
}

// ============================================================
// BOUTON EXPLORER → scroll vers destinations
// ============================================================
document.getElementById('hero-cta-explore')?.addEventListener('click', () => {
  const dest = document.getElementById('destinations-section');
  if (dest) dest.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

// ============================================================
// OFFRES DU MOMENT — 3 vols bon marché + countdown
// ============================================================
const DEALS_ROUTES = [
  { origin: 'CDG', destination: 'BCN', label: 'Paris → Barcelone' },
  { origin: 'CDG', destination: 'LHR', label: 'Paris → Londres' },
  { origin: 'ORY', destination: 'NCE', label: 'Paris Orly → Nice' },
  { origin: 'CDG', destination: 'LIS', label: 'Paris → Lisbonne' },
  { origin: 'BVA', destination: 'MAD', label: 'Beauvais → Madrid' },
];

async function loadDeals() {
  const grid = document.getElementById('deals-grid');
  if (!grid) return;

  // Choisir 3 routes aléatoirement
  const routes = [...DEALS_ROUTES].sort(() => Math.random() - 0.5).slice(0, 3);

  const EMOJIS = { BCN: '🏖️', LHR: '🎡', NCE: '🌊', LIS: '🍊', MAD: '💃', CDG: '🗼', ORY: '✈️', BVA: '🌿' };
  const PHOTOS = {
    BCN: 'https://images.unsplash.com/photo-1539037116277-4db20889f2d4?w=400&q=80',
    LHR: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=400&q=80',
    NCE: 'https://images.unsplash.com/photo-1533929736458-ca588d08c8be?w=400&q=80',
    LIS: 'https://images.unsplash.com/photo-1585208798174-6cedd86e019a?w=400&q=80',
    MAD: 'https://images.unsplash.com/photo-1539037116277-4db20889f2d4?w=400&q=80',
    DXB: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=400&q=80',
    JFK: 'https://images.unsplash.com/photo-1485871981521-5b1fd3805eee?w=400&q=80',
    NRT: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=400&q=80',
  };

  // Chercher les vols pour chaque route
  const today = new Date().toISOString().split('T')[0];
  const dealCards = await Promise.all(routes.map(async r => {
    try {
      const params = new URLSearchParams({ origin: r.origin, destination: r.destination, date: today, flexible: '1' });
      const res = await fetch(`/api/flights/search?${params}`);
      const data = await res.json();
      const cheapest = data.flights?.sort((a, b) => a.price_economy - b.price_economy)[0];
      return cheapest ? { ...cheapest, label: r.label } : null;
    } catch { return null; }
  }));

  const validDeals = dealCards.filter(Boolean);

  if (!validDeals.length) {
    grid.innerHTML = '<p class="text-muted" style="grid-column:1/-1;text-align:center">Offres en cours de chargement…</p>';
    return;
  }

  grid.innerHTML = validDeals.map((f, i) => {
    const photo = PHOTOS[f.destination_code] || 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?w=400&q=80';
    const savings = Math.round(f.price_economy * 0.28); // fausse réduction -28%
    const oldPrice = Math.round(f.price_economy + savings);
    const emoji = EMOJIS[f.destination_code] || '🌍';
    return `
    <article class="deal-card" role="listitem" style="animation-delay:${i * 0.12}s">
      <div class="deal-photo" style="background-image:url('${photo}')" aria-hidden="true">
        <span class="deal-badge">-${Math.round(savings / oldPrice * 100)}%</span>
      </div>
      <div class="deal-body">
        <div class="deal-emoji" aria-hidden="true">${emoji}</div>
        <h3 class="deal-route">${f.label || (f.origin_code + ' → ' + f.destination_code)}</h3>
        <div class="deal-airline"><i class="fas fa-building" aria-hidden="true"></i>${f.airline}</div>
        <div class="deal-prices">
          <span class="deal-old-price">${formatPrice(oldPrice)}</span>
          <span class="deal-new-price">${formatPrice(f.price_economy)}</span>
        </div>
        <button class="btn btn-primary btn-sm deal-btn"
                onclick="quickDealSearch('${f.origin_code}','${f.destination_code}','${f.departure_at?.split('T')[0]}')"
                aria-label="Réserver le vol ${f.origin_code} vers ${f.destination_code} à ${formatPrice(f.price_economy)}">
          <i class="fas fa-ticket-alt" aria-hidden="true"></i> Saisir l'offre
        </button>
      </div>
    </article>`;
  }).join('');
}

window.quickDealSearch = function(origin, destination, date) {
  const originInput = document.getElementById('origin');
  const destInput = document.getElementById('destination');
  const dateInput = document.getElementById('departure-date');
  if (originInput) originInput.value = origin;
  if (destInput) destInput.value = destination;
  if (dateInput && date) dateInput.value = date;
  // Remonter la search-section et soumettre
  const searchSection = document.getElementById('search-section');
  if (searchSection) {
    showSection(...HOME_SECTIONS);
    setTimeout(() => {
      searchSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(() => document.getElementById('search-form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })), 400);
    }, 150);
  }
};

// Compte à rebours "fin des offres" — expire à minuit
function initDealsCountdown() {
  const el = document.getElementById('deals-countdown');
  if (!el) return;
  function tick() {
    const now = new Date();
    const midnight = new Date();
    midnight.setHours(23, 59, 59, 999);
    const diff = midnight - now;
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    el.textContent = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  }
  tick();
  setInterval(tick, 1000);
}

// ============================================================
// DESTINATIONS POPULAIRES — version enrichie avec prix min
// ============================================================
const DEST_PHOTOS = {
  NCE: 'https://images.unsplash.com/photo-1533929736458-ca588d08c8be?w=600&q=80',
  LHR: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=600&q=80',
  BCN: 'https://images.unsplash.com/photo-1539037116277-4db20889f2d4?w=600&q=80',
  MAD: 'https://images.unsplash.com/photo-1558642891-54be180ea339?w=600&q=80',
  LIS: 'https://images.unsplash.com/photo-1585208798174-6cedd86e019a?w=600&q=80',
  FCO: 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=600&q=80',
  RAK: 'https://images.unsplash.com/photo-1597212618440-806262de4f6b?w=600&q=80',
  DXB: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=600&q=80',
  JFK: 'https://images.unsplash.com/photo-1485871981521-5b1fd3805eee?w=600&q=80',
  NRT: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=600&q=80',
  AMS: 'https://images.unsplash.com/photo-1512470876302-972faa2aa9a4?w=600&q=80',
  CDG: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=600&q=80',
};

async function loadDestinations() {
  const grid = document.getElementById('destinations-grid');
  if (!grid) return;
  try {
    const { ok, data } = await api('GET', '/api/flights/destinations/popular');
    if (!ok || !data.destinations?.length) { grid.innerHTML = ''; return; }

    // Fetch prix min pour chaque destination
    const today = new Date().toISOString().split('T')[0];
    const withPrices = await Promise.all(data.destinations.map(async d => {
      try {
        const params = new URLSearchParams({ destination: d.code, date: today, flexible: '1', origin: 'CDG' });
        const res = await fetch(`/api/flights/search?${params}`);
        const fd = await res.json();
        const minPrice = fd.meta?.price_min ?? null;
        return { ...d, minPrice };
      } catch { return d; }
    }));

    renderDestinations(withPrices);
  } catch { grid.innerHTML = ''; }
}

function renderDestinations(destinations) {
  const grid = document.getElementById('destinations-grid');
  if (!grid) return;
  grid.innerHTML = destinations.map((d, i) => {
    const photo = DEST_PHOTOS[d.code] || `https://images.unsplash.com/photo-1436491865332-7a61a109cc05?w=600&q=80`;
    return `
    <button class="destination-card" role="listitem"
      aria-label="Rechercher des vols vers ${d.city}, ${d.country}${d.minPrice ? ' à partir de ' + formatPrice(d.minPrice) : ''}"
      onclick="quickSearch('${d.code}', '${d.city}')"
      style="animation-delay:${i * 0.07}s">
      <div class="dest-photo" style="background-image:url('${photo}')" aria-hidden="true">
        <div class="dest-photo-overlay"></div>
      </div>
      <div class="dest-info">
        <span class="dest-emoji" aria-hidden="true">${d.emoji}</span>
        <span class="dest-city">${d.city}</span>
        <span class="dest-country">${d.country}</span>
        ${d.minPrice ? `<span class="dest-price">À partir de <strong>${formatPrice(d.minPrice)}</strong></span>` : ''}
      </div>
      <div class="dest-hover-cta" aria-hidden="true">
        <i class="fas fa-search"></i> Voir les vols
      </div>
    </button>`;
  }).join('');
}

// Bouton "Autres destinations" — mélange les cartes visuellement
document.getElementById('btn-shuffle-dest')?.addEventListener('click', () => {
  const grid = document.getElementById('destinations-grid');
  if (!grid) return;
  const cards = [...grid.querySelectorAll('.destination-card')];
  cards.sort(() => Math.random() - 0.5).forEach(c => grid.appendChild(c));
  // Petite animation
  cards.forEach(c => {
    c.style.animation = 'none';
    c.offsetHeight; // reflow
    c.style.animation = '';
  });
});

// ============================================================
// SCROLL-REVEAL — animation d'entrée des sections
// ============================================================
function initScrollReveal() {
  const revealEls = document.querySelectorAll('.reveal');
  if (!revealEls.length) return;

  // Réinitialiser les classes
  revealEls.forEach(el => el.classList.remove('revealed'));

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('revealed');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });

  revealEls.forEach(el => observer.observe(el));
}

// ============================================================
// NAV "Rechercher" → scroll vers search-section
// ============================================================
document.getElementById('nav-search')?.addEventListener('click', (e) => {
  e.preventDefault();
  // Si on n'est pas sur la home, y revenir
  showSection(...HOME_SECTIONS);
  setTimeout(() => {
    const s = document.getElementById('search-section');
    if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 150);
});

// ============================================================
// INITIALISATION
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  // Année dans le footer
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // Mise à jour nav selon l'état d'authentification
  updateNavForAuth();

  // Afficher la page d'accueil
  showHome();

  // Charger les destinations populaires
  loadDestinations();

  // Nouvelles features d'engagement
  initHeroCanvas();
  initTaglineRotation();
  initHeroQuickSearch();
  loadDeals();
  initDealsCountdown();
  initScrollReveal();

  console.log('[FlyNow] Application initialisée. API: /api/auth | /api/flights | /api/bookings');
});
