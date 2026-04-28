// ══════════════════════════════════════════════════════
//  VentasPro v2.1 — app.js
//  Nuevas funciones: modificar pedido, lupa artículos,
//  cancelar usuarios, temas/colores, control botones admin,
//  compartir/imprimir pedido, ocultar botones
// ══════════════════════════════════════════════════════

// ── DATA HELPERS ────────────────────────────────────────
const DB = {
  get: k => JSON.parse(localStorage.getItem('vp_' + k) || 'null'),
  set: (k, v) => localStorage.setItem('vp_' + k, JSON.stringify(v)),
  arr: k => JSON.parse(localStorage.getItem('vp_' + k) || '[]'),
};
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => new Date().toISOString().slice(0, 10);
const fmtDate = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('es-ES') : '—';
const fmtMoney = n => parseFloat(n || 0).toLocaleString('es-ES', { minimumFractionDigits: 2 }) + ' €';

// ── STATE ────────────────────────────────────────────────
let currentUser = null;
let pedidoLineas = [];
let pedidoClienteId = null;
let currentPedFilter = '';
let editingId = { cliente: null, articulo: null };
let importTarget = null;
let importData = null;
let editingPedidoId = null; // Para modificar pedidos

// ── THEMES ──────────────────────────────────────────────
const THEMES = {
  purple: { accent: '#7c3aed', accent2: '#06b6d4', bg: '#0f0a1e', surface: '#16102d', card: '#1e1640', card2: '#261d50', border: '#2e2460', text: '#e2dff5', muted: '#7c71b0' },
  blue:   { accent: '#2563eb', accent2: '#06b6d4', bg: '#0a0f1e', surface: '#101628', card: '#151e3a', card2: '#1c2748', border: '#1e3060', text: '#dde6ff', muted: '#5a7ab0' },
  green:  { accent: '#059669', accent2: '#34d399', bg: '#0a1a14', surface: '#0e2019', card: '#14302a', card2: '#193d33', border: '#1f4a3e', text: '#d1fae5', muted: '#5aaa88' },
  dark:   { accent: '#e11d48', accent2: '#f59e0b', bg: '#0a0a0a', surface: '#111111', card: '#1a1a1a', card2: '#222222', border: '#2a2a2a', text: '#f0f0f0', muted: '#666666' },
  ocean:  { accent: '#0891b2', accent2: '#38bdf8', bg: '#0a1520', surface: '#0f1d2a', card: '#152534', card2: '#1a2d3e', border: '#1e3548', text: '#e0f2fe', muted: '#5a90b8' },
  sunset: { accent: '#ea580c', accent2: '#f59e0b', bg: '#1a0f0a', surface: '#21140f', card: '#2d1c14', card2: '#3a231a', border: '#4a2c1f', text: '#fff1e6', muted: '#aa7058' },
};

function applyTheme(name) {
  const t = THEMES[name] || THEMES.purple;
  const root = document.documentElement;
  root.style.setProperty('--accent', t.accent);
  root.style.setProperty('--accent2', t.accent2);
  root.style.setProperty('--bg', t.bg);
  root.style.setProperty('--surface', t.surface);
  root.style.setProperty('--card', t.card);
  root.style.setProperty('--card2', t.card2);
  root.style.setProperty('--border', t.border);
  root.style.setProperty('--text', t.text);
  root.style.setProperty('--muted', t.muted);
  // update meta theme
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = t.bg;
}

function loadTheme() {
  const saved = DB.get('theme') || 'purple';
  applyTheme(saved);
}

function setTheme(name) {
  DB.set('theme', name);
  applyTheme(name);
  // update active dot
  document.querySelectorAll('.theme-dot').forEach(d => d.classList.toggle('active', d.dataset.theme === name));
  toast('🎨 Tema aplicado');
}

// ── HIDDEN BUTTONS (Admin Control) ───────────────────────
function getHiddenButtons() {
  return DB.get('hiddenButtons') || [];
}
function toggleButtonVisibility(btnKey) {
  const hidden = getHiddenButtons();
  const idx = hidden.indexOf(btnKey);
  if (idx >= 0) hidden.splice(idx, 1);
  else hidden.push(btnKey);
  DB.set('hiddenButtons', hidden);
  applyHiddenButtons();
  renderButtonControl();
}
function applyHiddenButtons() {
  const hidden = getHiddenButtons();
  document.querySelectorAll('[data-btnkey]').forEach(el => {
    const key = el.dataset.btnkey;
    if (hidden.includes(key)) {
      el.style.display = 'none';
    } else {
      el.style.display = '';
    }
  });
}

// Button definitions for admin control
const BUTTON_DEFS = [
  { key: 'btn-nuevo-pedido', label: '➕ Nuevo Pedido (sidebar)', desc: 'Botón nuevo pedido en menú' },
  { key: 'btn-nuevo-pedido-header', label: '➕ Nuevo (cabecera pedidos)', desc: 'En la sección Pedidos' },
  { key: 'btn-nuevo-cliente', label: '➕ Nuevo Cliente', desc: 'Botón añadir cliente' },
  { key: 'btn-import-clientes', label: '📥 Importar Clientes Excel', desc: 'Importación masiva clientes' },
  { key: 'btn-nuevo-articulo', label: '➕ Nuevo Artículo', desc: 'Botón añadir artículo' },
  { key: 'btn-import-articulos', label: '📥 Importar Artículos Excel', desc: 'Importación masiva artículos' },
  { key: 'btn-del-pedido', label: '🗑 Eliminar Pedido', desc: 'Papelera en tabla pedidos' },
  { key: 'btn-del-cliente', label: '🗑 Eliminar Cliente', desc: 'Papelera en tabla clientes' },
  { key: 'btn-del-articulo', label: '🗑 Eliminar Artículo', desc: 'Papelera en tabla artículos' },
  { key: 'btn-compartir-pedido', label: '📤 Compartir/Imprimir Pedido', desc: 'Botón compartir en detalle' },
  { key: 'btn-registro', label: '🔐 Registro nuevos usuarios', desc: 'Enlace registro en login' },
];

function renderButtonControl() {
  const hidden = getHiddenButtons();
  const el = document.getElementById('buttonControlList');
  if (!el) return;
  el.innerHTML = BUTTON_DEFS.map(b => `
    <div class="btn-ctrl-item">
      <div>
        <div class="btn-ctrl-label">${b.label}</div>
        <div class="btn-ctrl-desc">${b.desc}</div>
      </div>
      <label class="toggle-switch">
        <input type="checkbox" ${!hidden.includes(b.key) ? 'checked' : ''} onchange="toggleButtonVisibility('${b.key}')"/>
        <span class="toggle-slider"></span>
      </label>
    </div>
  `).join('');
}

// ── INIT ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  loadTheme();
  initDefaultData();
  const saved = DB.get('session');
  if (saved) {
    const users = DB.arr('users');
    const u = users.find(x => x.id === saved.id);
    if (u && !u.cancelado) { loginAs(u); return; }
  }
  showScreen('loginScreen');
});

function initDefaultData() {
  if (!DB.get('initialized')) {
    DB.set('users', [{
      id: uid(), username: 'admin', password: 'admin123',
      nombre: 'Administrador', email: 'admin@ventaspro.com',
      role: 'admin', creado: today()
    }, {
      id: uid(), username: 'comercial1', password: 'demo123',
      nombre: 'Ana García', email: 'ana@ventaspro.com',
      role: 'comercial', creado: today()
    }]);
    DB.set('clientes', [
      { id: uid(), codigo: 'C001', nombre: 'Distribuciones Martínez S.L.', cif: 'B12345678', tel: '91 234 56 78', dir: 'Calle Mayor 15, 28001 Madrid', ciudad: 'Madrid', cp: '28001', email: 'martinez@email.com', notas: '' },
      { id: uid(), codigo: 'C002', nombre: 'Almacenes García', cif: 'B87654321', tel: '93 456 78 90', dir: 'Av. Diagonal 250, 08013 Barcelona', ciudad: 'Barcelona', cp: '08013', email: 'garcia@email.com', notas: '' },
      { id: uid(), codigo: 'C003', nombre: 'Supermercados López', cif: 'B11223344', tel: '96 789 01 23', dir: 'Gran Vía 50, 46001 Valencia', ciudad: 'Valencia', cp: '46001', email: 'lopez@email.com', notas: '' },
    ]);
    DB.set('articulos', [
      { id: uid(), codigo: 'ART001', nombre: 'Aceite de Oliva 1L', categoria: 'Alimentación', unidad: 'ud', precio: 4.99, stock: 250, desc: 'Aceite de oliva virgen extra' },
      { id: uid(), codigo: 'ART002', nombre: 'Harina de Trigo 1kg', categoria: 'Alimentación', unidad: 'kg', precio: 1.20, stock: 5, desc: 'Harina de trigo especial' },
      { id: uid(), codigo: 'ART003', nombre: 'Vino Tinto Reserva', categoria: 'Bebidas', unidad: 'ud', precio: 12.50, stock: -3, desc: 'Vino tinto reserva D.O. Rioja' },
      { id: uid(), codigo: 'ART004', nombre: 'Agua Mineral 6x1.5L', categoria: 'Bebidas', unidad: 'caja', precio: 3.80, stock: 120, desc: 'Pack agua mineral natural' },
      { id: uid(), codigo: 'ART005', nombre: 'Jabón de Manos 500ml', categoria: 'Limpieza', unidad: 'ud', precio: 2.30, stock: 0, desc: 'Jabón antibacterial' },
    ]);
    DB.set('pedidos', []);
    DB.set('initialized', true);
  }
}

// ── AUTH ─────────────────────────────────────────────────
function doLogin() {
  const username = val('loginUser').trim();
  const password = val('loginPass').trim();
  const users = DB.arr('users');
  const u = users.find(x => x.username === username && x.password === password);
  if (!u) { showError('loginError', 'Usuario o contraseña incorrectos'); return; }
  if (u.cancelado) { showError('loginError', '⛔ Esta cuenta ha sido desactivada por el administrador'); return; }
  hideError('loginError');
  loginAs(u);
}

function loginAs(u) {
  currentUser = u;
  DB.set('session', { id: u.id });
  setupUI();
  showAppSection('dashboard');
  document.getElementById('mainApp').style.display = 'flex';
  document.getElementById('loginScreen').classList.remove('active');
  document.getElementById('registerScreen').classList.remove('active');
  applyHiddenButtons();
}

function doRegister() {
  const nombre   = val('regNombre').trim();
  const username = val('regUser').trim().toLowerCase();
  const email    = val('regEmail').trim();
  const pass     = val('regPass');
  const pass2    = val('regPass2');

  if (!nombre || !username || !pass) { showError('regError', 'Nombre, usuario y contraseña son obligatorios'); return; }
  if (pass !== pass2) { showError('regError', 'Las contraseñas no coinciden'); return; }
  if (pass.length < 6) { showError('regError', 'La contraseña debe tener al menos 6 caracteres'); return; }

  const users = DB.arr('users');
  if (users.find(u => u.username === username)) { showError('regError', 'Ese nombre de usuario ya existe'); return; }

  const nu = { id: uid(), username, password: pass, nombre, email, role: 'comercial', creado: today() };
  users.push(nu);
  DB.set('users', users);
  hideError('regError');
  toast('✅ Cuenta creada. Bienvenido/a, ' + nombre + '!');
  loginAs(nu);
}

function doLogout() {
  DB.set('session', null);
  currentUser = null;
  document.getElementById('mainApp').style.display = 'none';
  showScreen('loginScreen');
  document.getElementById('userMenu').style.display = 'none';
}

// ── UI SETUP ─────────────────────────────────────────────
function setupUI() {
  const initials = currentUser.nombre.split(' ').map(x => x[0]).join('').slice(0, 2).toUpperCase();
  setTxt('topAvatar', initials);
  setTxt('topUserName', currentUser.nombre.split(' ')[0]);
  setTxt('sideAvatar', initials);
  setTxt('sideUserName', currentUser.nombre);
  setTxt('sideUserRole', currentUser.role === 'admin' ? '🔑 Administrador' : '👤 Comercial');
  document.getElementById('profileAvatarBig').textContent = initials;

  const adminItems = document.querySelectorAll('.admin-only');
  adminItems.forEach(el => el.style.display = currentUser.role === 'admin' ? 'flex' : 'none');

  setVal('pedComercial', currentUser.nombre);
  setVal('pedFecha', today());
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('sidebarOverlay').style.display =
    document.getElementById('sidebar').classList.contains('open') ? 'block' : 'none';
}
function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarOverlay').style.display = 'none';
}
function toggleUserMenu() {
  const m = document.getElementById('userMenu');
  m.style.display = m.style.display === 'none' ? 'block' : 'none';
}
document.addEventListener('click', e => {
  if (!e.target.closest('.topbar-right')) {
    const m = document.getElementById('userMenu');
    if (m) m.style.display = 'none';
  }
});

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const el = document.getElementById(id);
  if (el) el.classList.add('active');
}

function showSection(name) {
  showAppSection(name);
  closeSidebar();
  closeAllModals();
}

function showAppSection(name) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  const sec = document.getElementById('sec-' + name);
  if (sec) sec.classList.add('active');

  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  const nb = document.querySelector(`[data-section="${name}"]`);
  if (nb) nb.classList.add('active');

  const titles = {
    dashboard: 'Dashboard', nuevoPedido: 'Nuevo Pedido',
    pedidos: 'Pedidos', clientes: 'Clientes',
    articulos: 'Artículos', usuarios: 'Usuarios', perfil: 'Mi Perfil',
    adminPanel: 'Panel Admin'
  };
  setTxt('pageTitle', titles[name] || name);

  if (name === 'dashboard') renderDashboard();
  if (name === 'pedidos') renderPedidos();
  if (name === 'clientes') renderClientes();
  if (name === 'articulos') renderArticulos();
  if (name === 'usuarios') renderUsuarios();
  if (name === 'perfil') loadPerfil();
  if (name === 'nuevoPedido') initNuevoPedido();
  if (name === 'adminPanel') renderAdminPanel();
}

// ── DASHBOARD ────────────────────────────────────────────
function renderDashboard() {
  const peds = DB.arr('pedidos');
  const arts = DB.arr('articulos');
  const clis = DB.arr('clientes');

  setTxt('dashDate', new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));

  const total = peds.length;
  const pendientes = peds.filter(p => p.estado === 'pendiente').length;
  const enviados   = peds.filter(p => p.estado === 'enviado').length;
  const ingresos   = peds.filter(p => p.estado === 'entregado').reduce((s, p) => s + (p.total || 0), 0);

  document.getElementById('statsRow').innerHTML = `
    <div class="stat-card"><div class="stat-icon">📋</div><div class="stat-label">Total pedidos</div><div class="stat-value" style="color:var(--accent2)">${total}</div></div>
    <div class="stat-card"><div class="stat-icon">⏳</div><div class="stat-label">Pendientes</div><div class="stat-value" style="color:var(--warn)">${pendientes}</div></div>
    <div class="stat-card"><div class="stat-icon">🚚</div><div class="stat-label">Enviados</div><div class="stat-value" style="color:var(--accent)">${enviados}</div></div>
    <div class="stat-card"><div class="stat-icon">💶</div><div class="stat-label">Facturado</div><div class="stat-value" style="color:var(--success)">${fmtMoney(ingresos)}</div></div>
    <div class="stat-card"><div class="stat-icon">👥</div><div class="stat-label">Clientes</div><div class="stat-value">${clis.length}</div></div>
    <div class="stat-card"><div class="stat-icon">📦</div><div class="stat-label">Artículos</div><div class="stat-value">${arts.length}</div></div>
  `;

  const last = [...peds].reverse().slice(0, 6);
  document.getElementById('dashPedidos').innerHTML = last.length
    ? last.map(p => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:0.5rem 0;border-bottom:1px solid var(--border);font-size:0.8rem">
        <div>
          <div style="font-weight:700">${p.clienteNombre || '—'}</div>
          <div style="color:var(--muted);font-size:0.72rem">${fmtDate(p.fecha)} · ${p.comercial}</div>
        </div>
        <div style="text-align:right">
          <div style="font-family:var(--mono);color:var(--accent2)">${fmtMoney(p.total)}</div>
          ${badgeEstado(p.estado)}
        </div>
      </div>`).join('')
    : '<div class="empty-state"><div class="icon">📋</div><p>Sin pedidos aún</p></div>';

  const critico = arts.filter(a => parseInt(a.stock) <= 5);
  document.getElementById('dashStock').innerHTML = critico.length
    ? critico.map(a => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:0.45rem 0;border-bottom:1px solid var(--border);font-size:0.8rem">
        <div><div style="font-weight:700">${a.nombre}</div><div style="color:var(--muted);font-size:0.72rem">${a.codigo}</div></div>
        <div style="${parseInt(a.stock) < 0 ? 'color:var(--danger);font-weight:700' : parseInt(a.stock) === 0 ? 'color:var(--warn)' : 'color:var(--success)'}; font-family:var(--mono)">${a.stock} ${a.unidad}</div>
      </div>`).join('')
    : '<div class="empty-state"><div class="icon">✅</div><p>Stock en buen estado</p></div>';
}

// ── NUEVO PEDIDO ─────────────────────────────────────────
function initNuevoPedido() {
  if (!editingPedidoId) {
    pedidoLineas = [];
    pedidoClienteId = null;
    setVal('pedNumCliente', '');
    setVal('pedDireccion', '');
    setVal('pedNotas', '');
    setVal('pedFecha', today());
    setVal('pedFechaEntrega', '');
    setVal('pedEstado', 'pendiente');
    setVal('pedComercial', currentUser.nombre);
    document.getElementById('clienteInfoBox').style.display = 'none';
  }
  setVal('artSearch', '');
  renderPedLineas();
  renderArtPicker();
  // Update header
  setTxt('pageTitle', editingPedidoId ? 'Modificar Pedido' : 'Nuevo Pedido');
  const saveBtn = document.getElementById('pedSaveBtn');
  if (saveBtn) saveBtn.textContent = editingPedidoId ? '💾 Actualizar pedido' : '💾 Guardar pedido';
}

function editPedido(id) {
  const p = DB.arr('pedidos').find(x => x.id === id);
  if (!p) return;
  editingPedidoId = id;
  pedidoLineas = [...p.lineas];
  pedidoClienteId = p.clienteId;
  closeAllModals();
  showSection('nuevoPedido');

  // Fill form after DOM renders
  setTimeout(() => {
    setVal('pedNumCliente', p.clienteCodigo);
    setVal('pedDireccion', p.direccion || '');
    setVal('pedNotas', p.notas || '');
    setVal('pedFecha', p.fecha);
    setVal('pedFechaEntrega', p.fechaEntrega || '');
    setVal('pedEstado', p.estado);
    setVal('pedComercial', p.comercial);

    const cli = DB.arr('clientes').find(c => c.id === p.clienteId);
    if (cli) {
      setTxt('ciNombre', cli.nombre);
      setTxt('ciDireccion', cli.dir || '—');
      setTxt('ciTelefono', cli.tel ? '📞 ' + cli.tel : '');
      document.getElementById('clienteInfoBox').style.display = 'block';
    }
    renderPedLineas();
    renderArtPicker();
  }, 50);
}

function buscarClientePorCodigo() {
  const q = val('pedNumCliente').trim().toLowerCase();
  if (!q) { document.getElementById('clienteInfoBox').style.display = 'none'; pedidoClienteId = null; return; }
  const cli = DB.arr('clientes').find(c => c.codigo.toLowerCase() === q || c.nombre.toLowerCase().includes(q));
  if (cli) selectCliente(cli);
  else document.getElementById('clienteInfoBox').style.display = 'none';
}

function selectCliente(cli) {
  pedidoClienteId = cli.id;
  setVal('pedNumCliente', cli.codigo);
  setVal('pedDireccion', cli.dir || '');
  setTxt('ciNombre', cli.nombre);
  setTxt('ciDireccion', cli.dir || '—');
  setTxt('ciTelefono', cli.tel ? '📞 ' + cli.tel : '');
  document.getElementById('clienteInfoBox').style.display = 'block';
  closeAllModals();
}

function openClienteSelector() {
  renderClienteSelector();
  openModal('clienteSelectorModal');
}
function renderClienteSelector() {
  const q = val('cliSelectorSearch').toLowerCase();
  const list = DB.arr('clientes').filter(c =>
    c.codigo.toLowerCase().includes(q) || c.nombre.toLowerCase().includes(q) || (c.ciudad||'').toLowerCase().includes(q)
  );
  document.getElementById('cliSelectorList').innerHTML = list.length
    ? list.map(c => `
        <div class="cli-sel-item" onclick="selectCliente(${JSON.stringify(c).replace(/"/g,'&quot;')})">
          <div><div class="cli-sel-name">${c.nombre}</div><div class="cli-sel-code">${c.ciudad || ''}</div></div>
          <span class="badge badge-proceso">${c.codigo}</span>
        </div>`).join('')
    : '<div class="empty-state"><p>Sin resultados</p></div>';
}

function filterArtPicker() { renderArtPicker(); }

function renderArtPicker() {
  const q = val('artSearch').toLowerCase();
  const arts = DB.arr('articulos').filter(a =>
    !q || a.codigo.toLowerCase().includes(q) || a.nombre.toLowerCase().includes(q) || (a.categoria||'').toLowerCase().includes(q)
  );
  document.getElementById('artPicker').innerHTML = arts.length
    ? arts.map(a => {
        const s = parseInt(a.stock || 0);
        const sc = s < 0 ? 'stock-neg' : s === 0 ? 'stock-low' : s <= 5 ? 'stock-low' : 'stock-ok';
        const sl = s < 0 ? '⚠️ ' + s : s === 0 ? 'Sin stock' : s + ' ' + a.unidad;
        return `<div class="art-card" onclick="addLineaPedido('${a.id}')">
          <div class="art-card-code">${a.codigo}</div>
          <div class="art-card-name">${a.nombre}</div>
          <div class="art-card-price">${fmtMoney(a.precio)}</div>
          <div class="art-card-stock ${sc}">${sl}</div>
        </div>`;
      }).join('')
    : '<div style="color:var(--muted);font-size:0.8rem;padding:1rem">Sin artículos</div>';
}

function addLineaPedido(artId) {
  const art = DB.arr('articulos').find(a => a.id === artId);
  if (!art) return;
  const existing = pedidoLineas.find(l => l.artId === artId);
  if (existing) { existing.qty += 1; }
  else { pedidoLineas.push({ artId, codigo: art.codigo, nombre: art.nombre, precio: art.precio, unidad: art.unidad, qty: 1 }); }
  renderPedLineas();
}

function renderPedLineas() {
  const el = document.getElementById('pedLineas');
  if (!pedidoLineas.length) {
    el.innerHTML = '<div style="color:var(--muted);font-size:0.8rem;padding:1rem 0;text-align:center">Añade artículos haciendo clic en las tarjetas →</div>';
    setTxt('pedTotal', '0,00 €');
    return;
  }
  el.innerHTML = pedidoLineas.map((l, i) => `
    <div class="ped-linea">
      <div class="ped-linea-name">${l.nombre}<br><span style="font-size:0.7rem;color:var(--muted)">${l.codigo}</span></div>
      <div class="ped-linea-qty">
        <button class="qty-btn" onclick="changeQty(${i}, -1)">−</button>
        <input class="qty-input" type="number" value="${l.qty}" min="1" onchange="setQty(${i}, this.value)"/>
        <button class="qty-btn" onclick="changeQty(${i}, 1)">+</button>
        <span style="color:var(--muted);font-size:0.7rem">${l.unidad}</span>
      </div>
      <div class="ped-linea-price">${fmtMoney(l.precio * l.qty)}</div>
      <button class="ped-linea-del" onclick="removeLinea(${i})">✕</button>
    </div>`).join('');
  const total = pedidoLineas.reduce((s, l) => s + l.precio * l.qty, 0);
  setTxt('pedTotal', fmtMoney(total));
}

function changeQty(i, delta) {
  pedidoLineas[i].qty = Math.max(1, pedidoLineas[i].qty + delta);
  renderPedLineas();
}
function setQty(i, v) {
  pedidoLineas[i].qty = Math.max(1, parseInt(v) || 1);
  renderPedLineas();
}
function removeLinea(i) { pedidoLineas.splice(i, 1); renderPedLineas(); }
function clearPedido() { if (confirm('¿Limpiar el pedido?')) { editingPedidoId = null; initNuevoPedido(); } }

function savePedido() {
  if (!pedidoClienteId) { toast('⚠️ Selecciona un cliente', 'warn'); return; }
  if (!pedidoLineas.length) { toast('⚠️ Añade al menos un artículo', 'warn'); return; }

  const cli = DB.arr('clientes').find(c => c.id === pedidoClienteId);
  const peds = DB.arr('pedidos');
  const total = pedidoLineas.reduce((s, l) => s + l.precio * l.qty, 0);

  if (editingPedidoId) {
    // UPDATE existing
    const idx = peds.findIndex(p => p.id === editingPedidoId);
    if (idx >= 0) {
      peds[idx] = {
        ...peds[idx],
        clienteId: pedidoClienteId,
        clienteNombre: cli?.nombre || '—',
        clienteCodigo: cli?.codigo || '—',
        comercial: val('pedComercial'),
        fecha: val('pedFecha') || today(),
        fechaEntrega: val('pedFechaEntrega') || '',
        estado: val('pedEstado'),
        direccion: val('pedDireccion'),
        notas: val('pedNotas'),
        lineas: [...pedidoLineas],
        total,
        modificado: new Date().toISOString(),
      };
      DB.set('pedidos', peds);
      toast('✅ Pedido ' + peds[idx].numPedido + ' actualizado');
    }
    editingPedidoId = null;
  } else {
    const ped = {
      id: uid(),
      numPedido: 'PED-' + String(peds.length + 1).padStart(4, '0'),
      clienteId: pedidoClienteId,
      clienteNombre: cli?.nombre || '—',
      clienteCodigo: cli?.codigo || '—',
      comercial: val('pedComercial'),
      comercialId: currentUser.id,
      fecha: val('pedFecha') || today(),
      fechaEntrega: val('pedFechaEntrega') || '',
      estado: val('pedEstado'),
      direccion: val('pedDireccion'),
      notas: val('pedNotas'),
      lineas: [...pedidoLineas],
      total,
      creado: new Date().toISOString(),
    };
    peds.push(ped);
    DB.set('pedidos', peds);
    toast('✅ Pedido ' + ped.numPedido + ' guardado');
  }
  showSection('pedidos');
}

// ── PEDIDOS ──────────────────────────────────────────────
function setPedFilter(v) {
  currentPedFilter = v;
  document.querySelectorAll('.chip-filter').forEach(b => {
    b.classList.toggle('active', b.dataset.val === v);
  });
  renderPedidos();
}

function renderPedidos() {
  const q = val('pedSearch').toLowerCase();
  let peds = DB.arr('pedidos');

  if (currentUser.role !== 'admin') peds = peds.filter(p => p.comercialId === currentUser.id);
  if (currentPedFilter) peds = peds.filter(p => p.estado === currentPedFilter);
  if (q) peds = peds.filter(p =>
    p.clienteNombre.toLowerCase().includes(q) ||
    p.comercial.toLowerCase().includes(q) ||
    p.numPedido.toLowerCase().includes(q) ||
    p.clienteCodigo.toLowerCase().includes(q)
  );

  peds = [...peds].reverse();
  const el = document.getElementById('pedidosTable');
  if (!peds.length) { el.innerHTML = '<div class="empty-state"><div class="icon">📋</div><p>Sin pedidos</p></div>'; return; }

  el.innerHTML = `<table class="data-table">
    <thead><tr>
      <th>Nº Pedido</th><th>Cliente</th><th>Comercial</th>
      <th>Fecha</th><th>Entrega</th><th>Total</th><th>Estado</th><th>Acciones</th>
    </tr></thead>
    <tbody>
    ${peds.map(p => `<tr>
      <td><span style="font-family:var(--mono);font-size:0.75rem">${p.numPedido}</span></td>
      <td><div style="font-weight:700">${p.clienteNombre}</div><div style="color:var(--muted);font-size:0.72rem">${p.clienteCodigo}</div></td>
      <td>${p.comercial}</td>
      <td style="font-family:var(--mono);font-size:0.75rem">${fmtDate(p.fecha)}</td>
      <td style="font-family:var(--mono);font-size:0.75rem">${p.fechaEntrega ? fmtDate(p.fechaEntrega) : '<span style="color:var(--muted)">—</span>'}</td>
      <td style="font-family:var(--mono);font-weight:700;color:var(--accent2)">${fmtMoney(p.total)}</td>
      <td>
        <select onchange="cambiarEstadoPed('${p.id}', this.value)" style="background:var(--card);border:1px solid var(--border);color:var(--text);font-family:var(--font);font-size:0.72rem;padding:0.25rem 0.4rem;border-radius:6px;outline:none">
          ${['pendiente','proceso','enviado','entregado','cancelado'].map(e =>
            `<option value="${e}" ${p.estado===e?'selected':''}>${{pendiente:'⏳ Pendiente',proceso:'🔄 Proceso',enviado:'🚚 Enviado',entregado:'✅ Entregado',cancelado:'❌ Cancelado'}[e]}</option>`
          ).join('')}
        </select>
      </td>
      <td><div class="actions-cell">
        <button class="btn btn-ghost btn-sm btn-icon" onclick="viewPedido('${p.id}')" title="Ver">👁</button>
        <button class="btn btn-ghost btn-sm btn-icon" onclick="editPedido('${p.id}')" title="Modificar" style="color:var(--accent2)">✏️</button>
        <button class="btn btn-danger btn-sm btn-icon" onclick="deletePedido('${p.id}')" title="Eliminar" data-btnkey="btn-del-pedido">🗑</button>
      </div></td>
    </tr>`).join('')}
    </tbody></table>`;

  applyHiddenButtons();
}

function cambiarEstadoPed(id, estado) {
  const peds = DB.arr('pedidos').map(p => p.id === id ? { ...p, estado } : p);
  DB.set('pedidos', peds);
  toast('Estado actualizado');
  renderDashboard();
}

function deletePedido(id) {
  if (!confirm('¿Eliminar este pedido?')) return;
  DB.set('pedidos', DB.arr('pedidos').filter(p => p.id !== id));
  renderPedidos(); renderDashboard();
  toast('🗑 Pedido eliminado');
}

function viewPedido(id) {
  const p = DB.arr('pedidos').find(x => x.id === id);
  if (!p) return;
  document.getElementById('viewPedidoContent').innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;margin-bottom:1rem;font-size:0.82rem">
      <div><span style="color:var(--muted)">Nº Pedido:</span> <strong style="font-family:var(--mono)">${p.numPedido}</strong></div>
      <div><span style="color:var(--muted)">Estado:</span> ${badgeEstado(p.estado)}</div>
      <div><span style="color:var(--muted)">Cliente:</span> <strong>${p.clienteNombre}</strong></div>
      <div><span style="color:var(--muted)">Código:</span> <span style="font-family:var(--mono)">${p.clienteCodigo}</span></div>
      <div><span style="color:var(--muted)">Comercial:</span> ${p.comercial}</div>
      <div><span style="color:var(--muted)">Fecha:</span> ${fmtDate(p.fecha)}</div>
      <div><span style="color:var(--muted)">Entrega:</span> ${p.fechaEntrega ? fmtDate(p.fechaEntrega) : '—'}</div>
      <div><span style="color:var(--muted)">Dirección:</span> ${p.direccion || '—'}</div>
    </div>
    <div style="font-weight:700;margin-bottom:0.5rem;color:var(--accent2);font-size:0.78rem;text-transform:uppercase;letter-spacing:0.05em">LÍNEAS DEL PEDIDO</div>
    <table class="data-table" style="margin-bottom:0.75rem">
      <thead><tr><th>Código</th><th>Artículo</th><th>Cant.</th><th>Precio</th><th>Total</th></tr></thead>
      <tbody>
      ${p.lineas.map(l => `<tr>
        <td style="font-family:var(--mono)">${l.codigo}</td>
        <td>${l.nombre}</td>
        <td style="font-family:var(--mono)">${l.qty} ${l.unidad}</td>
        <td style="font-family:var(--mono)">${fmtMoney(l.precio)}</td>
        <td style="font-family:var(--mono);font-weight:700;color:var(--accent2)">${fmtMoney(l.precio * l.qty)}</td>
      </tr>`).join('')}
      </tbody>
    </table>
    <div style="text-align:right;font-family:var(--mono);font-size:1.15rem;font-weight:700;color:var(--accent)">TOTAL: ${fmtMoney(p.total)}</div>
    ${p.notas ? `<div style="margin-top:0.75rem;background:var(--card);border-radius:8px;padding:0.65rem;font-size:0.8rem;color:var(--muted)">📝 ${p.notas}</div>` : ''}
    ${p.modificado ? `<div style="margin-top:0.5rem;font-size:0.7rem;color:var(--muted)">Última modificación: ${new Date(p.modificado).toLocaleString('es-ES')}</div>` : ''}
  `;
  // Store current pedido id for share/print
  document.getElementById('viewPedidoModal').dataset.pedidoId = id;
  openModal('viewPedidoModal');
}

// ── COMPARTIR / IMPRIMIR PEDIDO ──────────────────────────
function compartirPedido() {
  const id = document.getElementById('viewPedidoModal').dataset.pedidoId;
  const p = DB.arr('pedidos').find(x => x.id === id);
  if (!p) return;
  openModal('shareModal');
  document.getElementById('shareModal').dataset.pedidoId = id;
}

function generarTextoPedido(id) {
  const p = DB.arr('pedidos').find(x => x.id === id);
  if (!p) return '';
  const lineas = p.lineas.map(l => `  • ${l.codigo} – ${l.nombre} × ${l.qty} ${l.unidad} = ${fmtMoney(l.precio * l.qty)}`).join('\n');
  return `━━━━━━━━━━━━━━━━━━━━━━━━━━━
🛒 VENTASPRO — PEDIDO
━━━━━━━━━━━━━━━━━━━━━━━━━━━
Nº Pedido: ${p.numPedido}
Cliente:   ${p.clienteNombre} (${p.clienteCodigo})
Comercial: ${p.comercial}
Fecha:     ${fmtDate(p.fecha)}
Entrega:   ${p.fechaEntrega ? fmtDate(p.fechaEntrega) : '—'}
Estado:    ${p.estado.toUpperCase()}
Dirección: ${p.direccion || '—'}
━━━━━━━━━━━━━━━━━━━━━━━━━━━
ARTÍCULOS:
${lineas}
━━━━━━━━━━━━━━━━━━━━━━━━━━━
TOTAL: ${fmtMoney(p.total)}
━━━━━━━━━━━━━━━━━━━━━━━━━━━
${p.notas ? 'Notas: ' + p.notas : ''}`;
}

function copiarPedido() {
  const id = document.getElementById('shareModal').dataset.pedidoId;
  const texto = generarTextoPedido(id);
  navigator.clipboard.writeText(texto).then(() => toast('📋 Copiado al portapapeles'));
}

function compartirWhatsApp() {
  const id = document.getElementById('shareModal').dataset.pedidoId;
  const texto = generarTextoPedido(id);
  window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank');
}

function compartirEmail() {
  const id = document.getElementById('shareModal').dataset.pedidoId;
  const p = DB.arr('pedidos').find(x => x.id === id);
  const texto = generarTextoPedido(id);
  window.open(`mailto:?subject=Pedido ${p?.numPedido || ''}&body=${encodeURIComponent(texto)}`, '_blank');
}

function imprimirPedido() {
  const id = document.getElementById('shareModal').dataset.pedidoId || document.getElementById('viewPedidoModal').dataset.pedidoId;
  const p = DB.arr('pedidos').find(x => x.id === id);
  if (!p) return;
  const win = window.open('', '_blank');
  win.document.write(`<!DOCTYPE html><html lang="es"><head>
    <meta charset="UTF-8"/>
    <title>Pedido ${p.numPedido}</title>
    <style>
      body { font-family: Arial, sans-serif; padding: 2cm; color: #111; font-size: 12pt; }
      h1 { font-size: 20pt; margin-bottom: 0.5rem; }
      .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 0.4rem; margin: 1rem 0; font-size: 11pt; }
      .meta span { color: #666; }
      table { width: 100%; border-collapse: collapse; margin: 1rem 0; }
      th { background: #f0f0f0; padding: 0.5rem; text-align: left; font-size: 10pt; border-bottom: 2px solid #ccc; }
      td { padding: 0.5rem; border-bottom: 1px solid #eee; font-size: 11pt; }
      .total { text-align: right; font-size: 16pt; font-weight: bold; margin-top: 1rem; }
      .badge { background: #e8f5e9; color: #2e7d32; padding: 0.15rem 0.5rem; border-radius: 4px; font-size: 10pt; }
      .footer { margin-top: 2rem; font-size: 9pt; color: #999; border-top: 1px solid #eee; padding-top: 0.5rem; }
      @media print { button { display: none; } }
    </style>
  </head><body>
    <h1>🛒 VentasPro — ${p.numPedido}</h1>
    <div class="meta">
      <div><span>Cliente:</span> <strong>${p.clienteNombre}</strong></div>
      <div><span>Código:</span> ${p.clienteCodigo}</div>
      <div><span>Comercial:</span> ${p.comercial}</div>
      <div><span>Fecha pedido:</span> ${fmtDate(p.fecha)}</div>
      <div><span>Fecha entrega:</span> ${p.fechaEntrega ? fmtDate(p.fechaEntrega) : '—'}</div>
      <div><span>Estado:</span> <span class="badge">${p.estado.toUpperCase()}</span></div>
      <div style="grid-column:1/-1"><span>Dirección:</span> ${p.direccion || '—'}</div>
    </div>
    <table>
      <thead><tr><th>Código</th><th>Artículo</th><th>Cantidad</th><th>Precio ud.</th><th>Total línea</th></tr></thead>
      <tbody>
        ${p.lineas.map(l => `<tr>
          <td>${l.codigo}</td><td>${l.nombre}</td>
          <td>${l.qty} ${l.unidad}</td>
          <td>${fmtMoney(l.precio)}</td>
          <td><strong>${fmtMoney(l.precio * l.qty)}</strong></td>
        </tr>`).join('')}
      </tbody>
    </table>
    <div class="total">TOTAL: ${fmtMoney(p.total)}</div>
    ${p.notas ? `<div style="margin-top:1rem;background:#f9f9f9;padding:0.75rem;border-radius:6px;font-size:11pt"><em>📝 ${p.notas}</em></div>` : ''}
    <div class="footer">VentasPro v2.1 · Generado el ${new Date().toLocaleString('es-ES')}</div>
    <br><button onclick="window.print()" style="padding:0.5rem 1.5rem;background:#7c3aed;color:#fff;border:none;border-radius:6px;font-size:12pt;cursor:pointer">🖨️ Imprimir</button>
  </body></html>`);
  win.document.close();
}

// ── CLIENTES ─────────────────────────────────────────────
function renderClientes() {
  const q = val('cliSearch').toLowerCase();
  const clis = DB.arr('clientes').filter(c =>
    !q || c.codigo.toLowerCase().includes(q) || c.nombre.toLowerCase().includes(q) ||
    (c.ciudad||'').toLowerCase().includes(q) || (c.cif||'').toLowerCase().includes(q)
  );
  const el = document.getElementById('clientesTable');
  if (!clis.length) { el.innerHTML = '<div class="empty-state"><div class="icon">👥</div><p>Sin clientes</p></div>'; return; }
  el.innerHTML = `<table class="data-table">
    <thead><tr><th>Código</th><th>Nombre</th><th>CIF/NIF</th><th>Ciudad</th><th>Teléfono</th><th>Email</th><th>Acciones</th></tr></thead>
    <tbody>
    ${clis.map(c => `<tr>
      <td><span class="badge badge-proceso">${c.codigo}</span></td>
      <td><div style="font-weight:700">${c.nombre}</div>${c.dir ? `<div style="color:var(--muted);font-size:0.72rem">${c.dir}</div>` : ''}</td>
      <td style="font-family:var(--mono);font-size:0.75rem">${c.cif||'—'}</td>
      <td>${c.ciudad||'—'}</td>
      <td>${c.tel||'—'}</td>
      <td style="font-size:0.78rem">${c.email||'—'}</td>
      <td><div class="actions-cell">
        <button class="btn btn-ghost btn-sm btn-icon" onclick="openClienteModal('${c.id}')" title="Editar">✏️</button>
        <button class="btn btn-danger btn-sm btn-icon" onclick="deleteCliente('${c.id}')" title="Eliminar" data-btnkey="btn-del-cliente">🗑</button>
      </div></td>
    </tr>`).join('')}
    </tbody></table>`;
  applyHiddenButtons();
}

function openClienteModal(id) {
  editingId.cliente = id || null;
  setTxt('cliModalTitle', id ? 'Editar Cliente' : 'Nuevo Cliente');
  hideError('cliError');
  if (id) {
    const c = DB.arr('clientes').find(x => x.id === id);
    setVal('cliCodigo', c.codigo); setVal('cliNombre', c.nombre); setVal('cliCif', c.cif||'');
    setVal('cliTel', c.tel||''); setVal('cliDir', c.dir||''); setVal('cliCiudad', c.ciudad||'');
    setVal('cliCp', c.cp||''); setVal('cliEmail', c.email||''); setVal('cliNotas', c.notas||'');
  } else {
    ['cliCodigo','cliNombre','cliCif','cliTel','cliDir','cliCiudad','cliCp','cliEmail','cliNotas'].forEach(id => setVal(id, ''));
  }
  openModal('clienteModal');
}

function saveCliente() {
  const codigo = val('cliCodigo').trim().toUpperCase();
  const nombre = val('cliNombre').trim();
  if (!codigo || !nombre) { showError('cliError', 'Código y nombre son obligatorios'); return; }
  const clis = DB.arr('clientes');
  const dup = clis.find(c => c.codigo === codigo && c.id !== editingId.cliente);
  if (dup) { showError('cliError', 'Ese código de cliente ya existe'); return; }
  const cli = {
    id: editingId.cliente || uid(), codigo, nombre,
    cif: val('cliCif'), tel: val('cliTel'), dir: val('cliDir'),
    ciudad: val('cliCiudad'), cp: val('cliCp'), email: val('cliEmail'), notas: val('cliNotas'),
  };
  if (editingId.cliente) DB.set('clientes', clis.map(c => c.id === editingId.cliente ? cli : c));
  else { clis.push(cli); DB.set('clientes', clis); }
  closeAllModals(); renderClientes();
  toast(editingId.cliente ? '✅ Cliente actualizado' : '✅ Cliente añadido');
}

function deleteCliente(id) {
  if (!confirm('¿Eliminar este cliente?')) return;
  DB.set('clientes', DB.arr('clientes').filter(c => c.id !== id));
  renderClientes(); toast('🗑 Cliente eliminado');
}

// ── ARTÍCULOS ────────────────────────────────────────────
function renderArticulos() {
  const q = val('artTabSearch').toLowerCase();
  const arts = DB.arr('articulos').filter(a =>
    !q || a.codigo.toLowerCase().includes(q) || a.nombre.toLowerCase().includes(q) || (a.categoria||'').toLowerCase().includes(q)
  );
  const el = document.getElementById('articulosTable');
  if (!arts.length) { el.innerHTML = '<div class="empty-state"><div class="icon">📦</div><p>Sin artículos</p></div>'; return; }
  el.innerHTML = `<table class="data-table">
    <thead><tr><th>Código</th><th>Nombre</th><th>Categoría</th><th>Precio</th><th>Unidad</th><th>Stock</th><th>Acciones</th></tr></thead>
    <tbody>
    ${arts.map(a => {
      const s = parseInt(a.stock || 0);
      const sc = s < 0 ? 'color:var(--danger);font-weight:700' : s === 0 ? 'color:var(--warn)' : s <= 5 ? 'color:var(--warn)' : 'color:var(--success)';
      return `<tr>
        <td><span class="badge badge-enviado">${a.codigo}</span></td>
        <td><div style="font-weight:700">${a.nombre}</div>${a.desc ? `<div style="color:var(--muted);font-size:0.72rem">${a.desc}</div>` : ''}</td>
        <td>${a.categoria||'—'}</td>
        <td style="font-family:var(--mono);font-weight:700;color:var(--accent2)">${fmtMoney(a.precio)}</td>
        <td>${a.unidad}</td>
        <td style="font-family:var(--mono);${sc}">${s < 0 ? '⚠️ ' : ''}${a.stock} ${a.unidad}</td>
        <td><div class="actions-cell">
          <button class="btn btn-ghost btn-sm btn-icon" onclick="openArticuloModal('${a.id}')" title="Editar">✏️</button>
          <button class="btn btn-danger btn-sm btn-icon" onclick="deleteArticulo('${a.id}')" title="Eliminar" data-btnkey="btn-del-articulo">🗑</button>
        </div></td>
      </tr>`;
    }).join('')}
    </tbody></table>`;
  applyHiddenButtons();
}

function openArticuloModal(id) {
  editingId.articulo = id || null;
  setTxt('artModalTitle', id ? 'Editar Artículo' : 'Nuevo Artículo');
  hideError('artError');
  if (id) {
    const a = DB.arr('articulos').find(x => x.id === id);
    setVal('artCodigo', a.codigo); setVal('artNombre', a.nombre); setVal('artCategoria', a.categoria||'');
    setVal('artUnidad', a.unidad||'ud'); setVal('artPrecio', a.precio); setVal('artStock', a.stock); setVal('artDesc', a.desc||'');
  } else {
    ['artCodigo','artNombre','artCategoria','artPrecio','artStock','artDesc'].forEach(id => setVal(id, ''));
    setVal('artUnidad', 'ud');
  }
  openModal('articuloModal');
}

function saveArticulo() {
  const codigo = val('artCodigo').trim().toUpperCase();
  const nombre = val('artNombre').trim();
  const precio = parseFloat(val('artPrecio'));
  if (!codigo || !nombre || isNaN(precio)) { showError('artError', 'Código, nombre y precio son obligatorios'); return; }
  const arts = DB.arr('articulos');
  const dup = arts.find(a => a.codigo === codigo && a.id !== editingId.articulo);
  if (dup) { showError('artError', 'Ese código ya existe'); return; }
  const art = {
    id: editingId.articulo || uid(), codigo, nombre, precio,
    categoria: val('artCategoria'), unidad: val('artUnidad'),
    stock: parseInt(val('artStock')) || 0, desc: val('artDesc'),
  };
  if (editingId.articulo) DB.set('articulos', arts.map(a => a.id === editingId.articulo ? art : a));
  else { arts.push(art); DB.set('articulos', arts); }
  closeAllModals(); renderArticulos();
  toast(editingId.articulo ? '✅ Artículo actualizado' : '✅ Artículo añadido');
}

function deleteArticulo(id) {
  if (!confirm('¿Eliminar este artículo?')) return;
  DB.set('articulos', DB.arr('articulos').filter(a => a.id !== id));
  renderArticulos(); toast('🗑 Artículo eliminado');
}

// ── USUARIOS (ADMIN) ─────────────────────────────────────
function renderUsuarios() {
  if (currentUser.role !== 'admin') return;
  const users = DB.arr('users');
  const el = document.getElementById('usuariosTable');
  el.innerHTML = `<table class="data-table">
    <thead><tr><th>Usuario</th><th>Nombre</th><th>Email</th><th>Rol</th><th>Estado</th><th>Creado</th><th>Acciones</th></tr></thead>
    <tbody>
    ${users.map(u => `<tr style="${u.cancelado ? 'opacity:0.5' : ''}">
      <td><span style="font-family:var(--mono);font-size:0.8rem">${u.username}</span></td>
      <td style="font-weight:700">${u.nombre}</td>
      <td style="font-size:0.78rem">${u.email||'—'}</td>
      <td><span class="badge ${u.role==='admin'?'badge-enviado':'badge-proceso'}">${u.role}</span></td>
      <td>${u.cancelado
        ? '<span class="badge badge-cancelado">⛔ Cancelado</span>'
        : '<span class="badge badge-entregado">✅ Activo</span>'}</td>
      <td style="font-size:0.75rem;color:var(--muted)">${fmtDate(u.creado)}</td>
      <td><div class="actions-cell">
        ${u.id !== currentUser.id ? `
          <button class="btn btn-ghost btn-sm" onclick="toggleRolUser('${u.id}')" title="Cambiar rol" style="font-size:0.7rem">
            ${u.role==='admin'?'→ comercial':'→ admin'}
          </button>
          <button class="btn ${u.cancelado ? 'btn-success' : 'btn-ghost'} btn-sm btn-icon" onclick="toggleCancelarUser('${u.id}')" title="${u.cancelado ? 'Reactivar' : 'Cancelar'}">
            ${u.cancelado ? '✅' : '⛔'}
          </button>
          <button class="btn btn-danger btn-sm btn-icon" onclick="deleteUser('${u.id}')" title="Eliminar">🗑</button>
        ` : '<span style="color:var(--muted);font-size:0.75rem">(tú)</span>'}
      </div></td>
    </tr>`).join('')}
    </tbody></table>`;
}

function toggleRolUser(id) {
  const users = DB.arr('users').map(u => u.id === id ? { ...u, role: u.role === 'admin' ? 'comercial' : 'admin' } : u);
  DB.set('users', users); renderUsuarios(); toast('Rol actualizado');
}

function toggleCancelarUser(id) {
  const users = DB.arr('users');
  const u = users.find(x => x.id === id);
  if (!u) return;
  const action = u.cancelado ? 'reactivar' : 'cancelar';
  if (!confirm(`¿Deseas ${action} el acceso de ${u.nombre}?`)) return;
  DB.set('users', users.map(x => x.id === id ? { ...x, cancelado: !x.cancelado } : x));
  renderUsuarios();
  toast(u.cancelado ? `✅ Usuario ${u.nombre} reactivado` : `⛔ Usuario ${u.nombre} cancelado`);
}

function deleteUser(id) {
  if (!confirm('¿Eliminar este usuario permanentemente?')) return;
  DB.set('users', DB.arr('users').filter(u => u.id !== id));
  renderUsuarios(); toast('🗑 Usuario eliminado');
}

// ── ADMIN PANEL ──────────────────────────────────────────
function renderAdminPanel() {
  if (currentUser.role !== 'admin') return;
  // Theme selector
  const currentTheme = DB.get('theme') || 'purple';
  document.querySelectorAll('.theme-dot').forEach(d => {
    d.classList.toggle('active', d.dataset.theme === currentTheme);
  });
  renderButtonControl();
}

// ── PERFIL ───────────────────────────────────────────────
function loadPerfil() {
  setVal('profNombre', currentUser.nombre);
  setVal('profEmail', currentUser.email || '');
  setVal('profPassActual', ''); setVal('profPassNueva', ''); setVal('profPassConf', '');
  hideError('profMsg');
}
function savePerfil() {
  const nombre = val('profNombre').trim();
  if (!nombre) { showError('profMsg', 'El nombre no puede estar vacío'); return; }

  const passActual = val('profPassActual');
  const passNueva  = val('profPassNueva');
  const passConf   = val('profPassConf');

  if (passNueva || passActual) {
    if (passActual !== currentUser.password) { showError('profMsg', 'La contraseña actual es incorrecta'); return; }
    if (passNueva.length < 6) { showError('profMsg', 'La nueva contraseña debe tener al menos 6 caracteres'); return; }
    if (passNueva !== passConf) { showError('profMsg', 'Las contraseñas no coinciden'); return; }
  }

  const users = DB.arr('users').map(u => {
    if (u.id !== currentUser.id) return u;
    const updated = { ...u, nombre, email: val('profEmail') };
    if (passNueva) updated.password = passNueva;
    return updated;
  });
  DB.set('users', users);
  currentUser = users.find(u => u.id === currentUser.id);
  setupUI();
  hideError('profMsg');
  toast('✅ Perfil actualizado');
}

// ── IMPORT EXCEL ─────────────────────────────────────────
function importExcel(target) {
  importTarget = target;
  importData = null;
  setTxt('importTitle', 'Importar ' + (target === 'clientes' ? 'Clientes' : 'Artículos') + ' desde Excel');
  const info = target === 'clientes'
    ? '📋 Columnas: <strong>codigo, nombre, cif, tel, dir, ciudad, cp, email, notas</strong>'
    : '📋 Columnas: <strong>codigo, nombre, categoria, unidad, precio, stock, desc</strong>';
  document.getElementById('importInfo').innerHTML = info;
  document.getElementById('importPreview').innerHTML = '';
  document.getElementById('importConfirmBtn').style.display = 'none';
  setVal('importFile', '');
  openModal('importModal');
}

function handleImport() {
  const file = document.getElementById('importFile').files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      let rows = [];
      if (file.name.endsWith('.csv')) {
        const text = new TextDecoder().decode(e.target.result);
        const lines = text.trim().split('\n');
        const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/['"]/g,''));
        rows = lines.slice(1).map(l => {
          const vals = l.split(',').map(v => v.trim().replace(/['"]/g,''));
          return Object.fromEntries(headers.map((h, i) => [h, vals[i] || '']));
        });
      } else {
        const wb = XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
        rows = rows.map(r => Object.fromEntries(Object.entries(r).map(([k,v]) => [k.toLowerCase().trim(), String(v).trim()])));
      }
      importData = rows;
      const preview = rows.slice(0, 5);
      const headers = Object.keys(preview[0] || {});
      document.getElementById('importPreview').innerHTML = `
        <div style="margin-top:0.75rem;font-size:0.78rem;color:var(--muted);margin-bottom:0.4rem">${rows.length} filas detectadas. Vista previa (primeras 5):</div>
        <div style="overflow-x:auto"><table class="data-table">
          <thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead>
          <tbody>${preview.map(r=>`<tr>${headers.map(h=>`<td>${r[h]||''}</td>`).join('')}</tr>`).join('')}</tbody>
        </table></div>`;
      document.getElementById('importConfirmBtn').style.display = 'inline-flex';
    } catch(err) {
      document.getElementById('importPreview').innerHTML = '<div class="error-msg">Error al leer el archivo: ' + err.message + '</div>';
    }
  };
  reader.readAsArrayBuffer(file);
}

function confirmImport() {
  if (!importData || !importTarget) return;
  let imported = 0, errors = 0;
  const existing = DB.arr(importTarget);

  importData.forEach(row => {
    try {
      if (importTarget === 'clientes') {
        const codigo = (row.codigo || row['código'] || '').toString().trim().toUpperCase();
        const nombre = (row.nombre || '').toString().trim();
        if (!codigo || !nombre) { errors++; return; }
        const idx = existing.findIndex(c => c.codigo === codigo);
        const cli = { id: idx >= 0 ? existing[idx].id : uid(), codigo, nombre, cif: row.cif||'', tel: row.tel||row.telefono||'', dir: row.dir||row.dirección||row.direccion||'', ciudad: row.ciudad||'', cp: row.cp||'', email: row.email||'', notas: row.notas||'' };
        if (idx >= 0) existing[idx] = cli; else existing.push(cli);
        imported++;
      } else {
        const codigo = (row.codigo || row['código'] || '').toString().trim().toUpperCase();
        const nombre = (row.nombre || '').toString().trim();
        const precio = parseFloat(row.precio || 0);
        if (!codigo || !nombre || isNaN(precio)) { errors++; return; }
        const idx = existing.findIndex(a => a.codigo === codigo);
        const art = { id: idx >= 0 ? existing[idx].id : uid(), codigo, nombre, precio, categoria: row.categoria||'', unidad: row.unidad||'ud', stock: parseInt(row.stock)||0, desc: row.desc||row.descripcion||row.descripción||'' };
        if (idx >= 0) existing[idx] = art; else existing.push(art);
        imported++;
      }
    } catch { errors++; }
  });

  DB.set(importTarget, existing);
  closeAllModals();
  if (importTarget === 'clientes') renderClientes(); else renderArticulos();
  toast(`✅ ${imported} registros importados${errors ? ', ' + errors + ' errores' : ''}`);
}

// ── MODAL HELPERS ────────────────────────────────────────
function openModal(id) {
  document.getElementById('modalOverlay').classList.add('open');
  document.getElementById(id).classList.add('open');
}
function closeAllModals() {
  document.getElementById('modalOverlay').classList.remove('open');
  document.querySelectorAll('.modal').forEach(m => m.classList.remove('open'));
}

// ── MISC HELPERS ─────────────────────────────────────────
function val(id) { const el = document.getElementById(id); return el ? el.value : ''; }
function setVal(id, v) { const el = document.getElementById(id); if (el) el.value = v ?? ''; }
function setTxt(id, v) { const el = document.getElementById(id); if (el) el.textContent = v ?? ''; }
function showError(id, msg) { const el = document.getElementById(id); if (el) { el.textContent = msg; el.style.display = 'block'; } }
function hideError(id) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }

function toast(msg, type = '') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = type ? type : '';
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2800);
}

function togglePass(inputId, btn) {
  const el = document.getElementById(inputId);
  if (!el) return;
  el.type = el.type === 'password' ? 'text' : 'password';
  btn.textContent = el.type === 'password' ? '👁' : '🙈';
}

function badgeEstado(e) {
  const labels = { pendiente:'⏳ Pendiente', proceso:'🔄 Proceso', enviado:'🚚 Enviado', entregado:'✅ Entregado', cancelado:'❌ Cancelado' };
  return `<span class="badge badge-${e}">${labels[e]||e}</span>`;
}
