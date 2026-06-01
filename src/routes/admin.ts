import { Hono } from 'hono'

type Bindings = { DB: D1Database }

const admin = new Hono<{ Bindings: Bindings }>()

// ============================================================
// API JSON pour les données (utilisée par l'interface admin)
// ============================================================

// GET /admin/api/tables — liste des tables
admin.get('/api/tables', async (c) => {
  const result = await c.env.DB.prepare(
    `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name NOT LIKE 'd1_%' ORDER BY name`
  ).all()
  return c.json({ tables: result.results })
})

// GET /admin/api/table/:name — données d'une table
admin.get('/api/table/:name', async (c) => {
  const name = c.req.param('name').replace(/[^a-zA-Z0-9_]/g, '')
  const page = parseInt(c.req.query('page') || '1')
  const limit = parseInt(c.req.query('limit') || '20')
  const offset = (page - 1) * limit

  try {
    // Colonnes
    const pragma = await c.env.DB.prepare(`PRAGMA table_info(${name})`).all()
    // Données paginées
    const rows = await c.env.DB.prepare(`SELECT * FROM ${name} LIMIT ? OFFSET ?`).bind(limit, offset).all()
    // Nombre total
    const total = await c.env.DB.prepare(`SELECT COUNT(*) as count FROM ${name}`).first<{ count: number }>()

    return c.json({
      table: name,
      columns: pragma.results,
      rows: rows.results,
      total: total?.count ?? 0,
      page,
      limit,
      pages: Math.ceil((total?.count ?? 0) / limit)
    })
  } catch (e: any) {
    return c.json({ error: e.message }, 400)
  }
})

// GET /admin/api/stats — statistiques globales
admin.get('/api/stats', async (c) => {
  const [users, flights, bookings, revenue, confirmed, cancelled] = await Promise.all([
    c.env.DB.prepare('SELECT COUNT(*) as count FROM users').first<{ count: number }>(),
    c.env.DB.prepare('SELECT COUNT(*) as count FROM flights').first<{ count: number }>(),
    c.env.DB.prepare('SELECT COUNT(*) as count FROM bookings').first<{ count: number }>(),
    c.env.DB.prepare("SELECT COALESCE(SUM(total_price),0) as total FROM bookings WHERE status='confirmed'").first<{ total: number }>(),
    c.env.DB.prepare("SELECT COUNT(*) as count FROM bookings WHERE status='confirmed'").first<{ count: number }>(),
    c.env.DB.prepare("SELECT COUNT(*) as count FROM bookings WHERE status='cancelled'").first<{ count: number }>(),
  ])

  const topDestinations = await c.env.DB.prepare(`
    SELECT f.destination_code, f.destination, COUNT(b.id) as count
    FROM bookings b JOIN flights f ON b.flight_id = f.id
    WHERE b.status = 'confirmed'
    GROUP BY f.destination_code ORDER BY count DESC LIMIT 5
  `).all()

  const topAirlines = await c.env.DB.prepare(`
    SELECT f.airline, COUNT(b.id) as count
    FROM bookings b JOIN flights f ON b.flight_id = f.id
    GROUP BY f.airline ORDER BY count DESC LIMIT 5
  `).all()

  return c.json({
    users: users?.count ?? 0,
    flights: flights?.count ?? 0,
    bookings: bookings?.count ?? 0,
    revenue: revenue?.total ?? 0,
    confirmed: confirmed?.count ?? 0,
    cancelled: cancelled?.count ?? 0,
    topDestinations: topDestinations.results,
    topAirlines: topAirlines.results
  })
})

// POST /admin/api/query — requête SQL personnalisée (SELECT uniquement)
admin.post('/api/query', async (c) => {
  const body = await c.req.json().catch(() => null)
  if (!body?.sql) return c.json({ error: 'Requête SQL requise.' }, 400)

  const sql = body.sql.trim()
  // Sécurité : uniquement SELECT
  if (!/^SELECT\s/i.test(sql)) {
    return c.json({ error: 'Seules les requêtes SELECT sont autorisées dans cette interface.' }, 403)
  }

  try {
    const result = await c.env.DB.prepare(sql).all()
    return c.json({
      rows: result.results,
      count: result.results.length,
      duration: result.meta?.duration
    })
  } catch (e: any) {
    return c.json({ error: e.message }, 400)
  }
})

// ============================================================
// PAGE HTML de l'interface admin
// ============================================================
admin.get('/', async (c) => {
  // BASE sera résolu côté client via window.location.origin
  const BASE = '__ORIGIN__'
  return c.html(`<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>FlyNow – Explorateur de base de données</title>
  <meta name="robots" content="noindex, nofollow" />
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" />
  <style>
    :root {
      --primary: #1a56db;
      --primary-light: #e8f0fe;
      --secondary: #ff6b35;
      --success: #16a34a;
      --danger: #dc2626;
      --warning: #d97706;
      --bg: #f1f5f9;
      --surface: #ffffff;
      --border: #e2e8f0;
      --text: #1e293b;
      --muted: #64748b;
      --radius: 10px;
      --shadow: 0 2px 12px rgba(0,0,0,.08);
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { height: 100%; font-family: 'Segoe UI', system-ui, sans-serif; background: var(--bg); color: var(--text); font-size: 14px; }
    body { display: flex; flex-direction: column; }

    /* ---- HEADER ---- */
    .app-header {
      background: var(--primary);
      color: #fff;
      padding: .75rem 1.5rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      box-shadow: 0 2px 8px rgba(0,0,0,.2);
      flex-shrink: 0;
    }
    .app-header h1 { font-size: 1.1rem; display: flex; align-items: center; gap: .5rem; }
    .app-header h1 i { color: #fbbf24; }
    .app-header a { color: rgba(255,255,255,.8); text-decoration: none; font-size: .85rem; }
    .app-header a:hover { color: #fff; }
    .header-right { display: flex; align-items: center; gap: 1rem; }
    .db-badge { background: rgba(255,255,255,.15); padding: .3rem .75rem; border-radius: 20px; font-size: .8rem; }

    /* ---- LAYOUT ---- */
    .app-body { display: flex; flex: 1; overflow: hidden; }

    /* ---- SIDEBAR ---- */
    .sidebar {
      width: 220px;
      background: var(--surface);
      border-right: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      overflow-y: auto;
      flex-shrink: 0;
    }
    .sidebar-section { padding: .75rem 1rem .25rem; font-size: .7rem; font-weight: 700; text-transform: uppercase; letter-spacing: .8px; color: var(--muted); }
    .table-btn {
      width: 100%;
      background: none;
      border: none;
      padding: .55rem 1rem;
      text-align: left;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: .6rem;
      font-size: .875rem;
      color: var(--text);
      border-left: 3px solid transparent;
      transition: all .15s;
    }
    .table-btn:hover { background: var(--bg); }
    .table-btn.active { background: var(--primary-light); color: var(--primary); border-left-color: var(--primary); font-weight: 600; }
    .table-btn i { width: 16px; text-align: center; font-size: .85rem; }
    .table-count { margin-left: auto; background: var(--bg); border-radius: 20px; padding: .1rem .5rem; font-size: .75rem; color: var(--muted); }

    .sidebar-divider { height: 1px; background: var(--border); margin: .5rem 0; }

    /* ---- MAIN ---- */
    .main-content { flex: 1; display: flex; flex-direction: column; overflow: hidden; }

    /* ---- TABS ---- */
    .view-tabs {
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: 0 1.5rem;
      display: flex;
      gap: 0;
      flex-shrink: 0;
    }
    .view-tab {
      background: none;
      border: none;
      padding: .75rem 1.25rem;
      font-size: .875rem;
      font-weight: 600;
      color: var(--muted);
      cursor: pointer;
      border-bottom: 3px solid transparent;
      margin-bottom: -1px;
      display: flex;
      align-items: center;
      gap: .4rem;
      transition: all .15s;
    }
    .view-tab.active { color: var(--primary); border-bottom-color: var(--primary); }
    .view-tab:hover { color: var(--text); }

    /* ---- CONTENT AREA ---- */
    .content-area { flex: 1; overflow-y: auto; padding: 1.5rem; }

    /* ---- STATS DASHBOARD ---- */
    .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 1rem; margin-bottom: 1.5rem; }
    .stat-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 1.25rem;
      display: flex;
      align-items: center;
      gap: 1rem;
      box-shadow: var(--shadow);
    }
    .stat-icon { width: 44px; height: 44px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-size: 1.2rem; flex-shrink: 0; }
    .stat-icon.blue { background: #dbeafe; color: var(--primary); }
    .stat-icon.green { background: #dcfce7; color: var(--success); }
    .stat-icon.orange { background: #fff7ed; color: var(--secondary); }
    .stat-icon.purple { background: #f3e8ff; color: #7c3aed; }
    .stat-icon.yellow { background: #fefce8; color: var(--warning); }
    .stat-icon.red { background: #fef2f2; color: var(--danger); }
    .stat-value { font-size: 1.6rem; font-weight: 800; line-height: 1; }
    .stat-label { font-size: .78rem; color: var(--muted); margin-top: .2rem; }

    .section-title { font-size: 1rem; font-weight: 700; margin-bottom: 1rem; color: var(--text); display: flex; align-items: center; gap: .5rem; }
    .section-title i { color: var(--primary); }

    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; margin-bottom: 1.5rem; }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 1.25rem; box-shadow: var(--shadow); }

    /* Listes de stats */
    .rank-list { list-style: none; }
    .rank-item { display: flex; align-items: center; gap: .75rem; padding: .5rem 0; border-bottom: 1px solid var(--border); }
    .rank-item:last-child { border-bottom: none; }
    .rank-num { width: 22px; height: 22px; border-radius: 50%; background: var(--primary-light); color: var(--primary); font-size: .75rem; font-weight: 800; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .rank-name { flex: 1; font-weight: 500; }
    .rank-code { font-size: .75rem; color: var(--muted); }
    .rank-count { font-weight: 700; color: var(--primary); font-size: .9rem; }
    .bar-wrap { flex: 1; height: 6px; background: var(--bg); border-radius: 3px; overflow: hidden; }
    .bar-fill { height: 100%; background: var(--primary); border-radius: 3px; transition: width .6s ease; }

    /* ---- TABLE VUE ---- */
    .table-toolbar {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: .75rem 1rem;
      display: flex;
      align-items: center;
      gap: .75rem;
      margin-bottom: 1rem;
      flex-wrap: wrap;
      box-shadow: var(--shadow);
    }
    .table-title { font-size: 1rem; font-weight: 700; display: flex; align-items: center; gap: .5rem; }
    .table-title i { color: var(--primary); }
    .badge { padding: .2rem .6rem; border-radius: 20px; font-size: .75rem; font-weight: 700; }
    .badge-blue { background: var(--primary-light); color: var(--primary); }
    .badge-green { background: #dcfce7; color: var(--success); }
    .badge-orange { background: #fff7ed; color: var(--secondary); }
    .search-input {
      margin-left: auto;
      padding: .4rem .8rem;
      border: 1px solid var(--border);
      border-radius: 6px;
      font-size: .85rem;
      width: 200px;
      outline: none;
    }
    .search-input:focus { border-color: var(--primary); box-shadow: 0 0 0 3px rgba(26,86,219,.1); }

    .table-wrap { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden; box-shadow: var(--shadow); }
    table { width: 100%; border-collapse: collapse; font-size: .825rem; }
    thead { background: #f8fafc; position: sticky; top: 0; z-index: 1; }
    thead th {
      padding: .65rem .85rem;
      text-align: left;
      font-weight: 700;
      font-size: .75rem;
      text-transform: uppercase;
      letter-spacing: .5px;
      color: var(--muted);
      border-bottom: 2px solid var(--border);
      white-space: nowrap;
      cursor: pointer;
      user-select: none;
    }
    thead th:hover { color: var(--primary); background: var(--primary-light); }
    thead th.sorted { color: var(--primary); }
    thead th.sorted::after { content: ' ↑'; }
    thead th.sorted.desc::after { content: ' ↓'; }
    tbody tr { border-bottom: 1px solid var(--border); transition: background .1s; }
    tbody tr:last-child { border-bottom: none; }
    tbody tr:hover { background: #f8fafc; }
    td { padding: .6rem .85rem; max-width: 300px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; vertical-align: middle; }
    td.null-cell { color: #94a3b8; font-style: italic; font-size: .78rem; }

    /* Colorisation des colonnes spéciales */
    .cell-id { font-weight: 700; color: var(--muted); font-size: .78rem; }
    .cell-email { color: var(--primary); }
    .cell-status-confirmed { color: var(--success); font-weight: 700; }
    .cell-status-cancelled { color: var(--danger); font-weight: 700; }
    .cell-status-scheduled { color: var(--primary); font-weight: 700; }
    .cell-price { font-weight: 700; color: #7c3aed; }
    .cell-ref { font-family: monospace; font-size: .8rem; background: var(--bg); padding: .15rem .4rem; border-radius: 4px; }
    .cell-hash { font-family: monospace; font-size: .7rem; color: var(--muted); }
    .cell-bool-true { color: var(--success); font-weight: 700; }
    .cell-bool-false { color: var(--danger); }
    .cell-date { color: var(--muted); font-size: .8rem; }
    .cell-code { font-family: monospace; font-weight: 700; background: var(--primary-light); color: var(--primary); padding: .1rem .4rem; border-radius: 4px; font-size: .8rem; }

    /* ---- PAGINATION ---- */
    .pagination { display: flex; align-items: center; gap: .5rem; margin-top: 1rem; justify-content: space-between; }
    .pagination-info { font-size: .8rem; color: var(--muted); }
    .pagination-btns { display: flex; gap: .25rem; }
    .pg-btn { padding: .35rem .7rem; border: 1px solid var(--border); background: var(--surface); border-radius: 6px; font-size: .8rem; cursor: pointer; transition: all .15s; }
    .pg-btn:hover:not(:disabled) { background: var(--primary-light); border-color: var(--primary); color: var(--primary); }
    .pg-btn:disabled { opacity: .4; cursor: not-allowed; }
    .pg-btn.active { background: var(--primary); color: #fff; border-color: var(--primary); }

    /* ---- SCHEMA VUE ---- */
    .schema-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 1.5rem; }
    .schema-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden; box-shadow: var(--shadow); }
    .schema-header { background: var(--primary); color: #fff; padding: .75rem 1rem; display: flex; align-items: center; justify-content: space-between; }
    .schema-header h3 { font-size: .9rem; display: flex; align-items: center; gap: .5rem; }
    .schema-body { padding: 0; }
    .schema-col { display: grid; grid-template-columns: auto 1fr auto auto; gap: .5rem; padding: .5rem 1rem; border-bottom: 1px solid var(--border); align-items: center; font-size: .8rem; }
    .schema-col:last-child { border-bottom: none; }
    .schema-col:hover { background: #f8fafc; }
    .col-name { font-weight: 600; }
    .col-pk { color: #f59e0b; font-size: .7rem; }
    .col-type { background: var(--bg); padding: .1rem .4rem; border-radius: 4px; font-family: monospace; font-size: .72rem; color: #7c3aed; }
    .col-nn { font-size: .7rem; padding: .1rem .35rem; border-radius: 4px; }
    .col-nn-yes { background: #fef2f2; color: var(--danger); }
    .col-nn-no { background: #f0fdf4; color: var(--success); }

    /* ---- QUERY VUE ---- */
    .query-area {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      overflow: hidden;
      box-shadow: var(--shadow);
      margin-bottom: 1rem;
    }
    .query-header { background: #1e293b; padding: .6rem 1rem; display: flex; align-items: center; gap: .75rem; }
    .query-header span { color: rgba(255,255,255,.7); font-size: .8rem; font-family: monospace; }
    .query-textarea {
      width: 100%;
      padding: 1rem;
      border: none;
      background: #0f172a;
      color: #e2e8f0;
      font-family: 'Consolas', 'Monaco', monospace;
      font-size: .9rem;
      line-height: 1.7;
      resize: vertical;
      min-height: 140px;
      outline: none;
    }
    .query-footer { background: #1e293b; padding: .5rem 1rem; display: flex; gap: .5rem; align-items: center; }
    .run-btn {
      background: #16a34a;
      color: #fff;
      border: none;
      padding: .45rem 1rem;
      border-radius: 6px;
      font-size: .85rem;
      font-weight: 700;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: .4rem;
      transition: background .15s;
    }
    .run-btn:hover { background: #15803d; }
    .run-btn:disabled { opacity: .5; cursor: not-allowed; }
    .clear-btn { background: rgba(255,255,255,.1); color: rgba(255,255,255,.7); border: none; padding: .45rem .85rem; border-radius: 6px; font-size: .8rem; cursor: pointer; }
    .clear-btn:hover { background: rgba(255,255,255,.2); }
    .query-hint { color: rgba(255,255,255,.4); font-size: .75rem; margin-left: auto; font-family: monospace; }

    .quick-queries { margin-bottom: 1rem; display: flex; gap: .5rem; flex-wrap: wrap; }
    .quick-btn { background: var(--surface); border: 1px solid var(--border); padding: .35rem .75rem; border-radius: 6px; font-size: .78rem; cursor: pointer; color: var(--muted); transition: all .15s; font-family: monospace; }
    .quick-btn:hover { background: var(--primary-light); border-color: var(--primary); color: var(--primary); }

    .query-result { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden; box-shadow: var(--shadow); }
    .result-meta { background: #f8fafc; padding: .5rem 1rem; font-size: .78rem; color: var(--muted); display: flex; gap: 1rem; border-bottom: 1px solid var(--border); }
    .result-meta strong { color: var(--text); }
    .query-error { padding: 1rem; color: var(--danger); background: #fef2f2; font-family: monospace; font-size: .85rem; }
    .query-empty { padding: 2rem; text-align: center; color: var(--muted); }

    /* ---- LOADING ---- */
    .loading { display: flex; align-items: center; justify-content: center; padding: 3rem; color: var(--muted); gap: .75rem; }
    .spin { animation: spin 1s linear infinite; }
    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

    /* ---- RESPONSIVE ---- */
    @media (max-width: 768px) {
      .sidebar { width: 180px; }
      .two-col { grid-template-columns: 1fr; }
      .stats-grid { grid-template-columns: repeat(2, 1fr); }
    }
  </style>
</head>
<body>

<header class="app-header">
  <h1><i class="fas fa-database"></i> FlyNow – Explorateur de base de données</h1>
  <div class="header-right">
    <span class="db-badge"><i class="fas fa-server"></i> Cloudflare D1 (SQLite) · Local</span>
    <a href="/"><i class="fas fa-arrow-left"></i> Retour au site</a>
  </div>
</header>

<div class="app-body">
  <!-- Sidebar tables -->
  <nav class="sidebar" id="sidebar">
    <div class="sidebar-section">Tableau de bord</div>
    <button class="table-btn active" id="btn-dashboard" onclick="showDashboard()">
      <i class="fas fa-chart-bar"></i> Vue d'ensemble
    </button>

    <div class="sidebar-divider"></div>
    <div class="sidebar-section">Tables</div>
    <div id="table-list">
      <div style="padding:.75rem 1rem;color:var(--muted);font-size:.8rem;">
        <i class="fas fa-spinner spin"></i> Chargement…
      </div>
    </div>

    <div class="sidebar-divider"></div>
    <div class="sidebar-section">Outils</div>
    <button class="table-btn" onclick="showQueryView()">
      <i class="fas fa-terminal"></i> Console SQL
    </button>
    <button class="table-btn" onclick="showSchemaView()">
      <i class="fas fa-sitemap"></i> Schéma
    </button>
  </nav>

  <!-- Main content -->
  <main class="main-content">
    <div class="view-tabs" id="view-tabs" style="display:none;">
      <button class="view-tab active" id="tab-browse" onclick="switchTab('browse')">
        <i class="fas fa-table"></i> Données
      </button>
      <button class="view-tab" id="tab-schema" onclick="switchTab('schema')">
        <i class="fas fa-columns"></i> Structure
      </button>
    </div>

    <div class="content-area" id="content-area">
      <div class="loading"><i class="fas fa-spinner spin"></i> Chargement…</div>
    </div>
  </main>
</div>

<script>
// URL de base résolue côté client (fonctionne derrière n'importe quel proxy)
const BASE_URL = window.location.origin;

// ============================================================
// ÉTAT
// ============================================================
let state = {
  tables: [],
  currentTable: null,
  currentView: 'dashboard', // dashboard | table | query | schema-all
  currentTab: 'browse',
  page: 1,
  limit: 20,
  tableData: null,
  sortCol: null,
  sortDesc: false,
  searchTerm: '',
  statsData: null,
};

// ============================================================
// INIT
// ============================================================
async function init() {
  try {
    await loadTables();
    await showDashboard();
  } catch(e) {
    document.getElementById('content-area').innerHTML = \`
      <div style="padding:2rem;color:#dc2626;background:#fef2f2;border-radius:10px;margin:1rem">
        <strong>❌ Erreur de chargement</strong><br/>
        <code style="font-size:.85rem">\${e.message}</code><br/>
        <small>BASE_URL : \${BASE_URL}</small>
      </div>\`;
  }
}

// ============================================================
// TABLES SIDEBAR
// ============================================================
async function loadTables() {
  const res = await fetch(BASE_URL + '/admin/api/tables');
  if (!res.ok) throw new Error(\`HTTP \${res.status} sur /admin/api/tables\`);
  const data = await res.json();
  state.tables = data.tables || [];

  const icons = { users: 'fa-users', flights: 'fa-plane', bookings: 'fa-ticket-alt' };
  const colors = { users: 'blue', flights: 'orange', bookings: 'green' };

  document.getElementById('table-list').innerHTML = state.tables.map(t => \`
    <button class="table-btn" id="btn-table-\${t.name}" onclick="loadTable('\${t.name}')">
      <i class="fas \${icons[t.name] || 'fa-table'}"></i>
      \${t.name}
      <span class="table-count" id="count-\${t.name}">…</span>
    </button>
  \`).join('');

  // Compter les lignes en fond
  state.tables.forEach(async t => {
    const r = await fetch(BASE_URL + \`/admin/api/table/\${t.name}?limit=1\`);
    const d = await r.json();
    const el = document.getElementById(\`count-\${t.name}\`);
    if (el) el.textContent = d.total ?? '?';
  });
}

function setActiveSidebarBtn(id) {
  document.querySelectorAll('.table-btn').forEach(b => b.classList.remove('active'));
  const el = document.getElementById(id);
  if (el) el.classList.add('active');
}

// ============================================================
// DASHBOARD
// ============================================================
async function showDashboard() {
  state.currentView = 'dashboard';
  document.getElementById('view-tabs').style.display = 'none';
  setActiveSidebarBtn('btn-dashboard');
  document.getElementById('content-area').innerHTML = '<div class="loading"><i class="fas fa-spinner spin"></i> Chargement des statistiques…</div>';

  const res = await fetch(BASE_URL + '/admin/api/stats');
  state.statsData = await res.json();
  const s = state.statsData;

  const maxDest = Math.max(...(s.topDestinations?.map(d => d.count) || [1]));
  const maxAirl = Math.max(...(s.topAirlines?.map(a => a.count) || [1]));

  document.getElementById('content-area').innerHTML = \`
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-icon blue"><i class="fas fa-users"></i></div>
        <div><div class="stat-value">\${s.users}</div><div class="stat-label">Utilisateurs inscrits</div></div>
      </div>
      <div class="stat-card">
        <div class="stat-icon orange"><i class="fas fa-plane"></i></div>
        <div><div class="stat-value">\${s.flights}</div><div class="stat-label">Vols disponibles</div></div>
      </div>
      <div class="stat-card">
        <div class="stat-icon green"><i class="fas fa-ticket-alt"></i></div>
        <div><div class="stat-value">\${s.bookings}</div><div class="stat-label">Réservations totales</div></div>
      </div>
      <div class="stat-card">
        <div class="stat-icon purple"><i class="fas fa-euro-sign"></i></div>
        <div><div class="stat-value">\${formatPrice(s.revenue)}</div><div class="stat-label">Chiffre d'affaires</div></div>
      </div>
      <div class="stat-card">
        <div class="stat-icon green"><i class="fas fa-check-circle"></i></div>
        <div><div class="stat-value">\${s.confirmed}</div><div class="stat-label">Réservations confirmées</div></div>
      </div>
      <div class="stat-card">
        <div class="stat-icon red"><i class="fas fa-times-circle"></i></div>
        <div><div class="stat-value">\${s.cancelled}</div><div class="stat-label">Réservations annulées</div></div>
      </div>
    </div>

    <div class="two-col">
      <div class="card">
        <div class="section-title"><i class="fas fa-map-marker-alt"></i> Top destinations</div>
        \${s.topDestinations?.length ? \`<ul class="rank-list">\${s.topDestinations.map((d,i) => \`
          <li class="rank-item">
            <span class="rank-num">\${i+1}</span>
            <div style="flex:1">
              <div class="rank-name">\${d.destination} <span class="rank-code">(\${d.destination_code})</span></div>
              <div class="bar-wrap" style="margin-top:4px"><div class="bar-fill" style="width:\${Math.round(d.count/maxDest*100)}%"></div></div>
            </div>
            <span class="rank-count">\${d.count} rés.</span>
          </li>\`).join('')}</ul>\`
        : '<p style="color:var(--muted);padding:.5rem 0">Aucune réservation confirmée.</p>'}
      </div>
      <div class="card">
        <div class="section-title"><i class="fas fa-building"></i> Top compagnies</div>
        \${s.topAirlines?.length ? \`<ul class="rank-list">\${s.topAirlines.map((a,i) => \`
          <li class="rank-item">
            <span class="rank-num">\${i+1}</span>
            <div style="flex:1">
              <div class="rank-name">\${a.airline}</div>
              <div class="bar-wrap" style="margin-top:4px"><div class="bar-fill" style="width:\${Math.round(a.count/maxAirl*100)}%"></div></div>
            </div>
            <span class="rank-count">\${a.count} rés.</span>
          </li>\`).join('')}</ul>\`
        : '<p style="color:var(--muted);padding:.5rem 0">Aucune réservation.</p>'}
      </div>
    </div>

    <div class="card">
      <div class="section-title"><i class="fas fa-info-circle"></i> Informations base de données</div>
      <table style="width:100%;font-size:.85rem;">
        <tbody>
          <tr><td style="padding:.4rem .5rem;color:var(--muted);width:200px">Moteur</td><td style="padding:.4rem .5rem;font-weight:600">SQLite (Cloudflare D1)</td></tr>
          <tr><td style="padding:.4rem .5rem;color:var(--muted)">Environnement</td><td style="padding:.4rem .5rem;font-weight:600">Local (.wrangler/state/v3/d1/)</td></tr>
          <tr><td style="padding:.4rem .5rem;color:var(--muted)">Tables</td><td style="padding:.4rem .5rem;font-weight:600">\${state.tables.length} tables métier</td></tr>
          <tr><td style="padding:.4rem .5rem;color:var(--muted)">ORM</td><td style="padding:.4rem .5rem;font-weight:600">Requêtes préparées D1 (pas d'ORM)</td></tr>
        </tbody>
      </table>
    </div>
  \`;
}

// ============================================================
// TABLE DATA
// ============================================================
async function loadTable(tableName) {
  state.currentTable = tableName;
  state.currentView = 'table';
  state.page = 1;
  state.sortCol = null;
  state.sortDesc = false;
  state.searchTerm = '';
  document.getElementById('view-tabs').style.display = '';
  switchTab('browse');
  setActiveSidebarBtn('btn-table-' + tableName);
  await fetchAndRenderTable();
}

async function fetchAndRenderTable() {
  const area = document.getElementById('content-area');
  area.innerHTML = '<div class="loading"><i class="fas fa-spinner spin"></i> Chargement…</div>';

  const res = await fetch(BASE_URL + \`/admin/api/table/\${state.currentTable}?page=\${state.page}&limit=\${state.limit}\`);
  state.tableData = await res.json();
  renderTableView();
}

function renderTableView() {
  const d = state.tableData;
  if (!d || d.error) {
    document.getElementById('content-area').innerHTML = \`<div class="query-error">\${d?.error || 'Erreur'}</div>\`;
    return;
  }

  const icons = { users: 'fa-users', flights: 'fa-plane', bookings: 'fa-ticket-alt' };
  const badgeColors = { users: 'badge-blue', flights: 'badge-orange', bookings: 'badge-green' };

  // Filtrer selon la recherche
  let rows = d.rows;
  if (state.searchTerm) {
    const q = state.searchTerm.toLowerCase();
    rows = rows.filter(r => Object.values(r).some(v => v != null && String(v).toLowerCase().includes(q)));
  }

  // Tri
  if (state.sortCol) {
    rows = [...rows].sort((a, b) => {
      const va = a[state.sortCol], vb = b[state.sortCol];
      if (va == null) return 1; if (vb == null) return -1;
      const cmp = String(va).localeCompare(String(vb), undefined, { numeric: true });
      return state.sortDesc ? -cmp : cmp;
    });
  }

  document.getElementById('content-area').innerHTML = \`
    <div class="table-toolbar">
      <div class="table-title">
        <i class="fas \${icons[state.currentTable] || 'fa-table'}"></i>
        \${state.currentTable}
        <span class="badge \${badgeColors[state.currentTable] || 'badge-blue'}">\${d.total} ligne\${d.total>1?'s':''}</span>
      </div>
      <input type="text" class="search-input" id="table-search" placeholder="🔍 Filtrer…" value="\${state.searchTerm}" oninput="filterTable(this.value)" />
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            \${d.columns.map(col => \`
              <th class="\${state.sortCol === col.name ? 'sorted' + (state.sortDesc ? ' desc' : '') : ''}" onclick="sortBy('\${col.name}')">
                \${col.pk ? '🔑 ' : ''}\${col.name}
                <small style="font-weight:400;color:#94a3b8;margin-left:.3rem">\${col.type}</small>
              </th>
            \`).join('')}
          </tr>
        </thead>
        <tbody>
          \${rows.length === 0 ? \`<tr><td colspan="\${d.columns.length}" style="text-align:center;padding:2rem;color:var(--muted)">Aucune donnée</td></tr>\`
          : rows.map(row => \`
            <tr>
              \${d.columns.map(col => \`<td class="\${getCellClass(col.name, row[col.name])}" title="\${row[col.name] ?? ''}">\${formatCell(col.name, row[col.name])}</td>\`).join('')}
            </tr>
          \`).join('')}
        </tbody>
      </table>
    </div>
    <div class="pagination">
      <div class="pagination-info">
        Page \${d.page} / \${d.pages} · \${d.total} ligne\${d.total>1?'s':''} au total
      </div>
      <div class="pagination-btns">
        <button class="pg-btn" onclick="changePage(1)" \${d.page<=1?'disabled':''}>«</button>
        <button class="pg-btn" onclick="changePage(\${d.page-1})" \${d.page<=1?'disabled':''}>‹</button>
        \${Array.from({length: Math.min(d.pages, 7)}, (_,i) => {
          const p = Math.max(1, d.page-3) + i;
          if (p > d.pages) return '';
          return \`<button class="pg-btn \${p===d.page?'active':''}" onclick="changePage(\${p})">\${p}</button>\`;
        }).join('')}
        <button class="pg-btn" onclick="changePage(\${d.page+1})" \${d.page>=d.pages?'disabled':''}>›</button>
        <button class="pg-btn" onclick="changePage(\${d.pages})" \${d.page>=d.pages?'disabled':''}>»</button>
      </div>
    </div>
  \`;
}

function getCellClass(colName, value) {
  if (value === null || value === undefined) return 'null-cell';
  if (colName === 'id') return 'cell-id';
  if (colName === 'email' || colName === 'passenger_email') return 'cell-email';
  if (colName === 'status') {
    if (value === 'confirmed') return 'cell-status-confirmed';
    if (value === 'cancelled') return 'cell-status-cancelled';
    if (value === 'scheduled') return 'cell-status-scheduled';
  }
  if (colName.includes('price') || colName.includes('total')) return 'cell-price';
  if (colName === 'reference') return 'cell-ref';
  if (colName === 'password_hash') return 'cell-hash';
  if (colName.includes('gdpr_consent') || colName.includes('_at')) return 'cell-date';
  if (colName.includes('_code') || colName === 'flight_number') return 'cell-code';
  return '';
}

function formatCell(colName, value) {
  if (value === null || value === undefined) return '<em>null</em>';
  if (colName === 'password_hash') return '••••••••••••••••••••••' ;
  if (colName.includes('price') || colName.includes('total_price') || colName.includes('revenue')) {
    return typeof value === 'number' ? formatPrice(value) : value;
  }
  if (colName === 'gdpr_consent') return value ? '✅ Oui' : '❌ Non';
  if (colName.includes('_at') && value) {
    const d = new Date(value);
    return isNaN(d) ? value : d.toLocaleString('fr-FR');
  }
  if (colName.includes('duration_min')) return \`\${Math.floor(value/60)}h\${String(value%60).padStart(2,'0')}\`;
  if (typeof value === 'string' && value.length > 60) return value.substring(0, 60) + '…';
  return String(value);
}

function sortBy(col) {
  if (state.sortCol === col) { state.sortDesc = !state.sortDesc; }
  else { state.sortCol = col; state.sortDesc = false; }
  renderTableView();
}

function filterTable(val) {
  state.searchTerm = val;
  renderTableView();
}

function changePage(p) {
  state.page = p;
  fetchAndRenderTable();
}

// ============================================================
// SCHEMA
// ============================================================
async function showSchemaView() {
  state.currentView = 'schema-all';
  document.getElementById('view-tabs').style.display = 'none';
  setActiveSidebarBtn(null);
  document.getElementById('content-area').innerHTML = '<div class="loading"><i class="fas fa-spinner spin"></i> Chargement du schéma…</div>';

  const schemas = await Promise.all(state.tables.map(async t => {
    const r = await fetch(BASE_URL + \`/admin/api/table/\${t.name}?limit=0\`);
    return await r.json();
  }));

  document.getElementById('content-area').innerHTML = \`
    <div class="section-title"><i class="fas fa-sitemap"></i> Schéma de la base de données · \${state.tables.length} tables</div>
    <div class="schema-grid">
      \${schemas.map(s => \`
        <div class="schema-card">
          <div class="schema-header">
            <h3><i class="fas fa-table"></i> \${s.table}</h3>
            <span class="badge" style="background:rgba(255,255,255,.2);color:#fff">\${s.total} lignes</span>
          </div>
          <div class="schema-body">
            \${(s.columns||[]).map(col => \`
              <div class="schema-col">
                <span class="col-pk">\${col.pk ? '🔑' : '  '}</span>
                <span class="col-name">\${col.name}</span>
                <span class="col-type">\${col.type}</span>
                <span class="col-nn \${col.notnull ? 'col-nn-yes' : 'col-nn-no'}">\${col.notnull ? 'NOT NULL' : 'nullable'}</span>
              </div>
            \`).join('')}
          </div>
        </div>
      \`).join('')}
    </div>
  \`;
}

// ============================================================
// CONSOLE SQL
// ============================================================
const QUICK_QUERIES = [
  { label: 'Tous les utilisateurs', sql: 'SELECT id, email, name, created_at FROM users ORDER BY id' },
  { label: 'Vols disponibles', sql: "SELECT id, flight_number, origin_code, destination_code, departure_at, price_economy, seats_economy_remaining FROM flights WHERE status = 'scheduled' ORDER BY departure_at" },
  { label: 'Toutes les réservations', sql: 'SELECT b.reference, b.status, b.total_price, f.flight_number, f.origin_code, f.destination_code, u.email FROM bookings b JOIN flights f ON b.flight_id = f.id JOIN users u ON b.user_id = u.id ORDER BY b.created_at DESC' },
  { label: 'Réservations confirmées', sql: "SELECT * FROM bookings WHERE status = 'confirmed' ORDER BY created_at DESC" },
  { label: "Chiffre d\u2019affaires", sql: "SELECT SUM(total_price) as CA_total, COUNT(*) as nb FROM bookings WHERE status='confirmed'" },
  { label: 'Vols par compagnie', sql: 'SELECT airline, COUNT(*) as nb_vols, MIN(price_economy) as prix_min FROM flights GROUP BY airline ORDER BY nb_vols DESC' },
];

function showQueryView() {
  state.currentView = 'query';
  document.getElementById('view-tabs').style.display = 'none';
  setActiveSidebarBtn(null);
  document.getElementById('content-area').innerHTML = \`
    <div class="section-title" style="margin-bottom:1rem"><i class="fas fa-terminal"></i> Console SQL</div>
    <div class="quick-queries" id="quick-queries-container"></div>
    <div class="query-area">
      <div class="query-header">
        <span>SQL</span>
        <span style="color:#4ade80;font-size:.75rem">● Connecté · flynow-production (local)</span>
      </div>
      <textarea class="query-textarea" id="sql-input" placeholder="SELECT * FROM flights WHERE status = 'scheduled' ORDER BY departure_at LIMIT 10;" spellcheck="false"></textarea>
      <div class="query-footer">
        <button class="run-btn" id="run-btn" onclick="runQuery()"><i class="fas fa-play"></i> Exécuter</button>
        <button class="clear-btn" onclick="clearQuery()">Effacer</button>
        <span class="query-hint">Seules les requêtes SELECT sont autorisées · Ctrl+Enter</span>
      </div>
    </div>
    <div id="query-result"></div>
  \`;

  // Injecter les boutons quick queries via JS (évite les problèmes d'échappement)
  const container = document.getElementById('quick-queries-container');
  QUICK_QUERIES.forEach(q => {
    const btn = document.createElement('button');
    btn.className = 'quick-btn';
    btn.textContent = q.label;
    btn.addEventListener('click', () => setQuery(q.sql));
    container.appendChild(btn);
  });

  // Raccourci Ctrl+Enter
  document.getElementById('sql-input').addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runQuery(); }
  });
}

function setQuery(sql) {
  const el = document.getElementById('sql-input');
  if (el) el.value = sql;
}

function clearQuery() {
  const el = document.getElementById('sql-input');
  if (el) el.value = '';
  document.getElementById('query-result').innerHTML = '';
}

async function runQuery() {
  const sql = document.getElementById('sql-input').value.trim();
  if (!sql) return;

  const btn = document.getElementById('run-btn');
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner spin"></i> Exécution…';
  document.getElementById('query-result').innerHTML = '<div class="loading"><i class="fas fa-spinner spin"></i></div>';

  const t0 = performance.now();
  const res = await fetch(BASE_URL + '/admin/api/query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql })
  });
  const data = await res.json();
  const elapsed = Math.round(performance.now() - t0);

  btn.disabled = false;
  btn.innerHTML = '<i class="fas fa-play"></i> Exécuter';

  if (data.error) {
    document.getElementById('query-result').innerHTML = \`<div class="query-error"><i class="fas fa-times-circle"></i> \${data.error}</div>\`;
    return;
  }

  if (!data.rows?.length) {
    document.getElementById('query-result').innerHTML = \`
      <div class="query-result"><div class="query-empty">
        <i class="fas fa-inbox" style="display:block;font-size:2rem;margin-bottom:.5rem;color:var(--muted)"></i>
        Requête exécutée · 0 résultat
      </div></div>\`;
    return;
  }

  const cols = Object.keys(data.rows[0]);
  document.getElementById('query-result').innerHTML = \`
    <div class="query-result">
      <div class="result-meta">
        <span><strong>\${data.rows.length}</strong> résultat\${data.rows.length>1?'s':''}</span>
        <span>Durée : <strong>\${data.duration ?? elapsed}ms</strong></span>
        <span>Colonnes : <strong>\${cols.length}</strong></span>
      </div>
      <div style="overflow-x:auto">
        <table>
          <thead><tr>\${cols.map(c => \`<th>\${c}</th>\`).join('')}</tr></thead>
          <tbody>
            \${data.rows.map(row => \`<tr>\${cols.map(c => \`<td class="\${getCellClass(c, row[c])}">\${formatCell(c, row[c])}</td>\`).join('')}</tr>\`).join('')}
          </tbody>
        </table>
      </div>
    </div>\`;
}

// ============================================================
// TABS (données / structure)
// ============================================================
function switchTab(tab) {
  state.currentTab = tab;
  document.querySelectorAll('.view-tab').forEach(t => t.classList.remove('active'));
  document.getElementById('tab-' + tab).classList.add('active');

  if (tab === 'browse') {
    fetchAndRenderTable();
  } else if (tab === 'schema') {
    renderSingleSchema();
  }
}

async function renderSingleSchema() {
  const area = document.getElementById('content-area');
  area.innerHTML = '<div class="loading"><i class="fas fa-spinner spin"></i></div>';
  const res = await fetch(BASE_URL + \`/admin/api/table/\${state.currentTable}?limit=0\`);
  const d = await res.json();

  area.innerHTML = \`
    <div class="table-toolbar">
      <div class="table-title"><i class="fas fa-columns"></i> Structure · \${state.currentTable}</div>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr>
          <th>CID</th><th>Nom colonne</th><th>Type</th><th>NOT NULL</th><th>Valeur défaut</th><th>Clé primaire</th>
        </tr></thead>
        <tbody>
          \${(d.columns||[]).map(col => \`
            <tr>
              <td class="cell-id">\${col.cid}</td>
              <td style="font-weight:700">\${col.pk ? '🔑 ' : ''}\${col.name}</td>
              <td><span class="col-type">\${col.type}</span></td>
              <td style="color:\${col.notnull ? 'var(--danger)' : 'var(--success)'}; font-weight:700">\${col.notnull ? '✗ Requis' : '✓ Nullable'}</td>
              <td style="color:var(--muted); font-style:italic">\${col.dflt_value ?? '—'}</td>
              <td>\${col.pk ? '<span style="color:#f59e0b;font-weight:700">🔑 PK</span>' : '—'}</td>
            </tr>\`).join('')}
        </tbody>
      </table>
    </div>
  \`;
}

// ============================================================
// UTILITAIRES
// ============================================================
function formatPrice(n) {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n || 0);
}

// ============================================================
// DÉMARRAGE
// ============================================================
init();
</script>
</body>
</html>`)
})

export default admin
