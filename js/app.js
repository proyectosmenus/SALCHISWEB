/* ===== CONFIG ===== */
const CONFIG = { whatsapp: '528662569229', moneda: '$' };

let productos = [], carrito = [], detalleId = null, detalleQty = 1, scrollGuardado = 0;
try { carrito = JSON.parse(localStorage.getItem('salchis_carrito') || '[]'); } catch (e) {}
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = n => CONFIG.moneda + Number(n).toFixed(2);

document.addEventListener('DOMContentLoaded', async () => {
  $('year').textContent = new Date().getFullYear();
  try {
    const r = await fetch('data/productos.json?v=' + Date.now());
    productos = (await r.json()).productos || [];
  } catch (e) { console.error(e); }
  carrito = carrito.map(i => { const p = productos.find(x => x.id === i.id); return p && !p.agotado ? { ...p, cantidad: i.cantidad } : null; }).filter(Boolean);
  render(); ui(); gestos(); iniciarInstalacion();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
});

/* ===== MENÚ ===== */
function tarjeta(p, i) {
  return `<article class="card" style="animation-delay:${Math.min(i, 12) * .05}s" onclick="abrirDetalle('${esc(p.id)}')">
    <div class="ph" style="background:${esc(p.color || '#FFC145')}">
      ${p.agotado ? '<span class="tag">Agotado</span>' : ''}
      ${p.imagen ? `<img src="${esc(p.imagen)}" alt="${esc(p.nombre)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">` : ''}
      <div class="fb" style="display:${p.imagen ? 'none' : 'flex'}">${esc(p.emoji || '🌭')}</div>
    </div>
    <div class="bd"><h3>${esc(p.nombre)}</h3><p class="desc">${esc(p.descripcion)}</p>
      <div class="ft"><span class="precio">${money(p.precio)}</span>
      <button class="add" ${p.agotado ? 'disabled' : ''} onclick="event.stopPropagation();agregar('${esc(p.id)}')" aria-label="Agregar">+</button></div></div>
  </article>`;
}
function render() {
  $('cargando').style.display = 'none';
  if (!productos.length) { $('productos').innerHTML = '<p class="vacio">Pronto tendremos el menú aquí 🍽️</p>'; $('menu').style.display = 'none'; return; }
  const grupos = {};
  productos.forEach(p => (grupos[p.categoria || 'Otros'] ||= []).push(p));
  const nombres = Object.keys(grupos);
  $('productos').innerHTML = nombres.map((c, k) => `
    <section class="sec" id="cat-${k}" data-k="${k}">
      ${nombres.length > 1 ? `<h2 class="sec-t">${esc(c)}</h2>` : ''}
      <div class="grid">${grupos[c].map(tarjeta).join('')}</div>
    </section>`).join('');
  const ch = $('filtros'), nav = $('menu');
  if (nombres.length < 2) { nav.style.display = 'none'; return; }
  nav.style.display = '';
  ch.innerHTML = nombres.map((c, k) => `<button class="chip ${k === 0 ? 'on' : ''}" data-k="${k}">${esc(c)}</button>`).join('');
  ch.querySelectorAll('.chip').forEach(b => b.onclick = () => $('cat-' + b.dataset.k).scrollIntoView({ behavior: 'smooth', block: 'start' }));
  const io = new IntersectionObserver(es => es.forEach(en => {
    if (en.isIntersecting) {
      ch.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x.dataset.k === en.target.dataset.k));
      const a = ch.querySelector('.chip.on'); if (a) ch.scrollTo({ left: a.offsetLeft - 16, behavior: 'smooth' });
    }
  }), { rootMargin: '-35% 0px -60% 0px' });
  document.querySelectorAll('.sec').forEach(s => io.observe(s));
}

/* ===== DETALLE ===== */
function abrirDetalle(id) {
  const p = productos.find(x => x.id === id); if (!p) return;
  detalleId = id; detalleQty = 1;
  $('detalle').innerHTML = `
    <div class="dimg" style="background:${esc(p.color || '#FFC145')}">
      ${p.imagen ? `<img src="${esc(p.imagen)}" alt="${esc(p.nombre)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">` : ''}
      <div class="fb" style="display:${p.imagen ? 'none' : 'flex'}">${esc(p.emoji || '🌭')}</div>
    </div>
    <div class="dinfo">
      ${p.categoria ? `<span class="cat">${esc(p.categoria)}</span>` : ''}
      <h2>${esc(p.nombre)}</h2><div class="dp">${money(p.precio)}</div>
      <p class="dd">${esc(p.descripcion || 'Sin descripción.')}</p>
    </div>
    <div class="dbar">
      ${p.agotado ? '<button class="btn-main" disabled>Agotado</button>' : `
      <div class="qty"><button onclick="dQty(-1)">−</button><span id="dq">1</span><button onclick="dQty(1)">+</button></div>
      <button class="btn-main" id="dbtn" onclick="dAgregar()">Agregar · ${money(p.precio)}</button>`}
    </div>`;
  $('detalle').scrollTop = 0;
  abrir('sheet-detalle');
}
function dQty(d) {
  const p = productos.find(x => x.id === detalleId); detalleQty = Math.max(1, Math.min(99, detalleQty + d));
  $('dq').textContent = detalleQty; $('dbtn').textContent = 'Agregar · ' + money(p.precio * detalleQty);
}
function dAgregar() { agregar(detalleId, detalleQty); cerrar('sheet-detalle'); }

/* ===== CARRITO ===== */
function guardar() { localStorage.setItem('salchis_carrito', JSON.stringify(carrito.map(i => ({ id: i.id, cantidad: i.cantidad })))); }
function agregar(id, n = 1) {
  const p = productos.find(x => x.id === id); if (!p) return;
  const e = carrito.find(i => i.id === id);
  e ? e.cantidad += n : carrito.push({ ...p, cantidad: n });
  ui(); toast('✅ ' + (n > 1 ? n + ' x ' : '') + p.nombre + ' agregado');
  const b = $('badge'); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
}
function cantidad(id, d) {
  const i = carrito.find(x => x.id === id); if (!i) return;
  i.cantidad += d; if (i.cantidad <= 0) carrito = carrito.filter(x => x.id !== id);
  ui(); pintarCarrito();
}
function vaciarCarrito() { if (carrito.length && confirm('¿Vaciar el carrito?')) { carrito = []; ui(); pintarCarrito(); } }
const total = () => carrito.reduce((s, i) => s + i.precio * i.cantidad, 0);
const piezas = () => carrito.reduce((s, i) => s + i.cantidad, 0);
function ui() {
  guardar();
  const n = piezas();
  $('badge').textContent = n; $('badge').classList.toggle('on', n > 0);
  $('cart-bar').classList.toggle('on', n > 0);
  $('bar-cant').textContent = n + (n === 1 ? ' producto' : ' productos');
  $('bar-total').textContent = money(total());
  $('carrito-total').textContent = $('checkout-total').textContent = money(total());
  $('btn-continuar').disabled = !n;
}
function pintarCarrito() {
  $('carrito-items').innerHTML = !carrito.length
    ? '<div class="empty"><b>🛒</b>Tu carrito está vacío.<br>¡Agrega algo rico!</div>'
    : carrito.map(i => `<div class="ci">
        <div class="im" style="background:${esc(i.color || '#FFE3A3')}">${i.imagen ? `<img src="${esc(i.imagen)}" alt="" onerror="this.remove()">` : esc(i.emoji || '🌭')}</div>
        <div class="in"><h4>${esc(i.nombre)}</h4><div class="p">${money(i.precio * i.cantidad)}</div></div>
        <div class="qty"><button onclick="cantidad('${esc(i.id)}',-1)">−</button><span>${i.cantidad}</span><button onclick="cantidad('${esc(i.id)}',1)">+</button></div></div>`).join('');
}

/* ===== HOJAS: se ajustan al área realmente visible (arregla iOS/Brave/Safari) ===== */
function ajustar() {
  const v = window.visualViewport;
  document.querySelectorAll('.overlay.on').forEach(o => {
    o.style.top = (v ? v.offsetTop : 0) + 'px';
    o.style.height = (v ? v.height : window.innerHeight) + 'px';
  });
}
if (window.visualViewport) { visualViewport.addEventListener('resize', ajustar); visualViewport.addEventListener('scroll', ajustar); }
window.addEventListener('resize', ajustar);
function bloquear() {
  if (document.body.style.position === 'fixed') return;
  scrollGuardado = window.scrollY; const s = document.body.style;
  s.position = 'fixed'; s.top = -scrollGuardado + 'px'; s.left = '0'; s.right = '0';
}
function desbloquear() {
  if (document.querySelector('.overlay.on')) return;
  const s = document.body.style; s.position = s.top = s.left = s.right = '';
  window.scrollTo(0, scrollGuardado);
}
function show(id) {
  if (id === 'sheet-carrito') pintarCarrito();
  const o = $(id); o.querySelector('.sheet').style.transform = '';
  bloquear(); o.classList.add('on'); ajustar();
}
function hide(id) { $(id).classList.remove('on'); desbloquear(); }
function abrir(id) { show(id); history.pushState({ s: id }, ''); }
function cerrar(id) { (history.state && history.state.s) ? history.back() : hide(id); }
function ir(de, a) { hide(de); show(a); history.replaceState({ s: a }, ''); }
window.addEventListener('popstate', () => document.querySelectorAll('.overlay.on').forEach(o => hide(o.id)));
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.overlay.on').forEach(o => cerrar(o.id)); });
function abrirCheckout() { if (carrito.length) ir('sheet-carrito', 'sheet-checkout'); }
function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), 1600); }

/* ===== GESTO: deslizar hacia abajo para cerrar ===== */
function gestos() {
  document.querySelectorAll('.overlay').forEach(ov => {
    const sh = ov.querySelector('.sheet'); let y0 = 0, dy = 0, activo = false, b = null;
    sh.addEventListener('touchstart', e => {
      b = e.target.closest('.sheet-body'); if (b && b.scrollTop > 0) return;
      activo = true; y0 = e.touches[0].clientY; dy = 0;
    }, { passive: true });
    sh.addEventListener('touchmove', e => {
      if (!activo) return; dy = e.touches[0].clientY - y0;
      if (dy > 8 && !(b && b.scrollTop > 0)) { sh.classList.add('drag'); sh.style.transform = `translateY(${dy}px)`; } else if (dy < 0) sh.style.transform = '';
    }, { passive: true });
    sh.addEventListener('touchend', () => {
      if (!activo) return; activo = false; sh.classList.remove('drag');
      if (dy > 110) cerrar(ov.id); else sh.style.transform = ''; dy = 0;
    });
  });
}

/* ===== INSTALAR COMO APP (pantalla completa) ===== */
let dip = null;
const esStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const esIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function iniciarInstalacion() {
  if (esStandalone() || localStorage.getItem('salchis_inst') === '1') return;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); dip = e; $('install-txt').innerHTML = '<b>Instala la app</b> para pedir más rápido y en pantalla completa.'; $('install-btn').hidden = false; $('install').hidden = false; });
  window.addEventListener('appinstalled', () => { $('install').hidden = true; });
  if (esIOS()) { $('install-txt').innerHTML = '<b>Instala la app:</b> toca <b>Compartir ⬆️</b> y luego <b>«Agregar a inicio»</b>.'; $('install').hidden = false; }
}
async function instalar() { if (!dip) return; dip.prompt(); await dip.userChoice; dip = null; $('install').hidden = true; }
function cerrarInstalar() { localStorage.setItem('salchis_inst', '1'); $('install').hidden = true; }

/* ===== UBICACIÓN Y ORDEN ===== */
function usarUbicacion() {
  if (!navigator.geolocation) return toast('Tu navegador no permite ubicación');
  toast('Buscando ubicación…');
  navigator.geolocation.getCurrentPosition(
    p => { $('ubicacion').value = `https://maps.google.com/?q=${p.coords.latitude},${p.coords.longitude}`; toast('📍 Ubicación agregada'); },
    () => toast('No se pudo obtener. Escribe tu dirección.'), { enableHighAccuracy: true, timeout: 10000 });
}
function enviarPedido(e) {
  e.preventDefault();
  const nombre = $('nombre').value.trim(), tel = $('telefono').value.trim(), dir = $('direccion').value.trim(),
        ubi = $('ubicacion').value.trim(), notas = $('notas').value.trim();
  if (!carrito.length) return alert('Tu carrito está vacío.');
  if (!dir && !ubi) return alert('Agrega tu dirección o comparte tu ubicación.');
  const d = new Date(), p2 = n => String(n).padStart(2, '0');
  const orden = Math.floor(1000 + Math.random() * 9000);
  const fecha = `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
  let m = `🌭 *NUEVA ORDEN · LAS SALCHIS.COM*\n🧾 Orden: *#${orden}*\n🕒 Fecha: ${fecha}\n\n`;
  m += `👤 *Cliente:* ${nombre}\n📞 *Teléfono:* ${tel}\n`;
  if (dir) m += `🏠 *Dirección:* ${dir}\n`;
  if (ubi) m += `📍 *Ubicación:* ${ubi}\n`;
  m += `\n🛒 *PRODUCTOS*\n`;
  carrito.forEach(i => m += `▪️ ${i.cantidad} x ${i.nombre} — ${money(i.precio * i.cantidad)}\n`);
  if (notas) m += `\n📝 *Notas:* ${notas}\n`;
  m += `\n━━━━━━━━━━━━━━\n💰 *TOTAL: ${money(total())}*\n━━━━━━━━━━━━━━`;
  window.open(`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(m)}`, '_blank');
}
