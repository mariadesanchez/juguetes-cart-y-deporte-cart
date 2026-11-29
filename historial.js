// Tus Carts · historial de precios de un producto (compartido por todas las apps, como nav-carts.js).
// tcHistorial.boton(ean, nombre, img) → botoncito "📈" que abre el modal.
// tcHistorial.abrir(ean, nombre, img) → modal con el gráfico del precio en cada tienda y el resumen.
// Lee la tabla historial_precios de Supabase con la sesión de la app (window.tcSb).
// Links desde el mail: ?hist=<código de barras> abre el modal al entrar (aunque haya que iniciar sesión antes).
(function(){
  if (window.tcHistorial) return;
  const DIAS = 30;   // con la inflación, más atrás no sirve como referencia
  // Tiendas con las que ya no trabajamos: su historial viejo no se muestra ni se usa en el análisis
  const FUERA = new Set(['oncity']);
  const NOMBRES = {
    coto: 'Coto', carrefour: 'Carrefour', dia: 'Día', changomas: 'ChangoMás', jumbo: 'Jumbo', vea: 'Vea', disco: 'Disco',
    farmacity: 'Farmacity', farmaonline: 'Farmaonline', simplicity: 'Simplicity', pigmento: 'Pigmento', gpsfarma: 'GPS Farma',
    juleriaque: 'Juleriaque', rouge: 'Rouge', andromaco: 'Andrómaco', bago: 'Nutricia Bagó',
    naldo: 'Naldo', cetrogar: 'Cetrogar', fravega: 'Frávega', samsung: 'Samsung', motorola: 'Motorola', rodo: 'Rodó', ipoint: 'iPoint', macstation: 'MacStation',
    cebra: 'Cebra', kinderland: 'Kinderland', brickstore: 'Brickstore', sporting: 'Sporting', grid: 'Grid', dexter: 'Dexter', moov: 'Moov', stockcenter: 'Stock Center',
  };
  const PALETA = ['#E2367F', '#1E9BFF', '#16A34A', '#F59E0B', '#7C3AED', '#0D9488', '#DC2626', '#64748B', '#DB2777', '#2563EB'];
  const nom = k => NOMBRES[k] || (k ? k.charAt(0).toUpperCase() + k.slice(1) : '');
  const fmt = n => '$ ' + Math.round(n).toLocaleString('es-AR');
  const ddmm = iso => { const [, m, d] = String(iso).split('-'); return d + '/' + m; };
  const dia = iso => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 864e5);
  const hoyIso = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  const css = `
  .tch-btn{appearance:none;border:1.5px solid var(--line,#e5e0ea);background:var(--card,#fff);color:var(--ink,#1b2140);font:inherit;font-size:12.5px;font-weight:700;
    border-radius:999px;padding:3px 10px 3px 8px;display:inline-flex;align-items:center;gap:5px;cursor:pointer;margin-top:6px;line-height:1.3;white-space:nowrap}
  .tch-btn svg{width:15px;height:15px;fill:none;stroke:var(--sec2,#E2367F);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
  .tch-btn:hover{border-color:var(--sec2,#E2367F)}
  .ln .tch-ln{grid-column:1 / -1;justify-self:start;margin-top:2px}
  .tch-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(20,12,24,.55);display:flex;align-items:center;justify-content:center;padding:16px;animation:tchIn .15s ease}
  @keyframes tchIn{from{opacity:0}to{opacity:1}}
  .tch-m{position:relative;width:min(560px,100%);max-height:min(88vh,760px);overflow:auto;background:var(--card,#fff);color:var(--ink,#1b2140);border-radius:22px;
    box-shadow:0 20px 60px rgba(0,0,0,.35);padding:18px 18px 16px}
  .tch-x{position:absolute;top:10px;right:10px;width:34px;height:34px;border-radius:50%;border:0;background:var(--line,#eee);color:var(--ink,#222);font-size:17px;cursor:pointer}
  .tch-hd{display:flex;gap:12px;align-items:center;padding-right:40px}
  .tch-ph{flex:none;width:64px;height:64px;border-radius:12px;background:#fff;border:1px solid var(--line,#eee);display:grid;place-items:center;overflow:hidden}
  .tch-ph img{max-width:90%;max-height:90%;object-fit:contain}
  .tch-t{font-weight:800;font-size:16.5px;line-height:1.25}
  .tch-s{color:var(--muted,#777);font-size:13px;margin-top:2px}
  .tch-res{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:14px 0 6px}
  .tch-k{background:var(--bg,#f7f4fa);border-radius:14px;padding:9px 6px;text-align:center;min-width:0}
  .tch-k small{display:block;white-space:nowrap;color:var(--muted,#777);font-size:11.5px;font-weight:600;text-transform:uppercase;letter-spacing:.03em}
  .tch-k b{display:block;font-size:16px;margin-top:2px;white-space:nowrap}
  .tch-k em{display:block;font-style:normal;color:var(--muted,#777);font-size:11.5px}
  .tch-k.low b{color:#15803d}
  .tch-k.high b{color:#be185d}
  .tch-g{margin-top:8px;width:100%;height:auto;display:block;overflow:visible}
  .tch-g text{font:12px system-ui,sans-serif;fill:var(--muted,#777)}
  .tch-ley{display:flex;flex-wrap:wrap;gap:6px 12px;margin:6px 0 4px;font-size:13px}
  .tch-ley span{display:inline-flex;align-items:center;gap:6px}
  .tch-ley i{width:12px;height:12px;border-radius:50%;display:inline-block}
  .tch-tab{width:100%;border-collapse:collapse;margin-top:10px;font-size:13.5px}
  .tch-tab th{text-align:left;color:var(--muted,#777);font-weight:600;font-size:12px;padding:6px 4px;border-bottom:1px solid var(--line,#eee)}
  .tch-tab td{padding:7px 4px;border-bottom:1px solid var(--line,#eee)}
  .tch-tab td:not(:first-child){white-space:nowrap}
  .tch-tab td:not(:first-child),.tch-tab th:not(:first-child){text-align:right}
  .tch-tab .of{color:#be185d;font-size:11.5px;font-weight:700}
  .tch-n{color:var(--muted,#777);font-size:12.5px;margin-top:10px;line-height:1.4}
  .tch-msg{padding:26px 10px;text-align:center;color:var(--muted,#777)}
  .tch-voz{appearance:none;border:0;cursor:pointer;flex:none;width:36px;height:36px;border-radius:11px;display:grid;place-items:center;
    background:linear-gradient(180deg,#F25C9B,#E2367F);color:#fff;box-shadow:0 3px 0 #b3165d;padding:0;margin-top:8px}
  .tch-voz:active{transform:translateY(2px);box-shadow:0 1px 0 #b3165d}
  .tch-voz.on{background:linear-gradient(180deg,#6b6878,#4b4858);box-shadow:0 3px 0 #33313d}
  .tch-voz svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
  .tch-exp{background:var(--bg,#f7f4fa);border-radius:14px;padding:12px 14px;margin-top:8px;font-size:14.5px;line-height:1.55}
  .tch-exp p{margin:0 0 8px}.tch-exp p:last-child{margin:0}
  .tch-exp p.rec{font-weight:700;color:var(--ink,#1b2140);border-top:1px dashed var(--line,#ddd);padding-top:8px}
  .tch-exp p.hab{background:color-mix(in srgb,#E2367F 14%,transparent);border-radius:8px;padding:2px 6px;margin-left:-6px;margin-right:-6px}
  .mejores-btn{appearance:none;cursor:pointer;display:inline-flex;align-items:center;gap:7px;margin:10px 0 2px;padding:8px 14px;border-radius:999px;
    border:2px solid color-mix(in srgb,var(--sec2,#E2367F) 45%,transparent);background:color-mix(in srgb,var(--sec2,#E2367F) 10%,var(--card,#fff));
    color:var(--ink,#1b2140);font:inherit;font-weight:800;font-size:14px}
  .mejores-btn svg{width:18px;height:18px;fill:none;stroke:var(--sec2,#E2367F);stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
  .tcm-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(92px,1fr));gap:8px;margin:14px 0 4px}
  .tcm-tile{appearance:none;cursor:pointer;text-align:left;font:inherit;color:var(--ink,#1b2140);background:var(--card,#fff);border-radius:16px;padding:10px 12px;
    border:2px solid color-mix(in srgb,var(--grape,#FF2E7E) 16%,var(--line,#eee));border-bottom-width:5px}
  .tcm-tile b{display:block;font-size:24px;line-height:1;font-weight:900}
  .tcm-tile span{display:block;font-size:12.5px;line-height:1.2;font-weight:700;margin-top:4px;color:var(--muted,#777)}
  .tcm-tile.ok b{color:#5E8F2A}.tcm-tile.esp b{color:#D3125F}
  .tcm-sec{display:flex;align-items:center;gap:8px;font-size:15.5px;font-weight:900;margin:18px 2px 8px;color:var(--ink,#1b2140)}
  .tcm-sec i{font-style:normal;font-size:12px;font-weight:800;border-radius:999px;padding:2px 9px;background:color-mix(in srgb,var(--ink,#000) 8%,var(--card,#fff));color:var(--ink,#1b2140)}
  .tcm-c{background:var(--card,#fff);border:2px solid color-mix(in srgb,var(--grape,#FF2E7E) 16%,var(--line,#eee));border-bottom-width:5px;border-radius:18px;
    padding:12px;margin:0 0 10px;cursor:pointer;display:grid;grid-template-columns:74px 1fr;gap:6px 14px;align-items:start}
  .tcm-c .tch-ph{width:74px;height:74px;border-radius:14px;grid-row:span 2}
  .tcm-c > .tcm-pr,.tcm-c > .tcm-w{grid-column:1 / -1}
  .tcm-n{font-weight:800;font-size:15.5px;line-height:1.3}
  .tcm-st{justify-self:start;font-size:12.5px;font-weight:800;border-radius:999px;padding:3px 10px}
  .tcm-st.ok{background:#E8F5D9;color:#4A7A1E}.tcm-st.esp{background:#FFE3EE;color:#D3125F}.tcm-st.sin{background:color-mix(in srgb,var(--ink,#000) 8%,var(--card,#fff));color:var(--muted,#777)}
  .tcm-pr{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px}
  .tcm-v{display:inline-block;padding:5px 12px;border-radius:12px;font-size:18px;font-weight:900;white-space:nowrap;
    background:color-mix(in srgb,var(--ink,#000) 8%,var(--card,#fff));color:var(--ink,#1b2140);border-bottom:4px solid color-mix(in srgb,var(--ink,#000) 18%,var(--card,#fff))}
  .tcm-v.mejor{background-color:#7CB342;background-image:linear-gradient(#A5D16B,#7CB342);color:#fff;border-bottom-color:#5E8F2A}
  .tcm-v.mejor::before{content:"✓ "}
  .tcm-v.chico{font-size:15.5px;padding:4px 10px}
  .tcm-w{font-size:13px;color:var(--muted,#777);line-height:1.35}
  .tcm-w b{color:var(--ink,#1b2140)}
  .tcm-w s{text-decoration-thickness:1.5px;white-space:nowrap}
  .tcm-tip{grid-column:1 / -1;border-top:1px dashed var(--line,#ddd);padding-top:8px;margin-top:4px;font-size:13.5px;font-weight:700;line-height:1.45;color:var(--ink,#1b2140)}
  .tcm-more{grid-column:1 / -1;justify-self:end;font-size:13px;font-weight:800;color:var(--grape,#E2367F)}
  .mejores-btn .copa{width:22px;height:22px;stroke:none}
  .bajos-btn{margin-left:6px}
  .tch-back{appearance:none;border:0;background:none;color:var(--sec2,#E2367F);font:inherit;font-weight:800;font-size:13.5px;cursor:pointer;padding:0 0 10px}
  .tcs{margin-top:18px;border-top:2px solid var(--line,#eee);padding-top:12px}
  .tcs-h{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap}
  .tcs-h b{font-size:15.5px;font-weight:900}.tcs-h span{font-size:12.5px;color:var(--muted,#777);font-weight:600}
  .tch-tab .tcs-best{color:#15803d;font-weight:900}
  .tcs .tch-tab td{white-space:normal}
  .tcs .tch-tab td .tch-s{white-space:nowrap}
  .tcb-card{margin:14px 0 4px;background:var(--card,#fff);border:3px solid #F5C518;border-radius:18px;padding:14px 16px}
  .tcb-t{font-weight:800;font-size:15px}
  .tcb-tot{font-size:30px;font-weight:900;margin:4px 0 6px;color:#15803d}
  [data-theme=dark] .tcb-tot{color:#4ade80}
  .tcb-r b,.tcm-w b,.tcm-up,.tcm-ok{white-space:nowrap}
  .tcb-r{font-size:14px;color:var(--muted,#777)}.tcb-r b{color:var(--ink,#1b2140)}
  .tcb-ah{display:inline-block;margin:10px 0 6px;padding:7px 14px;border-radius:12px;font-weight:900;font-size:15.5px;color:#fff;
    background-color:#7CB342;background-image:linear-gradient(#A5D16B,#7CB342);border-bottom:4px solid #5E8F2A}
  .tcb-st{margin:14px 0 4px;font-size:12.5px;font-weight:800;letter-spacing:.03em;text-transform:uppercase;color:var(--muted,#777)}
  .tcb-ti{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-top:1px dashed var(--line,#eee);font-size:14.5px}
  .tcb-tg{color:var(--ink,#1b2140);font-weight:700;white-space:nowrap}.tcb-fa{font-size:12px;color:#A35F00}
  .tcb-sv{font-weight:900;color:#15803d;white-space:nowrap}[data-theme=dark] .tcb-sv{color:#4ade80}
  .tcb-row{display:flex;gap:12px;align-items:center;background:var(--card,#fff);border:2px solid color-mix(in srgb,var(--grape,#FF2E7E) 16%,var(--line,#eee));
    border-bottom-width:5px;border-radius:18px;padding:10px 12px;margin-bottom:9px;cursor:pointer}
  .tcb-row .tch-ph{width:60px;height:60px}
  .tcb-b{min-width:0;flex:1;display:grid;gap:4px}
  .tch-tip{position:absolute;pointer-events:none;background:var(--ink,#222);color:var(--card,#fff);font-size:12px;border-radius:8px;padding:5px 8px;white-space:nowrap;transform:translate(-50%,-110%)}
  `;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // Copa dorada (botón y título de "Mejores precios")
  const COPA = '<svg class="copa" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><defs><linearGradient id="tcOro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE27A"/><stop offset=".55" stop-color="#F5B921"/><stop offset="1" stop-color="#C98A06"/></linearGradient></defs>'
    + '<path fill="url(#tcOro)" stroke="#A86F00" stroke-width="1.1" stroke-linejoin="round" d="M6 3h12v2h3v2.2a4.3 4.3 0 0 1-3.6 4.2A6 6 0 0 1 13 15.8V18h3.2v3H7.8v-3H11v-2.2a6 6 0 0 1-4.4-4.4A4.3 4.3 0 0 1 3 7.2V5h3V3zm0 4H5v.2c0 .9.5 1.7 1.2 2.1A6.6 6.6 0 0 1 6 8V7zm12 0v1c0 .4 0 .9-.2 1.3.7-.4 1.2-1.2 1.2-2.1V7h-1z"/>'
    + '<path d="M9 5.5v3.2a3 3 0 0 0 1.4 2.5" fill="none" stroke="#FFF6C9" stroke-width="1.3" stroke-linecap="round" opacity=".9"/></svg>';
  const BAJA = '<svg class="copa" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#22B062"/><path d="M12 6.5v9M8 12l4 4 4-4" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/></svg>';
  function boton(ean, nombre, img){
    if (!ean || !/^\d{6,14}$/.test(String(ean))) return document.createDocumentFragment();
    const b = el('button', 'tch-btn'); b.type = 'button'; b.innerHTML = ICO + '<span>Historial</span>';
    b.title = 'Ver el historial de precios'; b.setAttribute('aria-label', 'Historial de precios de ' + (nombre || 'este producto'));
    b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); abrir(ean, nombre, img); });
    return b;
  }

  async function sesion(){
    const sb = window.tcSb; if (!sb) return null;
    try { const { data } = await sb.auth.getSession(); return data && data.session ? sb : null; } catch (e) { return null; }
  }

  let abierto = null;
  function cerrar(){ callar(); if (abierto) { abierto.remove(); abierto = null; document.removeEventListener('keydown', esc); } }
  function esc(e){ if (e.key === 'Escape') cerrar(); }

  async function abrir(ean, nombre, img, volver){
    cerrar();
    const ov = el('div', 'tch-ov'), m = el('div', 'tch-m'); m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    const x = el('button', 'tch-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.addEventListener('click', cerrar);
    const hd = el('div', 'tch-hd'), ph = el('div', 'tch-ph'), tx = el('div');
    if (img) { const i = el('img'); i.src = img; i.alt = ''; i.onerror = () => { ph.textContent = '🛒'; }; ph.appendChild(i); } else ph.textContent = '🛒';
    const t = el('div', 'tch-t', nombre || 'Producto'), s = el('div', 'tch-s', 'Historial de precios · código ' + ean);
    tx.append(t, s); hd.append(ph, tx);
    const cuerpo = el('div'); cuerpo.appendChild(el('div', 'tch-msg', 'Buscando el historial…'));
    if (volver) { const bk = el('button', 'tch-back', '← Volver a Mejores precios'); bk.type = 'button'; bk.addEventListener('click', volver); m.append(x, bk, hd, cuerpo); }
    else m.append(x, hd, cuerpo);
    ov.appendChild(m);
    ov.addEventListener('click', e => { if (e.target === ov) cerrar(); });
    document.addEventListener('keydown', esc);
    document.body.appendChild(ov); abierto = ov; x.focus();

    const sb = await sesion();
    if (!sb) { cuerpo.innerHTML = ''; cuerpo.appendChild(el('div', 'tch-msg', 'Ingresá a tu cuenta para ver el historial de precios.')); return; }
    const desde = new Date(Date.now() - DIAS * 864e5).toISOString().slice(0, 10);
    const [{ data, error }, sepaR] = await Promise.all([
      sb.from('historial_precios').select('super,fecha,hasta,precio,precio_promo,promo,nombre')
        .eq('ean', String(ean)).gte('hasta', desde).order('fecha', { ascending: true }).limit(2000),
      sb.from('sepa_precios').select('cadena,fecha,precio,precio_min,precio_max,promo_precio,promo,sucursales,nombre').eq('ean', String(ean)).then(r => r, () => ({ data: [] })),
    ]);
    const sepa = ((sepaR && sepaR.data) || []).filter(r => r.precio > 0 && !FUERA.has(r.cadena));
    if (abierto !== ov) return;
    cuerpo.innerHTML = '';
    if (error) { cuerpo.appendChild(el('div', 'tch-msg', 'No se pudo leer el historial. Probá de nuevo en un rato.')); return; }
    const filas = (data || []).filter(r => (r.precio_promo || r.precio) > 0 && !FUERA.has(r.super));
    if (!filas.length) cuerpo.appendChild(el('div', 'tch-msg', 'Todavía no hay historial online de este producto. Se empieza a guardar todos los días desde que está en una lista.'));
    if ((!nombre || nombre === 'Producto') && (filas.length || sepa.length)) { const n = filas.length ? filas[filas.length - 1].nombre : sepa[0].nombre; if (n) t.textContent = n; }
    if (filas.length) pintar(cuerpo, filas, desde);
    if (sepa.length) pintarSepa(cuerpo, sepa);
  }

  function pintar(cuerpo, filas, desde){
    const hoy = hoyIso();
    const porT = new Map();
    filas.forEach(r => { if (!porT.has(r.super)) porT.set(r.super, []); porT.get(r.super).push(r); });
    const tiendas = [...porT.keys()];
    const v = r => (r.precio_promo && r.precio_promo < r.precio - 0.5 ? r.precio_promo : r.precio);
    // Resumen: hoy (lo último visto, el más barato), mínimo y máximo del período
    let min = null, max = null;
    filas.forEach(r => { const p = v(r); if (!min || p < min.p) min = { p, r }; if (!max || p > max.p) max = { p, r }; });
    const ultimos = tiendas.map(k => { const rs = porT.get(k); return { k, r: rs[rs.length - 1] }; });
    const fin = ultimos.reduce((a, b) => (a > b.r.hasta ? a : b.r.hasta), '');
    const actuales = ultimos.filter(u => u.r.hasta === fin).sort((a, b) => v(a.r) - v(b.r));
    const act = actuales[0];
    const res = el('div', 'tch-res');
    const kpi = (cls, tit, val, sub) => { const k = el('div', 'tch-k ' + cls); k.append(el('small', '', tit), el('b', '', val), el('em', '', sub)); res.appendChild(k); };
    kpi('', fin === hoy ? 'Hoy' : 'Último (' + ddmm(fin) + ')', fmt(v(act.r)), nom(act.k));
    kpi('low', 'Más bajo', fmt(min.p), nom(min.r.super) + ' · ' + ddmm(min.r.fecha));
    kpi('high', 'Más alto', fmt(max.p), nom(max.r.super) + ' · ' + ddmm(max.r.fecha));
    cuerpo.appendChild(res);
    const ini0 = filas.reduce((a, r) => (r.fecha < a ? r.fecha : a), filas[0].fecha);
    const partes = explicar(filas, porT, v, fin, ini0 < desde ? desde : ini0, act, min, max);
    if (partes.length) {
      const vb = el('button', 'tch-voz'); vb.type = 'button';
      const exp = el('div', 'tch-exp'); exp.hidden = true;
      partes.forEach(pt => { const p = el('p', pt.rec ? 'rec' : '', pt.txt); exp.appendChild(p); });
      const icoOn = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
      const icoOff = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
      const pintarB = on => { vb.classList.toggle('on', on); vb.innerHTML = on ? icoOff : icoOn; const t = on ? 'Detener' : 'Escuchar la explicación'; vb.title = t; vb.setAttribute('aria-label', t); };
      pintarB(false);
      vb.addEventListener('click', () => {
        exp.hidden = false;
        if (hablando()) { callar(); pintarB(false); return; }
        const ok = decir(partes, exp, () => pintarB(false));
        pintarB(ok);
      });
      const hd0 = abierto && abierto.querySelector('.tch-hd > div:last-child'); if (hd0) hd0.appendChild(vb); else cuerpo.appendChild(vb);
      cuerpo.appendChild(exp);
    }

    // Gráfico: un escalón por tienda (el precio se mantiene desde "fecha" hasta "hasta"; si no se vio, la línea se corta)
    const ini = filas.reduce((a, r) => (r.fecha < a ? r.fecha : a), filas[0].fecha), d0 = dia(ini < desde ? desde : ini), d1 = Math.max(dia(fin), d0 + 1);
    const W = 380, H = 210, L = 54, R = 8, T = 10, B = 24;
    const span = max.p - min.p || max.p * .1 || 1, ymin = Math.max(0, min.p - span * .12), ymax = max.p + span * .12;
    const X = d => L + (d - d0) / (d1 - d0) * (W - L - R), Y = p => T + (1 - (p - ymin) / (ymax - ymin)) * (H - T - B);
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'tch-g'); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Gráfico del precio en cada tienda desde el ' + ddmm(ini));
    const add = (tag, at, txt) => { const e = document.createElementNS(NS, tag); Object.entries(at).forEach(([a, b]) => e.setAttribute(a, b)); if (txt != null) e.textContent = txt; svg.appendChild(e); return e; };
    for (let i = 0; i <= 3; i++) {
      const p = ymin + (ymax - ymin) * i / 3, y = Y(p);
      add('line', { x1: L, x2: W - R, y1: y, y2: y, stroke: 'currentColor', 'stroke-opacity': .12 });
      add('text', { x: L - 6, y: y + 4, 'text-anchor': 'end' }, fmt(p).replace('$ ', '$'));
    }
    const nT = Math.min(4, d1 - d0);
    for (let i = 0; i <= nT; i++) {
      const d = Math.round(d0 + (d1 - d0) * i / nT), iso = new Date(d * 864e5).toISOString().slice(0, 10);
      add('text', { x: X(d), y: H - 6, 'text-anchor': i === 0 ? 'start' : i === nT ? 'end' : 'middle' }, ddmm(iso));
    }
    const ley = el('div', 'tch-ley');
    tiendas.forEach((k, i) => {
      const c = PALETA[i % PALETA.length], rs = porT.get(k);
      let dpath = '', prevFin = null;
      rs.forEach(r => {
        const a = Math.max(dia(r.fecha), d0), b = r.hasta === fin ? dia(fin) : dia(r.hasta) + 1, y = Y(v(r));
        if (b < d0) return;
        const xa = X(a), xb = X(Math.min(Math.max(b, a), d1));
        dpath += (prevFin !== null && prevFin >= a - 1 ? ` L${xa.toFixed(1)},${y.toFixed(1)}` : ` M${xa.toFixed(1)},${y.toFixed(1)}`) + ` L${Math.max(xb, xa + 3).toFixed(1)},${y.toFixed(1)}`;
        prevFin = dia(r.hasta);
        if (r.precio_promo && r.precio_promo < r.precio - 0.5) add('circle', { cx: xa, cy: y, r: 3.2, fill: c });
      });
      add('path', { d: dpath, fill: 'none', stroke: c, 'stroke-width': 2.6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
      const s = el('span'); const dot = el('i'); dot.style.background = c; s.append(dot, nom(k)); ley.appendChild(s);
    });
    cuerpo.append(ley, svg);

    // Tabla por tienda: precio actual, el más bajo y cuántas veces estuvo en oferta
    const tab = el('table', 'tch-tab'), th = el('tr');
    ['Tienda', 'Último', 'Más bajo', 'Ofertas'].forEach(h => th.appendChild(el('th', '', h)));
    const thead = el('thead'); thead.appendChild(th); tab.appendChild(thead);
    const tb = el('tbody');
    ultimos.sort((a, b) => v(a.r) - v(b.r)).forEach(u => {
      const rs = porT.get(u.k), mn = rs.reduce((a, r) => (v(r) < v(a) ? r : a), rs[0]);
      const tr = el('tr'), td1 = el('td'); td1.appendChild(el('b', '', nom(u.k)));
      if (u.r.hasta !== fin) td1.appendChild(el('div', 'tch-s', 'visto hasta el ' + ddmm(u.r.hasta)));
      const td2 = el('td', '', fmt(v(u.r)));
      if (u.r.precio_promo && u.r.precio_promo < u.r.precio - 0.5) { td2.appendChild(document.createElement('br')); td2.appendChild(el('span', 'of', String(u.r.promo || 'oferta').split(' · ')[0])); }
      const td3 = el('td', '', fmt(v(mn))); td3.appendChild(el('div', 'tch-s', ddmm(mn.fecha)));
      tr.append(td1, td2, td3, el('td', '', String(rs.filter(r => r.precio_promo && r.precio_promo < r.precio - 0.5).length)));
      tb.appendChild(tr);
    });
    tab.appendChild(tb); cuerpo.appendChild(tab);
    const desdeTxt = ddmm(ini);
    cuerpo.appendChild(el('div', 'tch-n', `Precios online guardados todos los días desde el ${desdeTxt}. Los puntos marcan los días con oferta. Precio con la oferta aplicada (en promos de “llevando N”, el precio por unidad llevando N).`));
  }

  // Precio en las sucursales de cada cadena, de la base oficial Precios Claros (SEPA): mediana entre sucursales de CABA y GBA
  function pintarSepa(cuerpo, rows){
    const fecha = rows.reduce((a, r) => (r.fecha > a ? r.fecha : a), '');
    const sec = el('div', 'tcs');
    const h = el('div', 'tcs-h'); h.append(el('b', '', '📍 Precio en sucursal'), el('span', '', 'Precios Claros · ' + ddmm(fecha)));
    sec.appendChild(h);
    const tab = el('table', 'tch-tab'), th = el('tr');
    ['Cadena', 'Precio', 'Con promo'].forEach(x => th.appendChild(el('th', '', x)));
    const thead = el('thead'); thead.appendChild(th); tab.appendChild(thead);
    const tb = el('tbody');
    const efectivo = r => (r.promo_precio && r.promo_precio < r.precio ? r.promo_precio : r.precio);
    const mejor = Math.min(...rows.map(efectivo));
    rows.slice().sort((a, b) => a.precio - b.precio).forEach(r => {
      const tr = el('tr'), td1 = el('td'); td1.appendChild(el('b', '', nom(r.cadena)));
      td1.appendChild(el('div', 'tch-s', r.sucursales + (r.sucursales === 1 ? ' sucursal' : ' sucursales')));
      const td2 = el('td', !r.promo_precio && r.precio <= mejor + 0.5 ? 'tcs-best' : '', fmt(r.precio));
      if (r.precio_max > r.precio_min + 0.5) td2.appendChild(el('div', 'tch-s', fmt(r.precio_min) + '–' + fmt(r.precio_max).replace('$ ', '')));
      const td3 = el('td');
      if (r.promo_precio) { td3.appendChild(el('b', r.promo_precio <= mejor + 0.5 ? 'tcs-best' : '', fmt(r.promo_precio))); if (r.promo) td3.appendChild(el('div', 'tch-s', r.promo)); }
      else td3.textContent = '—';
      tr.append(td1, td2, td3); tb.appendChild(tr);
    });
    tab.appendChild(tb); sec.appendChild(tab);
    sec.appendChild(el('div', 'tch-n', 'Precio de lista típico (mediana) en las sucursales de CABA y Gran Buenos Aires, y la mejor promo informada. Puede diferir del precio online. Fuente: Precios Claros – SEPA, Secretaría de Comercio (datos abiertos, CC BY 4.0).'));
    cuerpo.appendChild(sec);
  }

  // ---------- Mejores precios de una lista: para cada producto, el precio más bajo que tuvo, en qué tienda y cuándo ----------
  let ultMejores = null;
  async function leerHistorial(sb, eans, desde){
    const filas = [];
    for (let i = 0; i < eans.length; i += 25) {
      const lote = eans.slice(i, i + 25);
      for (let off = 0; off < 20000; off += 1000) {
        const { data, error } = await sb.from('historial_precios').select('ean,super,fecha,hasta,precio,precio_promo,promo,nombre')
          .in('ean', lote).gte('hasta', desde).order('fecha', { ascending: true }).range(off, off + 999);
        if (error) throw error;
        filas.push(...(data || []).filter(r => !FUERA.has(r.super)));
        if (!data || data.length < 1000) break;
      }
    }
    return filas;
  }
  function analizar(rs){
    const v = r => (r.precio_promo && r.precio_promo < r.precio - 0.5 ? r.precio_promo : r.precio);
    rs = rs.filter(r => v(r) > 0);
    if (!rs.length) return null;
    const min = Math.min(...rs.map(v)), fin = rs.reduce((a, r) => (r.hasta > a ? r.hasta : a), '');
    // Ventanas en las que estuvo a su precio más bajo (o casi: hasta 1% arriba), por tienda, juntando días seguidos
    const vent = [];
    rs.filter(r => v(r) <= min * 1.01 + 0.5).sort((a, b) => (a.super > b.super ? 1 : a.super < b.super ? -1 : a.fecha < b.fecha ? -1 : 1)).forEach(r => {
      const u = vent[vent.length - 1];
      if (u && u.k === r.super && dia(r.fecha) <= dia(u.b) + 1) { if (r.hasta > u.b) u.b = r.hasta; u.p = Math.min(u.p, v(r)); }
      else vent.push({ k: r.super, a: r.fecha, b: r.hasta, p: v(r) });
    });
    vent.sort((a, b) => a.p - b.p || (a.a < b.a ? -1 : 1));
    const hoyRs = rs.filter(r => r.hasta === fin).sort((a, b) => v(a) - v(b));
    const hoy = hoyRs[0] ? { k: hoyRs[0].super, p: v(hoyRs[0]), of: hoyRs[0].precio_promo && hoyRs[0].precio_promo < hoyRs[0].precio - 0.5 } : null;
    // Tienda que más días lo tuvo más barato
    const tiendas = [...new Set(rs.map(r => r.super))], dias = {};
    const d0 = dia(rs.reduce((a, r) => (r.fecha < a ? r.fecha : a), rs[0].fecha)), d1 = dia(fin);
    let tot = 0;
    for (let d = d0; d <= d1; d++) {
      let m = null;
      tiendas.forEach(k => { const r = rs.find(x => x.super === k && dia(x.fecha) <= d && d <= dia(x.hasta)); if (r && (!m || v(r) < m.p - 0.5)) m = { k, p: v(r) }; });
      if (m) { dias[m.k] = (dias[m.k] || 0) + 1; tot++; }
    }
    const lider = Object.entries(dias).sort((a, b) => b[1] - a[1])[0];
    const maxR = rs.reduce((a, r) => (v(r) > v(a) ? r : a), rs[0]);
    const max = v(maxR), nOf = rs.filter(r => r.precio_promo && r.precio_promo < r.precio - 0.5).length;
    // Precio de hoy (o de ayer, si hoy todavía no se guardó) en cada tienda que lo tiene
    const ayer = isoDe(dia(hoyIso()) - 1), hoyT = {};
    rs.forEach(r => { if (r.hasta >= ayer) { const p = v(r); if (!(r.super in hoyT) || p < hoyT[r.super]) hoyT[r.super] = p; } });
    return { min, max, maxR, nOf, vent, hoy, hoyT, fin, actual: fin >= ayer, lider: lider && tiendas.length > 1 ? { k: lider[0], d: lider[1], tot } : null, nT: tiendas.length };
  }
  const rangoCorto = (a, b) => a === b ? 'el ' + ddmm(a) : 'del ' + ddmm(a) + ' al ' + ddmm(b);

  async function mejores(items, titulo){
    cerrar();
    const prods = []; const vistos = new Set();
    (items || []).forEach(it => { const e = String(it.ean || '').replace(/\D/g, ''); if (/^\d{6,14}$/.test(e) && !vistos.has(e)) { vistos.add(e); prods.push({ ean: e, name: it.name || it.nombre || 'Producto', img: it.img || it.imagen || '' }); } });
    const ov = el('div', 'tch-ov'), m = el('div', 'tch-m'); m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    const x = el('button', 'tch-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.addEventListener('click', cerrar);
    const hd = el('div'); const tt = el('div', 'tch-t'); tt.innerHTML = COPA + ' Mejores precios'; tt.style.display = 'flex'; tt.style.alignItems = 'center'; tt.style.gap = '8px';
    hd.append(tt, el('div', 'tch-s', (titulo ? titulo + ' · ' : '') + prods.length + (prods.length === 1 ? ' producto' : ' productos') + ' · últimos ' + DIAS + ' días'));
    hd.style.paddingRight = '40px';
    const cuerpo = el('div'); cuerpo.appendChild(el('div', 'tch-msg', 'Analizando el historial de cada producto…'));
    m.append(x, hd, cuerpo); ov.appendChild(m);
    ov.addEventListener('click', e => { if (e.target === ov) cerrar(); });
    document.addEventListener('keydown', esc);
    document.body.appendChild(ov); abierto = ov;
    const volver = () => mejores(items, titulo);
    if (!prods.length) { cuerpo.innerHTML = ''; cuerpo.appendChild(el('div', 'tch-msg', 'Esta lista no tiene productos con código de barras.')); return; }
    const sb = await sesion();
    if (!sb) { cuerpo.innerHTML = ''; cuerpo.appendChild(el('div', 'tch-msg', 'Ingresá a tu cuenta para ver los mejores precios.')); return; }
    const desde = new Date(Date.now() - DIAS * 864e5).toISOString().slice(0, 10);
    const clave = prods.map(p => p.ean).join(',');
    let filas;
    if (ultMejores && ultMejores.clave === clave && Date.now() - ultMejores.t < 5 * 60e3) filas = ultMejores.filas;
    else {
      try { filas = await leerHistorial(sb, prods.map(p => p.ean), desde); } catch (e) { if (abierto === ov) { cuerpo.innerHTML = ''; cuerpo.appendChild(el('div', 'tch-msg', 'No se pudo leer el historial. Probá de nuevo en un rato.')); } return; }
      ultMejores = { clave, filas, t: Date.now() };
    }
    if (abierto !== ov) return;
    const porE = new Map(); filas.forEach(r => { if (!porE.has(r.ean)) porE.set(r.ean, []); porE.get(r.ean).push(r); });
    const an = prods.map(p => Object.assign({ p }, { a: analizar(porE.get(p.ean) || []) }));
    const conH = an.filter(x => x.a), sinH = an.filter(x => !x.a);
    const enMin = conH.filter(x => x.a.hoy && x.a.actual && x.a.hoy.p <= x.a.min * 1.02 + 0.5);
    const esperar = conH.filter(x => enMin.indexOf(x) < 0).sort((a, b) => ((b.a.hoy ? b.a.hoy.p / b.a.min : 9) - (a.a.hoy ? a.a.hoy.p / a.a.min : 9)));
    cuerpo.innerHTML = '';
    // Resumen en tres "fichas" de colores: tocar una lleva a su sección
    const tiles = el('div', 'tcm-tiles'), secs = {};
    const ficha = (cls, n, txt) => { if (!n) return; const t = el('button', 'tcm-tile ' + cls); t.type = 'button'; t.append(el('b', '', String(n)), el('span', '', txt)); t.addEventListener('click', () => secs[cls] && secs[cls].scrollIntoView({ behavior: 'smooth', block: 'start' })); tiles.appendChild(t); };
    ficha('ok', enMin.length, enMin.length === 1 ? 'para comprar hoy' : 'para comprar hoy');
    ficha('esp', esperar.length, 'conviene esperar');
    ficha('sin', sinH.length, 'sin historial aún');
    cuerpo.appendChild(tiles);
    const donde = a => {
      const hoyF = a.actual ? a.fin : null, porK = [];
      a.vent.forEach(w => { let g = porK.find(x => x.k === w.k); if (!g) porK.push(g = { k: w.k, ws: [] }); g.ws.push(w); });
      const tramo = w => (hoyF && w.b === hoyF) ? (w.a === w.b ? 'hoy' : 'desde el ' + ddmm(w.a)) : rangoCorto(w.a, w.b);
      return porK.slice(0, 2).map(g => nom(g.k) + ' ' + g.ws.sort((x, y) => (x.a < y.a ? -1 : 1)).slice(0, 2).map(tramo).join(' y ')).join(' · ') + (porK.length > 2 ? ' y otras' : '');
    };
    const tarjeta = ({ p, a }, cls) => {
      const c = el('div', 'tcm-c'); c.setAttribute('role', 'button'); c.tabIndex = 0;
      const ph = el('div', 'tch-ph'); if (p.img) { const i = el('img'); i.src = p.img; i.alt = ''; i.onerror = () => { ph.textContent = '🛒'; }; ph.appendChild(i); } else ph.textContent = '🛒';
      const hoyOk = a && a.hoy && a.actual, dif = hoyOk ? a.hoy.p / a.min - 1 : null;
      c.append(ph, el('div', 'tcm-n', p.name));
      const st = el('div', 'tcm-st ' + cls);
      st.textContent = cls === 'ok' ? (a.hoy.of ? '🔥 En oferta · compralo hoy' : '✓ Compralo hoy') : cls === 'esp' ? '⏳ Conviene esperar' : 'Todavía sin historial';
      c.appendChild(st);
      if (a) {
        if (cls === 'ok') {
          const r1 = el('div', 'tcm-pr'); r1.append(el('span', 'tcm-v mejor', fmt(a.hoy.p)));
          const w = el('div', 'tcm-w'); w.append('Hoy en ', el('b', '', nom(a.hoy.k)), ' · su precio más bajo');
          r1.appendChild(w); c.appendChild(r1);
          if (a.max > a.min + 0.5) { const w2 = el('div', 'tcm-w'); w2.append('Llegó a costar ', el('s', '', fmt(a.max)), ' en ' + nom(a.maxR.super) + ' el ' + ddmm(a.maxR.fecha)); c.appendChild(w2); }
        } else {
          const r1 = el('div', 'tcm-pr'); r1.append(el('span', 'tcm-v', hoyOk ? fmt(a.hoy.p) : '—'));
          const w = el('div', 'tcm-w'); if (hoyOk) w.append('Hoy en ', el('b', '', nom(a.hoy.k)), ' · ' + Math.round(dif * 100) + '% más caro'); else w.textContent = 'No lo vemos desde el ' + ddmm(a.fin);
          r1.appendChild(w); c.appendChild(r1);
          const r2 = el('div', 'tcm-pr'); r2.append(el('span', 'tcm-v mejor chico', fmt(a.min)));
          const w2 = el('div', 'tcm-w'); w2.append('Mejor precio: ', el('b', '', donde(a))); r2.appendChild(w2); c.appendChild(r2);
        }
        let tip;
        if (cls === 'ok') tip = '👉 Compralo hoy en ' + nom(a.hoy.k) + (a.hoy.of ? ': está en oferta y es lo más barato que lo vimos.' : ': es lo más barato que lo vimos.');
        else if (a.lider && a.lider.d / a.lider.tot >= 0.6) tip = '👉 Suele estar más barato en ' + nom(a.lider.k) + ' (' + a.lider.d + ' de ' + a.lider.tot + ' días). Esperá una oferta ahí: ya estuvo a ' + fmt(a.min) + '.';
        else tip = '👉 Si podés esperar, apuntá a ' + fmt(a.min) + ': ya estuvo a ese precio.';
        c.append(el('div', 'tcm-tip', tip), el('div', 'tcm-more', 'Ver gráfico ›'));
      } else c.appendChild(el('div', 'tcm-w', 'Empezamos a guardar su precio todos los días. En unos días vas a ver acá cuándo conviene comprarlo.'));
      const ir = () => abrir(p.ean, p.name, p.img, volver);
      c.addEventListener('click', ir); c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(); } });
      return c;
    };
    const seccion = (cls, titulo, xs) => { if (!xs.length) return; const h = el('div', 'tcm-sec ' + cls); h.append(titulo, el('i', '', String(xs.length))); secs[cls] = h; cuerpo.appendChild(h); xs.forEach(x => cuerpo.appendChild(tarjeta(x, cls))); };
    seccion('ok', 'Comprá hoy', enMin);
    seccion('esp', 'Conviene esperar', esperar);
    seccion('sin', 'Sin historial todavía', sinH);
    cuerpo.appendChild(el('div', 'tch-n', 'Precio más bajo de los últimos ' + DIAS + ' días entre todas las tiendas donde vimos el producto, con la oferta aplicada. Tocá un producto para ver su gráfico.'));
  }

  // ---------- Todos los precios más bajos: cuánto hubiera costado la lista comprando cada producto en su mejor día y tienda ----------
  async function todosBajos(items, titulo){
    cerrar();
    const prods = [], vistos = new Set();
    (items || []).forEach(it => { const e = String(it.ean || '').replace(/\D/g, ''); if (/^\d{6,14}$/.test(e) && !vistos.has(e)) { vistos.add(e); prods.push({ ean: e, name: it.name || it.nombre || 'Producto', img: it.img || it.imagen || '', qty: Math.max(1, parseInt(it.qty || it.cantidad, 10) || 1) }); } });
    const ov = el('div', 'tch-ov'), m = el('div', 'tch-m'); m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    const x = el('button', 'tch-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.addEventListener('click', cerrar);
    const hd = el('div'); hd.style.paddingRight = '40px';
    const tt = el('div', 'tch-t'); tt.innerHTML = BAJA + ' Todos los precios más bajos'; tt.style.display = 'flex'; tt.style.alignItems = 'center'; tt.style.gap = '8px';
    hd.append(tt, el('div', 'tch-s', (titulo ? titulo + ' · ' : '') + 'últimos ' + DIAS + ' días'));
    const cuerpo = el('div'); cuerpo.appendChild(el('div', 'tch-msg', 'Buscando el mejor precio de cada producto…'));
    m.append(x, hd, cuerpo); ov.appendChild(m);
    ov.addEventListener('click', e => { if (e.target === ov) cerrar(); });
    document.addEventListener('keydown', esc);
    document.body.appendChild(ov); abierto = ov;
    const volver = () => todosBajos(items, titulo);
    if (!prods.length) { cuerpo.innerHTML = ''; cuerpo.appendChild(el('div', 'tch-msg', 'Esta lista no tiene productos con código de barras.')); return; }
    const sb = await sesion();
    if (!sb) { cuerpo.innerHTML = ''; cuerpo.appendChild(el('div', 'tch-msg', 'Ingresá a tu cuenta para ver este cálculo.')); return; }
    const desde = new Date(Date.now() - DIAS * 864e5).toISOString().slice(0, 10);
    const clave = prods.map(p => p.ean).join(',');
    let filas;
    if (ultMejores && ultMejores.clave === clave && Date.now() - ultMejores.t < 5 * 60e3) filas = ultMejores.filas;
    else {
      try { filas = await leerHistorial(sb, prods.map(p => p.ean), desde); } catch (e) { if (abierto === ov) { cuerpo.innerHTML = ''; cuerpo.appendChild(el('div', 'tch-msg', 'No se pudo leer el historial. Probá de nuevo en un rato.')); } return; }
      ultMejores = { clave, filas, t: Date.now() };
    }
    if (abierto !== ov) return;
    const porE = new Map(); filas.forEach(r => { if (!porE.has(r.ean)) porE.set(r.ean, []); porE.get(r.ean).push(r); });
    const filasP = [], sinH = [], sinHoy = [];
    let totMin = 0, totHoy = 0;
    prods.forEach(p => {
      const a = analizar(porE.get(p.ean) || []);
      if (!a) { sinH.push(p); return; }
      const w = a.vent.slice().sort((x, y) => x.p - y.p || (x.a < y.a ? -1 : 1))[0];
      const hoy = a.hoy && a.actual ? a.hoy : null;
      if (!hoy) { sinHoy.push(p); return; }   // sin precio de hoy no se puede comparar: queda fuera de los totales
      totMin += a.min * p.qty; totHoy += hoy.p * p.qty;
      filasP.push({ p, a, w, hoy, ahorro: (hoy.p - a.min) * p.qty });
    });
    cuerpo.innerHTML = '';
    if (!filasP.length) { cuerpo.appendChild(el('div', 'tch-msg', 'Todavía no hay suficiente historial de estos productos. Se guarda todos los días desde que están en la lista.')); return; }
    // Cómo compra hoy la mayoría: todo en una sola tienda. Para cada tienda, lo que gastarías hoy
    // y lo que hubieras pagado por esos mismos productos comprando cada uno en su mejor día y tienda.
    const porT = {};
    filasP.forEach(({ p, a }) => Object.entries(a.hoyT || {}).forEach(([k, pr]) => {
      const t = porT[k] || (porT[k] = { k, tot: 0, min: 0, n: 0 });
      t.tot += pr * p.qty; t.min += a.min * p.qty; t.n++;
    }));
    const tiendas = Object.values(porT).filter(t => t.n >= Math.max(1, Math.ceil(filasP.length * 0.3)))
      .map(t => Object.assign(t, { ah: t.tot - t.min, pc: t.tot > 0 ? Math.round((t.tot - t.min) / t.tot * 100) : 0 }))
      .sort((x, y) => (y.n - x.n) || (x.tot - y.tot));
    const ref = tiendas[0];   // la tienda única más conveniente: la que tiene más productos y, a igualdad, la más barata
    const card = el('div', 'tcb-card');
    card.appendChild(el('div', 'tcb-t', 'Comprando cada producto en su mejor día y tienda'));
    const tot = el('div', 'tcb-tot'); tot.textContent = fmt(totMin); card.appendChild(tot);
    if (ref && ref.ah > 0.5) {
      const r2 = el('div', 'tcb-ah'); r2.textContent = 'Ahorrás ' + fmt(ref.ah) + ' (' + ref.pc + '%)'; card.appendChild(r2);
      const r3 = el('div', 'tcb-r'); r3.append('frente a comprar todo hoy en ', el('b', '', nom(ref.k)), ref.n < filasP.length ? ' (tiene ' + ref.n + ' de ' + filasP.length + ')' : '', ', la tienda única más conveniente para tu lista');
      card.appendChild(r3);
    }
    if (tiendas.length) {
      card.appendChild(el('div', 'tcb-st', 'Si hoy comprás todo en una sola tienda'));
      tiendas.forEach(t => {
        const f = el('div', 'tcb-ti');
        const iz = el('div'); iz.append(el('b', '', nom(t.k)), ' ', el('span', 'tcb-tg', fmt(t.tot)));
        if (t.n < filasP.length) iz.appendChild(el('div', 'tcb-fa', 'Tiene ' + t.n + ' de ' + filasP.length + ' productos'));
        const de = el('div', 'tcb-sv', t.ah > 0.5 ? 'ahorrás ' + fmt(t.ah) + ' (' + t.pc + '%)' : 'ya es lo mejor');
        f.append(iz, de); card.appendChild(f);
      });
    }
    const r1 = el('div', 'tcb-r'); r1.style.marginTop = '10px';
    r1.append('Hoy, cada producto en su tienda más barata: ', el('b', '', fmt(totHoy)), totHoy - totMin > 0.5 ? ' (' + fmt(totHoy - totMin) + ' más)' : '');
    card.appendChild(r1);
    card.appendChild(el('div', 'tch-s', filasP.length + (filasP.length === 1 ? ' producto' : ' productos') + ', con sus cantidades' + (sinH.length + sinHoy.length ? ' · ' + (sinH.length + sinHoy.length) + ' sin datos suficientes (no se cuentan)' : '')
      + '. Si una tienda no tiene algún producto, se compara solo con los que sí tiene.'));
    cuerpo.appendChild(card);
    cuerpo.appendChild(el('div', 'tcm-sec', 'Dónde ahorrabas más'));
    filasP.sort((x, y) => y.ahorro - x.ahorro).forEach(({ p, a, w, hoy, ahorro: ah }) => {
      const c = el('div', 'tcb-row'); c.setAttribute('role', 'button'); c.tabIndex = 0;
      const ph = el('div', 'tch-ph'); if (p.img) { const i = el('img'); i.src = p.img; i.alt = ''; i.onerror = () => { ph.textContent = '🛒'; }; ph.appendChild(i); } else ph.textContent = '🛒';
      const b = el('div', 'tcb-b');
      b.appendChild(el('div', 'tcm-n', (p.qty > 1 ? p.qty + ' × ' : '') + p.name));
      const l1 = el('div', 'tcm-w'); l1.append(el('span', 'tcm-v mejor chico', fmt(a.min)), ' en ', el('b', '', nom(w.k)), ' ' + (w.a === w.b ? 'el ' + ddmm(w.a) : 'del ' + ddmm(w.a) + ' al ' + ddmm(w.b)));
      b.appendChild(l1);
      const l2 = el('div', 'tcm-w'); l2.append('Hoy ', el('b', '', fmt(hoy.p)), ' en ' + nom(hoy.k));
      if (ah > 0.5) l2.append(' · ', el('span', 'tcm-up', 'ahorrabas ' + fmt(ah))); else l2.append(' · ', el('span', 'tcm-ok', 'hoy es su mejor precio'));
      b.appendChild(l2);
      c.append(ph, b);
      const ir = () => abrir(p.ean, p.name, p.img, volver);
      c.addEventListener('click', ir); c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(); } });
      cuerpo.appendChild(c);
    });
    cuerpo.appendChild(el('div', 'tch-n', 'Precio más bajo de cada producto en los últimos ' + DIAS + ' días entre todas las tiendas donde lo vimos online, con la oferta aplicada, por la cantidad de tu lista. Arriba, lo que pagarías hoy comprando toda la lista en una sola tienda. Tocá un producto para ver su gráfico.'));
  }

  // ---------- Explicación en palabras (y en voz alta) de lo que pasó con el precio ----------
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const fechaL = iso => +iso.slice(8, 10) + ' de ' + MESES[+iso.slice(5, 7) - 1];
  const isoDe = d => new Date(d * 864e5).toISOString().slice(0, 10);
  const pct = (a, b) => Math.round((a / b - 1) * 100);
  const lista = xs => xs.length <= 1 ? (xs[0] || '') : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1];
  function rango(a, b){
    if (a === b) return 'el ' + fechaL(a);
    if (a.slice(5, 7) === b.slice(5, 7)) return 'del ' + (+a.slice(8, 10)) + ' al ' + fechaL(b);
    return 'del ' + fechaL(a) + ' al ' + fechaL(b);
  }
  function explicar(filas, porT, v, fin, ini, act, min, max){
    const out = [], tiendas = [...porT.keys()];
    const dIni = dia(ini), dFin = dia(fin);
    out.push({ txt: `Desde el ${fechaL(ini)} seguimos este producto en ${tiendas.length === 1 ? nom(tiendas[0]) : tiendas.length + ' tiendas: ' + lista(tiendas.map(nom))}.` });
    // Hoy
    const vAct = v(act.r), conOf = act.r.precio_promo && act.r.precio_promo < act.r.precio - 0.5;
    out.push({ txt: `${dia(fin) >= dia(hoyIso()) - 1 ? 'Hoy' : 'Lo último que vimos, el ' + fechaL(fin) + ','} el más barato está en ${nom(act.k)}, a ${fmt(vAct)}` + (conOf ? `, con oferta (${String(act.r.promo || 'descuento').split(' · ')[0]}).` : '.') });
    // Quién fue el más barato cada día, agrupado en tramos
    const tramos = [];
    for (let d = dIni; d <= dFin; d++) {
      let mejor = null;
      tiendas.forEach(k => { const r = porT.get(k).find(x => dia(x.fecha) <= d && d <= dia(x.hasta)); if (r && (!mejor || v(r) < mejor.p - 0.5)) mejor = { k, p: v(r) }; });
      if (!mejor) continue;
      const u = tramos[tramos.length - 1];
      if (u && u.k === mejor.k && u.b === d - 1) u.b = d; else tramos.push({ k: mejor.k, a: d, b: d });
    }
    if (tiendas.length > 1 && tramos.length) {
      if (tramos.length === 1) out.push({ txt: `${nom(tramos[0].k)} fue siempre el más barato, todos los días.` });
      else {
        const frases = tramos.slice(0, 5).map(t => `${nom(t.k)} ${rango(isoDe(t.a), isoDe(t.b))}`);
        out.push({ txt: `El más barato fue cambiando: ${lista(frases)}${tramos.length > 5 ? ', entre otros cambios' : ''}.` });
      }
      // La tienda que más días lo tuvo más barato
      const dias = {}; tramos.forEach(t => { dias[t.k] = (dias[t.k] || 0) + t.b - t.a + 1; });
      const tot = Object.values(dias).reduce((a, b) => a + b, 0), top = Object.entries(dias).sort((a, b) => b[1] - a[1])[0];
      if (tramos.length > 1 && top && tot >= 4) out.push({ txt: `${nom(top[0])} fue la tienda que más días lo tuvo más barato: ${top[1]} de ${tot}.`, top: top[0], share: top[1] / tot });
    }
    // Qué pasó en cada tienda
    tiendas.forEach(k => {
      const rs = porT.get(k), a = v(rs[0]), b = v(rs[rs.length - 1]), nOf = rs.filter(r => r.precio_promo && r.precio_promo < r.precio - 0.5).length;
      const mn = Math.min(...rs.map(v)), mx = Math.max(...rs.map(v));
      let t;
      if (mx - mn < Math.max(1, mn * 0.01)) t = `En ${nom(k)} se mantuvo en ${fmt(b)}`;
      else if (b > a * 1.02) t = `En ${nom(k)} subió de ${fmt(a)} a ${fmt(b)}, un ${pct(b, a)}% más`;
      else if (b < a * 0.98) t = `En ${nom(k)} bajó de ${fmt(a)} a ${fmt(b)}, un ${-pct(b, a)}% menos`;
      else t = `En ${nom(k)} varió entre ${fmt(mn)} y ${fmt(mx)}, y hoy está en ${fmt(b)}`;
      if (nOf && nOf === rs.length) t += ', siempre con oferta'; else if (nOf) t += nOf === 1 ? ', con una oferta en el período' : `, con ${nOf} ofertas en el período`;
      if (rs[rs.length - 1].hasta !== fin) t += `. No lo vemos desde el ${fechaL(rs[rs.length - 1].hasta)}`;
      out.push({ txt: t + '.' });
    });
    // Recomendación
    const sobreMin = vAct / min.p - 1;
    let rec;
    if (sobreMin <= 0.02) rec = `Buen momento para comprar: ${fmt(vAct)} es el precio más bajo que vimos desde el ${fechaL(ini)}.`;
    else if (sobreMin <= 0.08) rec = `Está cerca de su mínimo (${fmt(min.p)}, en ${nom(min.r.super)} el ${fechaL(min.r.fecha)}): comprarlo hoy en ${nom(act.k)} es razonable.`;
    else {
      rec = `Hoy está un ${Math.round(sobreMin * 100)}% arriba del precio más bajo que vimos (${fmt(min.p)}, en ${nom(min.r.super)} el ${fechaL(min.r.fecha)}).`;
      const ofs = filas.filter(r => r.precio_promo && r.precio_promo < r.precio - 0.5).length;
      rec += ofs >= 2 ? ' Si no lo necesitás ya, conviene esperar: suele entrar en oferta.' : ' Si podés esperar unos días, quizás baje.';
    }
    const top = out.find(x => x.top);
    if (top && top.share >= 0.6 && top.top !== act.k) rec += ` Para tener en cuenta: ${nom(top.top)} suele ser la más barata para este producto.`;
    out.push({ txt: rec, rec: true });
    return out;
  }
  // Voz: la del celular o la compu (Web Speech), en español. Los precios se dicen como números enteros.
  const voz = () => window.speechSynthesis;
  const hablando = () => !!(voz() && (voz().speaking || voz().pending));
  function callar(){ try { if (voz()) voz().cancel(); } catch (e) {} if (abierto) abierto.querySelectorAll('.tch-exp p.hab').forEach(p => p.classList.remove('hab')); }
  // Se elige la mejor voz femenina en español que tenga el equipo: primero las "naturales" (Edge: Elena de Argentina,
  // Dalia; Chrome: la de Google; iPhone/Mac: Paulina o Mónica en calidad mejorada) y nunca las masculinas ni las de efectos.
  const FEM = /elena|dalia|paloma|elvira|ximena|camila|valentina|sofia|sofía|lucia|lucía|paulina|m[oó]nica|marisol|francisca|helena|laura|sabina|angelica|angélica|soledad|esperanza|isabela|catalina|google espa|female|mujer/i;
  const MASC = /jorge|diego|tom[aá]s|[aá]lvaro|pablo|ra[uú]l|juan|carlos|enrique|alonso|gerardo|jorge|eddy|reed|rocko|grandpa|abuelo|male\b|hombre|lorenzo|tito|andr[eé]s/i;
  const RARA = /grandma|grandpa|shelley|sandy|rocko|reed|eddy|flo\b|bells|boing|bubbles|cellos|whisper|zarvox|trinoids|organ|bad news|good news|jester|superstar|wobble|albert|bahh|fred|junior|ralph|kathy/i;
  function vozEs(){
    const vs = ((voz() && voz().getVoices()) || []).filter(x => /^es/i.test(x.lang) && !RARA.test(x.name));
    if (!vs.length) return null;
    const pts = x => (FEM.test(x.name) ? 50 : 0) - (MASC.test(x.name) ? 100 : 0)
      + (/natural|neural|online/i.test(x.name) ? 30 : 0) + (/premium|enhanced|mejorad/i.test(x.name) ? 25 : 0) + (/google/i.test(x.name) ? 12 : 0)
      + (/^es[-_]AR/i.test(x.lang) ? 10 : /^es[-_](419|US|MX|UY|CL|CO)/i.test(x.lang) ? 6 : 0) + (x.localService === false ? 3 : 0);
    return vs.slice().sort((a, b) => pts(b) - pts(a))[0];
  }
  const paraDecir = t => t.replace(/\$ ?([\d.]+)/g, (m, n) => n.replace(/\./g, '') + ' pesos').replace(/(\d+)%/g, '$1 por ciento').replace(/\boff\b/gi, 'de descuento').replace(/\bDto\b/g, ' de descuento');
  function decir(partes, exp, alTerminar){
    if (!voz() || typeof SpeechSynthesisUtterance === 'undefined') { alTerminar(); return false; }
    callar();
    const ps = [...exp.querySelectorAll('p')], vz = vozEs();
    partes.forEach((pt, i) => {
      const u = new SpeechSynthesisUtterance(paraDecir(pt.txt));
      u.lang = vz ? vz.lang : 'es-AR'; if (vz) u.voice = vz; u.rate = 0.97; u.pitch = 1.05;
      u.onstart = () => { ps.forEach(p => p.classList.remove('hab')); if (ps[i]) { ps[i].classList.add('hab'); ps[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } };
      if (i === partes.length - 1) u.onend = u.onerror = () => { ps.forEach(p => p.classList.remove('hab')); alTerminar(); };
      voz().speak(u);
    });
    return true;
  }
  try { if (voz()) { voz().getVoices(); voz().onvoiceschanged = () => voz().getVoices(); } } catch (e) {}

  // Link desde el mail: ?hist=<ean>&hn=<nombre>. Se guarda por si hay que iniciar sesión, y se abre cuando la sesión está lista.
  try {
    const q = new URLSearchParams(location.search), h = (q.get('hist') || '').replace(/\D/g, '');
    if (h) {
      sessionStorage.setItem('tc-hist', JSON.stringify({ ean: h, n: q.get('hn') || '' }));
      q.delete('hist'); q.delete('hn');
      history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
    }
  } catch (e) {}
  let intentos = 0;
  const pendiente = setInterval(async () => {
    let p = null; try { p = JSON.parse(sessionStorage.getItem('tc-hist') || 'null'); } catch (e) {}
    if (!p || ++intentos > 60) { clearInterval(pendiente); return; }
    if (await sesion()) { clearInterval(pendiente); sessionStorage.removeItem('tc-hist'); abrir(p.ean, p.n || 'Producto'); }
  }, 1000);

  window.tcHistorial = { boton, abrir, cerrar, mejores, todosBajos, COPA };
  // Botón "Mejores precios" de las apps: la copa dorada en lugar del ícono de línea
  const pintarCopa = () => { document.querySelectorAll('.mejores-btn:not(.bajos-btn)').forEach(b => { const v = b.querySelector('svg:not(.copa)'); if (v) v.outerHTML = COPA; }); document.querySelectorAll('.bajos-btn').forEach(b => { const v = b.querySelector('svg:not(.copa)'); if (v) v.outerHTML = BAJA; }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pintarCopa); else pintarCopa();
})();
