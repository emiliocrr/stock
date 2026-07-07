const STATE = {
  sessionId: null,
  empresa: '01',
  productoActual: null,
  rotacionData: null,
  rotacionSort: { col: null, asc: true },
  listaActual: '',
  token: null,
};

function genSessionId() {
  return 'sess_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// ── TEMA CLARO/OSCURO ─────────────────────────
function toggleTheme() {
  const nuevo = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', nuevo);
  localStorage.setItem('sq_theme', nuevo);
}

(function initTheme() {
  if (localStorage.getItem('sq_theme') === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
  }
})();

// ── LOGIN ─────────────────────────────────────
async function doLogin() {
  const usuario = document.getElementById('login-user').value.trim();
  const clave   = document.getElementById('login-pass').value;
  const btnTxt  = document.getElementById('login-btn-txt');
  const spinner = document.getElementById('login-spinner');
  const error   = document.getElementById('login-error');

  if (!usuario || !clave) {
    error.textContent = 'Ingresa usuario y clave.';
    error.classList.remove('hidden');
    return;
  }

  btnTxt.textContent = 'Ingresando…';
  spinner.classList.remove('hidden');
  error.classList.add('hidden');

  try {
    const res  = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario, clave }),
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error);

    STATE.token = data.token;
    localStorage.setItem('sq_token', data.token);

    document.getElementById('modal-login').classList.remove('active');
    document.getElementById('modal-conexion').classList.add('active');
  } catch (err) {
    error.textContent = err.message;
    error.classList.remove('hidden');
  } finally {
    btnTxt.textContent = 'Ingresar';
    spinner.classList.add('hidden');
  }
}

function apiFetch(url, options = {}) {
  const token = STATE.token || localStorage.getItem('sq_token');
  return fetch(url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      'Authorization': `Bearer ${token}`,
    },
  });
}

// Verificar token guardado al cargar
(function checkToken() {
  const token = localStorage.getItem('sq_token');
  if (token) {
    STATE.token = token;
    document.getElementById('modal-login').classList.remove('active');
    document.getElementById('modal-conexion').classList.add('active');
  }
})();

// ── HISTORIAL ────────────────────────────────────────
function guardarConexion(server, port, empresa, database, user, password) {
  const historial = JSON.parse(localStorage.getItem('sq_historial') || '[]');
  const nueva = { server, port, empresa, database, user, password, fecha: new Date().toLocaleDateString('es-CL') };
  const idx = historial.findIndex(h => h.database === database && h.server === server);
  if (idx >= 0) historial.splice(idx, 1);
  historial.unshift(nueva);
  localStorage.setItem('sq_historial', JSON.stringify(historial.slice(0, 10)));
}

function renderHistorial() {
  const historial = JSON.parse(localStorage.getItem('sq_historial') || '[]');
  const lista = document.getElementById('historial-lista');
  const vacio = document.getElementById('historial-vacio');

  if (historial.length === 0) {
    lista.innerHTML = '';
    vacio.classList.remove('hidden');
    return;
  }
  vacio.classList.add('hidden');
  lista.innerHTML = historial.map((h, i) => `
    <div class="hist-item">
      <div class="hist-info">
        <div class="hist-db">${esc(h.user)}</div>
        <div class="hist-meta">${esc(h.server)}:${esc(h.port || '1433')} · Empresa ${esc(h.empresa || '01')} · ${esc(h.database)} · ${esc(h.fecha)}</div>
      </div>
      <div class="hist-actions">
        <button class="btn-hist-connect" onclick="conectarDesdeHistorial(${i})">Conectar</button>
        <button class="btn-hist-delete" onclick="eliminarHistorial(${i})">✕</button>
      </div>
    </div>
  `).join('');
}

function eliminarHistorial(idx) {
  const historial = JSON.parse(localStorage.getItem('sq_historial') || '[]');
  historial.splice(idx, 1);
  localStorage.setItem('sq_historial', JSON.stringify(historial));
  renderHistorial();
}

async function conectarDesdeHistorial(idx) {
  const historial = JSON.parse(localStorage.getItem('sq_historial') || '[]');
  const h = historial[idx];
  if (!h) return;

  document.getElementById('inp-server').value  = h.server;
  document.getElementById('inp-port').value    = h.port || '1433';
  document.getElementById('inp-empresa').value = h.empresa || '01';
  document.getElementById('inp-db').value      = h.database;
  document.getElementById('inp-user').value    = h.user;
  document.getElementById('inp-pass').value    = h.password;

  switchTab('nueva');
  await conectar();
}

function switchTab(tab) {
  document.getElementById('tab-nueva').classList.toggle('hidden', tab !== 'nueva');
  document.getElementById('tab-historial').classList.toggle('hidden', tab !== 'historial');
  document.querySelectorAll('.modal-tab').forEach((t, i) => {
    t.classList.toggle('active', (i === 0 && tab === 'nueva') || (i === 1 && tab === 'historial'));
  });
  if (tab === 'historial') renderHistorial();
}

// ── CONEXIÓN ──────────────────────────────────────────
async function conectar() {
  const server   = document.getElementById('inp-server').value.trim();
  const port     = document.getElementById('inp-port').value.trim();
  const empresa  = document.getElementById('inp-empresa').value.trim() || '01';
  const database = document.getElementById('inp-db').value.trim();
  const user     = document.getElementById('inp-user').value.trim();
  const password = document.getElementById('inp-pass').value;

  const errEl   = document.getElementById('error-conexion');
  const btnTxt  = document.getElementById('btn-conectar-txt');
  const spinner = document.getElementById('spinner-conexion');

  errEl.classList.add('hidden');

  if (!server || !database || !user || !password) {
    errEl.textContent = 'Completa todos los campos obligatorios.';
    errEl.classList.remove('hidden');
    return;
  }

  btnTxt.textContent = 'Conectando…';
  spinner.classList.remove('hidden');
  document.getElementById('btn-conectar').disabled = true;

  STATE.sessionId = genSessionId();
  STATE.empresa = empresa;

  try {
    const res = await apiFetch('/api/conectar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ server, port, database, user, password, sessionId: STATE.sessionId }),
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error);

    guardarConexion(server, port, empresa, database, user, password);

    document.getElementById('tag-db').textContent = `${data.server} › ${data.database}`;
    document.getElementById('modal-conexion').classList.remove('active');
    document.getElementById('app').classList.remove('hidden');

    await cargarListas();

  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove('hidden');
  } finally {
    btnTxt.textContent = 'Conectar';
    spinner.classList.add('hidden');
    document.getElementById('btn-conectar').disabled = false;
  }
}

async function cargarListas() {
  try {
    const params = new URLSearchParams({ sessionId: STATE.sessionId, empresa: STATE.empresa });
    const res  = await apiFetch(`/api/listas?${params}`);
    const data = await res.json();
    if (!data.ok) return;

    const sel = document.getElementById('sel-lista');
    sel.innerHTML = '<option value="">— Sin precio —</option>';
    data.data.forEach(item => {
      const opt = document.createElement('option');
      opt.value = item.kolt;
      opt.textContent = item.nombre ? `${item.kolt} — ${item.nombre}` : item.kolt;
      sel.appendChild(opt);
    });

    if (data.data.length > 0) {
      sel.value = data.data[0].kolt;
      STATE.listaActual = data.data[0].kolt;
    }
  } catch (err) {
    console.error('Error cargando listas:', err);
  }
}

function cambiarLista() {
  STATE.listaActual = document.getElementById('sel-lista').value;
  const tablaWrap    = document.getElementById('tabla-productos-wrap');
  const panelDetalle = document.getElementById('panel-detalle');
  if (!panelDetalle.classList.contains('hidden') && STATE.productoActual) {
    refrescarPrecioDetalle();
  } else if (!tablaWrap.classList.contains('hidden')) {
    buscarProductos();
  }
}

async function refrescarPrecioDetalle() {
  const producto = STATE.productoActual;
  if (!producto) return;
  try {
    const params = new URLSearchParams({
      sessionId: STATE.sessionId,
      empresa: STATE.empresa,
      buscar: producto.codigo,
      lista: STATE.listaActual,
    });
    const res  = await apiFetch(`/api/productos?${params}`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error);
    const actualizado = data.data.find(p => p.codigo === producto.codigo);
    if (actualizado) {
      STATE.productoActual = { ...producto, ...actualizado };
      verDetalle(STATE.productoActual);
    }
  } catch (err) {
    console.error('Error refrescando precio:', err);
  }
}

async function desconectar() {
  if (STATE.sessionId) {
    await apiFetch('/api/desconectar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: STATE.sessionId }),
    }).catch(() => {});
  }
  STATE.sessionId = null;
  STATE.productoActual = null;
  STATE.listaActual = '';
  document.getElementById('app').classList.add('hidden');
  document.getElementById('tabla-productos-wrap').classList.add('hidden');
  document.getElementById('panel-detalle').classList.add('hidden');
  document.getElementById('inp-buscar').value = '';
  document.getElementById('modal-conexion').classList.add('active');
}

function cerrarSesion() {
  STATE.token = null;
  localStorage.removeItem('sq_token');
  localStorage.removeItem('sq_historial');
  document.getElementById('app').classList.add('hidden');
  document.getElementById('modal-conexion').classList.remove('active');
  document.getElementById('modal-login').classList.add('active');
}

async function buscarProductos() {
  const buscar    = document.getElementById('inp-buscar').value.trim();
  const estadoEl  = document.getElementById('estado-busqueda');
  const tablaWrap = document.getElementById('tabla-productos-wrap');
  const tbody     = document.getElementById('tbody-productos');
  const detalle   = document.getElementById('panel-detalle');

  detalle.classList.add('hidden');
  tablaWrap.classList.add('hidden');
  estadoEl.textContent = 'Buscando…';
  estadoEl.classList.remove('hidden');

  try {
    const params = new URLSearchParams({
      sessionId: STATE.sessionId,
      empresa: STATE.empresa,
      buscar,
      lista: STATE.listaActual,
    });
    const res  = await apiFetch(`/api/productos?${params}`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error);

    const rows = data.data;
    estadoEl.textContent = `${rows.length} producto(s) encontrado(s)`;

    tbody.innerHTML = '';
    rows.forEach(p => {
      const stTeo = parseFloat(p.stock_teorico_u1) || 0;
      const clase = stTeo > 10 ? 'ok' : stTeo > 0 ? 'warn' : 'bad';
      const precio = p.precio_u1 != null ? fmtPrice(p.precio_u1) : '—';

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><span class="mono-tag">${esc(p.codigo)}</span></td>
        <td>${esc(p.nombre)}</td>
        <td>${esc(p.unidad1 || '')} / ${esc(p.unidad2 || '')}</td>
        <td class="num">${fmt(p.stock_fisico_u1)}</td>
        <td class="num">${fmt(p.stock_comprometido_u1)}</td>
        <td class="num">${fmt(p.stock_pedido_u1)}</td>
        <td class="num"><span class="${clase}">${fmt(stTeo)}</span></td>
        <td class="num">${precio !== '—' ? `<span class="price-badge">${precio}</span>` : '—'}</td>
        <td><button class="btn-detalle" onclick='verDetalle(${JSON.stringify(p)})'>Ver detalle</button></td>
      `;
      tbody.appendChild(tr);
    });

    if (rows.length > 0) tablaWrap.classList.remove('hidden');

  } catch (err) {
    estadoEl.textContent = '⚠ ' + err.message;
  }
}

function verDetalle(producto) {
  STATE.productoActual = producto;

  document.getElementById('tabla-productos-wrap').classList.add('hidden');
  document.getElementById('panel-detalle').classList.remove('hidden');
  document.getElementById('estado-busqueda').classList.add('hidden');

  document.getElementById('detalle-codigo').textContent = producto.codigo;
  document.getElementById('detalle-nombre').textContent = producto.nombre;

  const u1 = producto.unidad1 || 'U1';
  const u2 = producto.unidad2 || 'U2';

  const cards = [
    { label: `Stock Físico (${u1})`,  value: producto.stock_fisico_u1,  sub: 'Unidad primaria' },
    { label: `Stock Teórico (${u1})`, value: producto.stock_teorico_u1, sub: 'Físico - Comp. + Pedido', coloreado: true },
    { label: `Stock Físico (${u2})`,  value: producto.stock_fisico_u2,  sub: 'Unidad complementaria' },
    { label: `Stock Teórico (${u2})`, value: producto.stock_teorico_u2, sub: 'Físico - Comp. + Pedido', coloreado: true },
  ];

  if (producto.precio_u1 != null) {
    cards.push({ label: `Precio Venta (${u1})`, value: producto.precio_u1, sub: STATE.listaActual, precio: true });
  }
  if (producto.precio_u2 != null) {
    cards.push({ label: `Precio Venta (${u2})`, value: producto.precio_u2, sub: STATE.listaActual, precio: true });
  }

  const grid = document.getElementById('cards-stock');
  grid.innerHTML = cards.map(c => {
    const v = parseFloat(c.value) || 0;
    let clase = '';
    if (c.coloreado) clase = v > 10 ? 'ok' : v > 0 ? 'warn' : 'bad';
    const display = c.precio ? fmtPrice(v) : fmt(v);
    return `
      <div class="stock-card">
        <div class="card-label">${c.label}</div>
        <div class="card-value ${clase}">${display}</div>
        <div class="card-sub">${c.sub}</div>
      </div>
    `;
  }).join('');

  cargarVentas();
}

function cerrarDetalle() {
  document.getElementById('panel-detalle').classList.add('hidden');
  document.getElementById('tabla-productos-wrap').classList.remove('hidden');
  document.getElementById('estado-busqueda').classList.remove('hidden');
}

async function cargarVentas() {
  if (!STATE.productoActual) return;

  const dias     = document.getElementById('sel-dias').value;
  const codigo   = STATE.productoActual.codigo;
  const tbodyV   = document.getElementById('tbody-ventas');
  const estadoV  = document.getElementById('estado-ventas');
  const noVentas = document.getElementById('no-ventas');

  noVentas.classList.add('hidden');
  estadoV.textContent = 'Cargando ventas…';
  estadoV.classList.remove('hidden');
  tbodyV.innerHTML = '';
  const inpBuscarVenta = document.getElementById('inp-buscar-venta');
  if (inpBuscarVenta) inpBuscarVenta.value = '';

  try {
    const params = new URLSearchParams({ sessionId: STATE.sessionId, empresa: STATE.empresa, dias });
    const res  = await apiFetch(`/api/producto/${encodeURIComponent(codigo.trim())}/ventas?${params}`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error);

    const ventas = data.data;
    estadoV.textContent = `${ventas.length} venta(s) en los últimos ${dias} días`;

    if (ventas.length === 0) {
      noVentas.classList.remove('hidden');
      return;
    }

    const u1 = STATE.productoActual.unidad1 || 'U1';

    ventas.forEach(v => {
      const fecha       = fmtFecha(v.fecha_emision);

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><span class="tipo-doc">${esc(v.tipo_documento)}</span></td>
        <td class="num">${esc(v.numero_documento)}</td>
        <td>${fecha}</td>
        <td class="col-cliente" title="${esc(v.nombre_cliente || v.codigo_cliente || '-')}">${esc(v.nombre_cliente || v.codigo_cliente || '-')}</td>
        <td class="num">${fmt(v.cantidad_u1)} ${esc(u1)}</td>
        <td class="num">${v.cantidad_u2 != null && v.unidad2 ? fmt(v.cantidad_u2) + ' ' + esc(v.unidad2) : '-'}</td>
        <td class="num">${fmtPrice(v.precio_neto_unitario)}</td>
        <td class="num">${fmtPrice(v.precio_bruto_unitario)}</td>
        <td class="num">${fmtPrice(v.valor_neto_linea)}</td>
        <td class="num">${fmtPrice(v.valor_bruto_linea)}</td>
        <td>${esc(v.lista_precio || '-')}</td>
      `;
      tbodyV.appendChild(tr);
      // aplicar visibilidad de columnas
      colVisibles.forEach((vis, idx) => {
        if (!vis && tr.cells[idx]) tr.cells[idx].style.display = 'none';
      });
    });

  } catch (err) {
    estadoV.textContent = '⚠ ' + err.message;
  }
}

function filtrarVentas() {
  const q = document.getElementById('inp-buscar-venta').value.trim().toLowerCase();
  const filas = document.querySelectorAll('#tbody-ventas tr');
  filas.forEach(tr => {
    const num = tr.children[1] ? tr.children[1].textContent.toLowerCase() : '';
    tr.style.display = (!q || num.includes(q)) ? '' : 'none';
  });
}

function esc(str) {
  if (str == null) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function fmtFecha(val) {
  if (!val) return '—';
  const s = String(val).substring(0, 10); // "YYYY-MM-DD"
  const [y, m, d] = s.split('-');
  return `${d}-${m}-${y}`;
}

function fmt(val) {
  const n = parseFloat(val);
  if (isNaN(n)) return '—';
  return n.toLocaleString('es-CL', { maximumFractionDigits: 2 });
}

function fmtPrice(val) {
  const n = parseFloat(val);
  if (isNaN(n) || n === 0) return '—';
  return n.toLocaleString('es-CL', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

document.getElementById('inp-pass').addEventListener('keydown', e => {
  if (e.key === 'Enter') conectar();
});
document.getElementById('login-pass').addEventListener('keydown', e => {
  if (e.key === 'Enter') doLogin();
});

// ── PANEL COLUMNAS VENTAS ─────────────────────
const COL_NOMBRES = ['Tipo Doc','Número','Fecha','Cliente','Cantidad','Cantidad 2',
                     'Precio Neto Unit.','Precio Bruto Unit.','Total Neto','Total Bruto','Lista'];
const colVisibles = new Array(COL_NOMBRES.length).fill(true);

function initColPanel() {
  const panel = document.getElementById('col-panel');
  const titulo = panel.querySelector('.col-panel-title');
  panel.innerHTML = '';
  panel.appendChild(titulo);
  COL_NOMBRES.forEach((nombre, i) => {
    const row = document.createElement('div');
    row.className = 'col-toggle-row';
    row.innerHTML = `
      <span>${nombre}</span>
      <label class="toggle-switch">
        <input type="checkbox" ${colVisibles[i] ? 'checked' : ''} onchange="toggleCol(${i}, this.checked)"/>
        <span class="toggle-slider"></span>
      </label>`;
    panel.appendChild(row);
  });
}

function toggleColPanel() {
  const panel = document.getElementById('col-panel');
  if (panel.classList.contains('hidden')) {
    initColPanel();
    panel.classList.remove('hidden');
  } else {
    panel.classList.add('hidden');
  }
}

function toggleCol(idx, visible) {
  colVisibles[idx] = visible;
  const tabla = document.getElementById('tabla-ventas');
  tabla.querySelectorAll(`[data-col="${idx}"]`).forEach(el => {
    el.style.display = visible ? '' : 'none';
  });
  // Aplicar a todas las celdas de esa columna en tbody (por índice)
  tabla.querySelectorAll('tbody tr').forEach(tr => {
    const td = tr.cells[idx];
    if (td) td.style.display = visible ? '' : 'none';
  });
}

// Cerrar panel al hacer click fuera
document.addEventListener('click', e => {
  const wrap = document.getElementById('col-panel')?.closest('.col-toggle-wrap');
  if (wrap && !wrap.contains(e.target)) {
    document.getElementById('col-panel')?.classList.add('hidden');
  }
});

// ── VISTA ROTACIÓN ────────────────────────────
function switchVista(vista) {
  const esStock    = vista === 'stock';
  document.getElementById('nav-stock').classList.toggle('active', esStock);
  document.getElementById('nav-rotacion').classList.toggle('active', !esStock);
  document.querySelector('main').classList.toggle('hidden', !esStock);
  document.getElementById('vista-rotacion').classList.toggle('hidden', esStock);
}

async function buscarRotacion() {
  const dias      = document.getElementById('rot-dias').value;
  const ventaMin  = document.getElementById('rot-venta-min').value;
  const umbral    = document.getElementById('rot-umbral').value;
  const stockMin  = document.getElementById('rot-stock-min').value;
  const stockMax  = document.getElementById('rot-stock-max').value;
  const estado  = document.getElementById('rot-estado');
  const wrap    = document.getElementById('rot-tabla-wrap');
  const tbody   = document.getElementById('tbody-rotacion');

  estado.textContent = 'Buscando…';
  estado.classList.remove('hidden');
  wrap.classList.add('hidden');
  tbody.innerHTML = '';

  try {
    const params = new URLSearchParams({
      sessionId: STATE.sessionId,
      empresa:   STATE.empresa,
      dias,
      ...(ventaMin !== '' && { ventaMin }),
      ...(umbral   !== '' && { umbral }),
      ...(stockMin !== '' && { stockMin }),
      ...(stockMax !== '' && { stockMax }),
    });
    const res  = await apiFetch(`/api/rotacion?${params}`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error);

    const rows = data.data;
    estado.textContent = `${rows.length} producto(s) encontrado(s)`;
    STATE.rotacionData = rows;
    STATE.rotacionSort = { col: null, asc: true };
    renderRotacion(rows);

    wrap.classList.remove('hidden');
  } catch (err) {
    estado.textContent = '⚠ ' + err.message;
  }
}

function renderRotacion(rows) {
  const tbody = document.getElementById('tbody-rotacion');
  tbody.innerHTML = '';
  rows.forEach(p => {
    const vendido     = parseFloat(p.total_vendido) || 0;
    const sinVenta    = vendido === 0;
    const tr          = document.createElement('tr');
    tr.className      = sinVenta ? 'rot-sin-venta' : 'rot-baja';
    const ultimaVenta = fmtFecha(p.ultima_venta);
    tr.innerHTML = `
      <td><span class="mono-tag">${esc(p.codigo)}</span></td>
      <td>${esc(p.nombre)}</td>
      <td>${esc(p.unidad1 || '')}</td>
      <td class="num">${fmt(p.stock_fisico_u1)}</td>
      <td class="num">${fmt(p.stock_teorico_u1)}</td>
      <td class="num">${vendido === 0 ? '<span style="color:var(--danger)">Sin ventas</span>' : fmt(vendido)}</td>
      <td>${ultimaVenta}</td>
    `;
    tbody.appendChild(tr);
  });
}

function sortRotacion(col) {
  if (!STATE.rotacionData) return;
  const s = STATE.rotacionSort;
  s.asc = s.col === col ? !s.asc : true;
  s.col = col;

  // Actualizar indicadores en headers
  document.querySelectorAll('#tabla-rotacion thead th').forEach((th, i) => {
    th.classList.toggle('sort-asc',  i === col &&  s.asc);
    th.classList.toggle('sort-desc', i === col && !s.asc);
  });

  const sorted = [...STATE.rotacionData].sort((a, b) => {
    const vals = [
      [a.codigo,           b.codigo],
      [a.nombre,           b.nombre],
      [a.unidad1,          b.unidad1],
      [a.stock_fisico_u1,  b.stock_fisico_u1],
      [a.stock_teorico_u1, b.stock_teorico_u1],
      [a.total_vendido,    b.total_vendido],
      [a.ultima_venta,     b.ultima_venta],
    ][col];
    const va = vals[0] ?? '', vb = vals[1] ?? '';
    const na = parseFloat(va), nb = parseFloat(vb);
    const cmp = !isNaN(na) && !isNaN(nb) ? na - nb : String(va).localeCompare(String(vb));
    return s.asc ? cmp : -cmp;
  });
  renderRotacion(sorted);
}
