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
  .tcb-li{display:flex;justify-content:space-between;gap:10px;font-size:14px;padding:6px 0;border-top:1px dashed var(--line,#eee);margin-top:6px}
  .tcb-li b{color:#15803d;white-space:nowrap}[data-theme=dark] .tcb-li b{color:#4ade80}
  .tcb-av{margin:8px 0 6px;padding:9px 12px;border-radius:12px;background:#FFF4E0;border:2px solid #F2C98A;border-bottom-width:4px;color:#7A4500;font-size:13.5px;line-height:1.4}
  .tcb-av b{display:block;color:#A35F00;font-size:14.5px;margin-bottom:2px}
  .tcb-chip small{font-size:11.5px;font-weight:700;opacity:.7}
  .tcb-suc{display:inline-block;padding:1px 7px;border-radius:8px;background:#E6F0FF;color:#1D4ED8;font-size:11.5px;font-weight:800;white-space:nowrap}
  .tcs-lbl{font-size:12.5px;font-weight:800;color:var(--muted,#777);margin:12px 2px 0}
  .tct-par{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:14px 0 6px;align-items:start}
  .tct{background:#fff;color:#1b2140;border-radius:6px;padding:12px 9px 10px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11.5px;
    box-shadow:0 2px 0 rgba(0,0,0,.04),0 6px 18px rgba(0,0,0,.10);border-top:5px solid #9C95A6;position:relative;min-width:0}
  .tct.sc{border-top-color:#7CB342;background:#FBFFF5}
  .tct::after{content:"";position:absolute;left:0;right:0;bottom:-6px;height:6px;background:radial-gradient(circle at 5px -1px,transparent 5px,#fff 5.5px) 0 0/10px 6px repeat-x}
  .tct.sc::after{background:radial-gradient(circle at 5px -1px,transparent 5px,#FBFFF5 5.5px) 0 0/10px 6px repeat-x}
  .tct-h{font-family:inherit;font-weight:900;font-size:13px;text-align:center;text-transform:uppercase;letter-spacing:.03em}
  .tct.sc .tct-h{color:#3F7A12}
  .tct-sub{text-align:center;font-size:10.5px;color:#777;margin:2px 0 8px;padding-bottom:7px;border-bottom:1.5px dashed #ccc}
  .tct-l{display:grid;gap:1px;padding:4px 0;line-height:1.25;border-bottom:1px dotted #e3e3e3}
  .tct-l.mas{display:none}.tct-par.todo .tct-l.mas{display:grid}
  .tct-n{min-width:0;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;font-size:10.5px;color:#555}
  .tct-p{white-space:nowrap;font-weight:800;text-align:right;font-size:12px}.tct-p small{font-size:9.5px;font-weight:800;color:#3F7A12}
  .tct-t{display:flex;justify-content:space-between;align-items:baseline;gap:6px;margin-top:8px;padding-top:7px;border-top:1.5px dashed #ccc;font-size:11px;font-weight:800}
  .tct-t b{font-size:15px;font-weight:900}.tct.sc .tct-t b{color:#3F7A12}
  .tct-mas{appearance:none;display:block;margin:10px auto 0;font:inherit;font-size:13px;font-weight:800;cursor:pointer;background:none;border:0;color:var(--grape,#E2367F)}
  .tcb-gh{display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:4px 10px;margin:14px 4px 6px;padding:8px 12px;border-radius:12px;
    background:color-mix(in srgb,var(--grape,#FF2E7E) 8%,var(--card,#fff));font-size:13px;color:var(--muted,#666)}
  .tcb-gh b{font-size:15px;color:var(--ink,#1b2140)}
  .tcb-chips{display:flex;flex-wrap:wrap;gap:7px;margin:12px 0 2px}
  .tcb-chip{appearance:none;font:inherit;cursor:pointer;font-size:13.5px;font-weight:800;padding:6px 13px;border-radius:999px;color:var(--ink,#1b2140);
    background:var(--card,#fff);border:2px solid color-mix(in srgb,var(--grape,#FF2E7E) 16%,var(--line,#eee));border-bottom-width:4px}
  .tcb-chip.on{background:var(--grape,#FF2E7E);border-color:#C81D62;color:#fff}
  .tcb-of{display:inline-block;padding:1px 8px;border-radius:8px;background:#FF2E7E;color:#fff;font-size:12px;font-weight:800;white-space:nowrap}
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
    rows.forEach(sepaFix);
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
    return { min, max, maxR, nOf, vent, hoy, fin, actual: fin >= isoDe(dia(hoyIso()) - 1), lider: lider && tiendas.length > 1 ? { k: lider[0], d: lider[1], tot } : null, nT: tiendas.length };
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
    const v = r => (r.precio_promo && r.precio_promo < r.precio - 0.5 ? r.precio_promo : r.precio);
    // Precios Claros (SEPA): precio en sucursal de cada día, con sus promos. Si fue más bajo que el online, se usa ese (marcado "en sucursal")
    const sepaMin = new Map();   // ean|cadena -> { p, a, b, promo }
    try {
      const eansP = prods.map(p => p.ean);
      for (let i = 0; i < eansP.length; i += 25) {
        for (let off = 0; off < 20000; off += 1000) {
          const { data, error } = await sb.from('sepa_historial').select('ean,cadena,fecha,precio,promo_precio,promo').in('ean', eansP.slice(i, i + 25)).gte('fecha', desde).order('fecha').range(off, off + 999);
          if (error) throw error;
          (data || []).forEach(r => {
            if (FUERA.has(r.cadena)) return; sepaFix(r);
            const p = Math.min(r.precio || Infinity, r.promo_precio || Infinity); if (!isFinite(p) || p <= 0) return;
            const k = r.ean + '|' + r.cadena, m = sepaMin.get(k);
            if (!m || p < m.p - 0.5) sepaMin.set(k, { p, a: r.fecha, b: r.fecha, promo: r.promo_precio && r.promo_precio < (r.precio || Infinity) - 0.5 ? (r.promo || '') : '' });
            else if (Math.abs(p - m.p) <= 0.5 && dia(r.fecha) <= dia(m.b) + 1) m.b = r.fecha;
          });
          if (!data || data.length < 1000) break;
        }
      }
    } catch (e) { /* sin SEPA: se usa solo el historial online */ }
    if (abierto !== ov) return;
    const ayer = isoDe(dia(hoyIso()) - 1);
    // Por tienda: precio de hoy de cada producto y su precio más bajo en esa misma tienda en los últimos 30 días
    const porT = {};
    prods.forEach(p => {
      const rs = porE.get(p.ean) || [], ks = [...new Set(rs.map(r => r.super))];
      ks.forEach(k => {
        const rk = rs.filter(r => r.super === k && v(r) > 0);
        const hoyR = rk.filter(r => r.hasta >= ayer).sort((a, b) => v(a) - v(b))[0];
        if (!hoyR) return;   // hoy no lo vemos en esa tienda
        const a = analizar(rk);
        const t = porT[k] || (porT[k] = { k, filas: [], tot: 0, min: 0 });
        let w = a.vent.slice().sort((x, y) => x.p - y.p || (x.a < y.a ? -1 : 1))[0], suc = null;
        const sm = sepaMin.get(p.ean + '|' + k);
        if (sm && sm.p < a.min - 0.5) { a.min = sm.p; w = { k, a: sm.a, b: sm.b, p: sm.p }; suc = sm; }
        t.filas.push({ p, a, w, suc, hoyR, hoyP: v(hoyR), ahorro: (v(hoyR) - a.min) * p.qty });
        t.tot += v(hoyR) * p.qty; t.min += a.min * p.qty;
      });
    });
    const tiendas = Object.values(porT).sort((x, y) => (y.filas.length - x.filas.length) || (x.tot - y.tot));
    cuerpo.innerHTML = '';
    if (!tiendas.length) { cuerpo.appendChild(el('div', 'tch-msg', 'Todavía no hay suficiente historial de estos productos. Se guarda todos los días desde que están en la lista.')); return; }
    // Botones para elegir la tienda (arranca en la que tiene más productos de la lista)
    const chips = el('div', 'tcb-chips'), zona = el('div');
    cuerpo.append(chips, zona);
    const mostrar = k => {
      [...chips.children].forEach(b => b.classList.toggle('on', b.dataset.k === k));
      const t = porT[k], faltan = prods.length - t.filas.length;
      // 1) En oferta hoy: lo que ahorrás hoy (precio normal − precio de oferta)
      // 2) Sin oferta hoy: lo que te hubieras ahorrado comprándolo en su mejor precio de los últimos 30 días en esta tienda
      const ofHoy = [], perdidas = [], sinOf = [];
      let base = 0;
      t.filas.forEach(f => {
        const reg = f.hoyR.precio > 0 ? f.hoyR.precio : f.hoyP, q = f.p.qty;
        base += reg * q;
        // En oferta hoy: ahorro de la oferta de hoy (ahH) + lo extra si en los últimos 30 días estuvo todavía más barato (ahX)
        if (f.hoyR.precio_promo && f.hoyR.precio_promo < f.hoyR.precio - 0.5) ofHoy.push(Object.assign({}, f, { reg, ahH: (reg - f.hoyP) * q, ahX: Math.max(0, f.hoyP - f.a.min) * q, ah: (reg - Math.min(f.hoyP, f.a.min)) * q }));
        else if (f.hoyP - f.a.min > 0.5) perdidas.push(Object.assign({}, f, { ah: (f.hoyP - f.a.min) * q }));
        else sinOf.push(f);
      });
      // Los que en esta tienda nunca estuvieron en oferta: ¿en otra tienda estuvieron más baratos? (online o en sucursal, últimos 30 días)
      const SUPERS = new Set(['coto', 'carrefour', 'changomas', 'vea', 'jumbo', 'disco', 'dia']);
      const mismoRubro = k2 => SUPERS.has(k) === SUPERS.has(k2);
      const mejorOtra = f => {
        let best = null;
        const rs = porE.get(f.p.ean) || [];
        [...new Set(rs.map(r => r.super))].filter(k2 => k2 !== k && !FUERA.has(k2) && mismoRubro(k2)).forEach(k2 => {
          const rk = rs.filter(r => r.super === k2 && v(r) > 0); if (!rk.length) return;
          const a2 = analizar(rk), w2 = a2.vent.slice().sort((x, y) => x.p - y.p || (x.a < y.a ? -1 : 1))[0];
          if (!best || a2.min < best.p - 0.5) best = { k: k2, p: a2.min, a: w2.a, b: w2.b, suc: null };
        });
        sepaMin.forEach((m, key) => {
          const [e, k2] = key.split('|');
          if (e === f.p.ean && k2 !== k && mismoRubro(k2) && (!best || m.p < best.p - 0.5)) best = { k: k2, p: m.p, a: m.a, b: m.b, suc: m };
        });
        return best && best.p < f.hoyP - 0.5 ? best : null;
      };
      const otras = [], quedan = [];
      sinOf.forEach(f => { const o = mejorOtra(f); if (o) otras.push(Object.assign({}, f, { o, ah: (f.hoyP - o.p) * f.p.qty })); else quedan.push(f); });
      sinOf.length = 0; sinOf.push(...quedan);
      const aOtras = otras.reduce((a, f) => a + f.ah, 0);
      const aHoy = ofHoy.reduce((a, f) => a + f.ahH, 0), aPerd = perdidas.reduce((a, f) => a + f.ah, 0) + ofHoy.reduce((a, f) => a + f.ahX, 0), aTot = aHoy + aPerd + aOtras;
      const nMejor = perdidas.length + ofHoy.filter(f => f.ahX > 0.5).length;
      const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
      zona.innerHTML = '';
      const card = el('div', 'tcb-card');
      card.appendChild(el('div', 'tcb-t', 'Comprando en ' + nom(k) + ' en tiempo y forma'));
      if (faltan) {
        // Aviso bien visible: en esta tienda no está la lista completa
        const enT = new Set(t.filas.map(f => f.p.ean)), sin = prods.filter(p => !enT.has(p.ean)).map(p => p.name);
        const av = el('div', 'tcb-av');
        av.append(el('b', '', '⚠️ Ojo: en ' + nom(k) + ' no están todos los productos de tu lista'),
          el('div', '', 'Solo están ' + t.filas.length + ' de ' + prods.length + '. Faltan: ' + sin.slice(0, 3).join(', ') + (sin.length > 3 ? ' y ' + (sin.length - 3) + ' más' : '') + '.'));
        card.appendChild(av);
      }
      const tot = el('div', 'tcb-tot'); tot.textContent = fmt(base - aTot); card.appendChild(tot);
      const r0 = el('div', 'tcb-r'); r0.append('Tu carrito en ' + nom(k) + ' sin ninguna oferta: ', el('b', '', fmt(base))); card.appendChild(r0);
      const lin = (txt, n, v) => { const r = el('div', 'tcb-li'); r.append(el('span', '', txt + ' (' + plural(n, 'producto', 'productos') + ')'), el('b', '', fmt(v))); return r; };
      if (ofHoy.length) card.appendChild(lin('🔥 Ahorro con las ofertas de hoy', ofHoy.length, aHoy));
      if (nMejor) card.appendChild(lin('⏰ Ahorro extra comprando en su mejor día', nMejor, aPerd));
      if (otras.length) card.appendChild(lin('🛒 Ahorro comprándolos en otra tienda, en su mejor día', otras.length, aOtras));
      if (sinOf.length) { const r = lin('✅ Ya están a su mejor precio, sin ofertas en ' + DIAS + ' días', sinOf.length, 0); r.lastChild.textContent = '—'; card.appendChild(r); }
      const r2 = el('div', 'tcb-ah');
      r2.textContent = aTot > 0.5 ? 'Ahorro total ' + fmt(aTot) + ' (' + Math.round(aTot / base * 100) + '%)' : 'No hubo ofertas para tu lista';
      card.appendChild(r2);
      card.appendChild(el('div', 'tch-s', plural(t.filas.length, 'producto', 'productos') + ', con sus cantidades' + (faltan ? ' (los que faltan no se cuentan)' : '')));
      zona.appendChild(card);
      const tarjeta = (p, verde, l1txt, l2, suc, kk) => {
        const c = el('div', 'tcb-row'); c.setAttribute('role', 'button'); c.tabIndex = 0;
        const ph = el('div', 'tch-ph'); if (p.img) { const i = el('img'); i.src = p.img; i.alt = ''; i.onerror = () => { ph.textContent = '🛒'; }; ph.appendChild(i); } else ph.textContent = '🛒';
        const b = el('div', 'tcb-b');
        b.appendChild(el('div', 'tcm-n', (p.qty > 1 ? p.qty + ' × ' : '') + p.name));
        const l1 = el('div', 'tcm-w'); l1.append(el('span', 'tcm-v mejor chico', fmt(verde)), ' en ', el('b', '', nom(kk || k)), ' ' + l1txt);
        if (suc) l1.append(' ', el('span', 'tcb-suc', '🏬 en sucursal' + (suc.promo ? ' · ' + String(suc.promo).slice(0, 22) : '')));
        b.append(l1, l2); c.append(ph, b);
        const ir = () => abrir(p.ean, p.name, p.img, volver);
        c.addEventListener('click', ir); c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(); } });
        zona.appendChild(c);
      };
      const cartel = r => { const pc = Math.round((1 - r.precio_promo / r.precio) * 100), pr = String(r.promo || '').split(' · ')[0].trim();
        return el('span', 'tcb-of', pr && !/^\s*\d+\s*%/.test(pr) ? pr.slice(0, 24) : pc + '% off'); };
      if (ofHoy.length) {
        const h = el('div', 'tcm-sec', 'En oferta hoy '); h.appendChild(el('i', '', fmt(ofHoy.reduce((a, f) => a + f.ah, 0)))); zona.appendChild(h);
        ofHoy.sort((x, y) => y.ah - x.ah).forEach(f => {
          const l2 = el('div', 'tcm-w'); l2.append('Hoy ', el('b', '', fmt(f.hoyP)), ' ', cartel(f.hoyR), ' · normal ', el('s', '', fmt(f.reg)), ' · ', el('span', 'tcm-ok', 'ahorrás ' + fmt(f.ah)));
          if (f.ahX > 0.5) tarjeta(f.p, f.a.min, f.w.a === f.w.b ? 'el ' + ddmm(f.w.a) : 'del ' + ddmm(f.w.a) + ' al ' + ddmm(f.w.b), l2, f.suc);
          else tarjeta(f.p, f.hoyP, 'hoy, su mejor precio', l2);
        });
      }
      if (perdidas.length) {
        const h = el('div', 'tcm-sec', 'Estuvieron más baratos '); h.appendChild(el('i', '', fmt(perdidas.reduce((a, f) => a + f.ah, 0)))); zona.appendChild(h);
        perdidas.sort((x, y) => y.ah - x.ah).forEach(f => {
          const l2 = el('div', 'tcm-w'); l2.append('Hoy ', el('b', '', fmt(f.hoyP)), ' en ' + nom(k), ' · ', el('span', 'tcm-up', 'ahorrabas ' + fmt(f.ah)));
          tarjeta(f.p, f.a.min, f.w.a === f.w.b ? 'el ' + ddmm(f.w.a) : 'del ' + ddmm(f.w.a) + ' al ' + ddmm(f.w.b), l2, f.suc);
        });
      }
      if (otras.length) {
        const h = el('div', 'tcm-sec', 'Más baratos en otra tienda '); h.appendChild(el('i', '', fmt(aOtras))); zona.appendChild(h);
        // Agrupadas por tienda, primero la que más ahorro suma
        const grupos = new Map(); otras.forEach(f => (grupos.get(f.o.k) || grupos.set(f.o.k, []).get(f.o.k)).push(f));
        [...grupos.entries()].map(([k2, fs]) => [k2, fs, fs.reduce((a, f) => a + f.ah, 0)]).sort((x, y) => y[2] - x[2]).forEach(([k2, fs, sub]) => {
          const gh = el('div', 'tcb-gh'); gh.append(el('b', '', '🛒 ' + nom(k2)), el('span', '', plural(fs.length, 'producto', 'productos') + ' · ahorrás ' + fmt(sub))); zona.appendChild(gh);
          fs.sort((x, y) => y.ah - x.ah).forEach(f => {
            const l2 = el('div', 'tcm-w'); l2.append('Hoy ', el('b', '', fmt(f.hoyP)), ' en ' + nom(k) + ' (sin ofertas en ' + DIAS + ' días) · ', el('span', 'tcm-up', 'ahorrabas ' + fmt(f.ah)));
            tarjeta(f.p, f.o.p, f.o.a === f.o.b ? 'el ' + ddmm(f.o.a) : 'del ' + ddmm(f.o.a) + ' al ' + ddmm(f.o.b), l2, f.o.suc, f.o.k);
          });
        });
      }
      if (sinOf.length) {
        const h = el('div', 'tcm-sec', 'Sin ofertas en ' + DIAS + ' días '); h.appendChild(el('i', '', String(sinOf.length))); zona.appendChild(h);
        sinOf.forEach(f => { const l2 = el('div', 'tcm-w'); l2.append(el('span', 'tcm-ok', 'hoy está a su mejor precio')); tarjeta(f.p, f.hoyP, 'hoy', l2); });
      }
      zona.appendChild(el('div', 'tch-n', 'Cada producto se cuenta a su precio más bajo en ' + nom(k) + ' en los últimos ' + DIAS + ' días (con la oferta aplicada) contra su precio normal de hoy. 🏬 en sucursal: precio informado por la cadena a Precios Claros (SEPA, datos oficiales), cuando fue más bajo que el online. Más baratos en otra tienda: los que en ' + nom(k) + ' no tuvieron ofertas, a su precio más bajo en otra tienda. Todo por la cantidad de tu lista. Tocá un producto para ver su gráfico.'));
    };
    tiendas.forEach(t => { const b = el('button', 'tcb-chip', nom(t.k)); if (t.filas.length < prods.length) b.appendChild(el('small', '', ' ' + t.filas.length + '/' + prods.length)); b.type = 'button'; b.dataset.k = t.k; b.addEventListener('click', () => mostrar(t.k)); chips.appendChild(b); });
    mostrar(tiendas[0].k);
  }



  // Precios Claros: algunas cadenas (Carrefour) informan en "precio con promo" el MONTO DEL DESCUENTO y no el precio final
  // (7.600 con 20% off figura como 1.520). Si la "promo" es menos del 40% del precio, se toma como descuento.
  // Se descartan las promos de una sucursal puntual. La leyenda se acorta a lo que le sirve al usuario (2x1, 2da al 70%, 20% off…).
  function sepaFix(r) {
    if (!r || !(r.precio > 0) || !(r.promo_precio > 0)) return r;
    // Promos de una sucursal puntual (liquidación por cierre, reapertura, "sucursales indicadas"): no las consigue cualquiera
    if (/liquidaci|cierre|reapertura|sucursal(es)?\s+indicad|exclusiv\w*\s+(en\s+)?sucursal/i.test(String(r.promo || ''))) { r.promo_precio = null; r.promo = ''; return r; }
    if (r.promo_precio < r.precio * 0.4) r.promo_precio = r.precio - r.promo_precio;
    if (!(r.promo_precio < r.precio - 0.5)) { r.promo_precio = null; r.promo = ''; return r; }
    const pc = Math.round((1 - r.promo_precio / r.precio) * 100), t = String(r.promo || '');
    const m = t.match(/\d+\s*x\s*\d+|\d+\s*%[^.,;-]{0,22}|\d\s*(?:da|°|º)\s*(?:unidad\s*)?al\s*\d+\s*%/i);
    r.promo = m ? m[0].trim() : pc + '% off';
    return r;
  }
  // ---------- Simulación: compra habitual (todo un mismo día) vs Super Cart (cada producto en su mejor día) ----------
  const DSEM = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'], DCORTO = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const diaSem = d => new Date(d * 864e5).getUTCDay();
  async function simular(items, titulo){
    cerrar();
    const prods = [], vistos = new Set();
    (items || []).forEach(it => { const e = String(it.ean || '').replace(/\D/g, ''); if (/^\d{6,14}$/.test(e) && !vistos.has(e)) { vistos.add(e); prods.push({ ean: e, name: it.name || it.nombre || 'Producto', img: it.img || it.imagen || '', qty: Math.max(1, parseInt(it.qty || it.cantidad, 10) || 1) }); } });
    const ov = el('div', 'tch-ov'), m = el('div', 'tch-m'); m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    const x = el('button', 'tch-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.addEventListener('click', cerrar);
    const hd = el('div'); hd.style.paddingRight = '40px';
    hd.append(el('div', 'tch-t', '🧾 Simulá tu compra'), el('div', 'tch-s', (titulo ? titulo + ' · ' : '') + 'con precios reales de los últimos días'));
    const cuerpo = el('div'); cuerpo.appendChild(el('div', 'tch-msg', 'Armando los tickets con los precios de cada día…'));
    m.append(x, hd, cuerpo); ov.appendChild(m);
    ov.addEventListener('click', e => { if (e.target === ov) cerrar(); });
    document.addEventListener('keydown', esc);
    document.body.appendChild(ov); abierto = ov;
    const msg = t => { cuerpo.innerHTML = ''; cuerpo.appendChild(el('div', 'tch-msg', t)); };
    if (!prods.length) return msg('Esta lista no tiene productos con código de barras.');
    const sb = await sesion();
    if (!sb) return msg('Ingresá a tu cuenta para ver la simulación.');
    const desde = isoDe(dia(hoyIso()) - 34);
    let online = [], sepa = [];
    try {
      online = await leerHistorial(sb, prods.map(p => p.ean), desde);
      for (let i = 0; i < prods.length; i += 25) for (let off = 0; off < 20000; off += 1000) {
        const { data, error } = await sb.from('sepa_historial').select('ean,cadena,fecha,precio,promo_precio,promo').in('ean', prods.slice(i, i + 25).map(p => p.ean)).gte('fecha', desde).order('fecha').range(off, off + 999);
        if (error) break;
        sepa.push(...(data || []).filter(r => !FUERA.has(r.cadena)).map(sepaFix));
        if (!data || data.length < 1000) break;
      }
    } catch (e) { if (abierto === ov) msg('No se pudo leer el historial. Probá de nuevo en un rato.'); return; }
    if (abierto !== ov) return;
    // Precio de cada producto, en cada tienda, cada día: el más bajo entre el online y el de sucursal (SEPA) de ese día
    const hoyD = dia(hoyIso()), P = new Map();   // ean -> tienda -> Map(día -> { p, of, suc, promo })
    const poner = (ean, k, d, p, of, suc, promo) => {
      if (!(p > 0) || d > hoyD) return;
      const a = P.get(ean) || P.set(ean, new Map()).get(ean), b = a.get(k) || a.set(k, new Map()).get(k), y = b.get(d);
      if (!y || p < y.p - 0.5) b.set(d, { p, of, suc, promo });
    };
    online.forEach(r => {
      const of = r.precio_promo && r.precio_promo < r.precio - 0.5, p = of ? r.precio_promo : r.precio;
      for (let d = Math.max(dia(r.fecha), dia(desde)); d <= Math.min(dia(r.hasta), hoyD); d++) poner(r.ean, r.super, d, p, of, false, of ? r.promo : '');
    });
    sepa.forEach(r => {
      const of = r.promo_precio && r.promo_precio < (r.precio || Infinity) - 0.5;
      poner(r.ean, r.cadena, dia(r.fecha), of ? r.promo_precio : r.precio, of, true, of ? r.promo : '');
    });
    // Semanas completas con datos, contando hacia atrás desde hoy (hasta 4)
    let d0 = Infinity; P.forEach(a => a.forEach(b => b.forEach((_, d) => { if (d < d0) d0 = d; })));
    const semanas = []; for (let fin = hoyD; fin - 6 >= d0 && semanas.length < 4; fin -= 7) semanas.unshift({ a: fin - 6, b: fin });
    if (!semanas.length) return msg('Todavía no hay una semana completa de precios para estos productos. En unos días vas a poder ver la simulación.');
    const tiendas = {}; P.forEach(a => a.forEach((b, k) => { tiendas[k] = (tiendas[k] || 0) + 1; }));
    const orden = Object.keys(tiendas).sort((p, q) => tiendas[q] - tiendas[p]);
    if (!orden.length) return msg('Todavía no hay precios guardados de estos productos.');
    let tienda = orden[0], habitual = 6;   // sábado
    cuerpo.innerHTML = '';
    const chipsT = el('div', 'tcb-chips'), chipsD = el('div', 'tcb-chips'), zona = el('div');
    cuerpo.append(el('div', 'tcs-lbl', '¿Dónde comprás?'), chipsT, el('div', 'tcs-lbl', '¿Qué día hacés la compra?'), chipsD, zona);
    orden.forEach(k => { const b = el('button', 'tcb-chip', nom(k)); b.type = 'button'; b.dataset.k = k; b.addEventListener('click', () => { tienda = k; pintar(); }); chipsT.appendChild(b); });
    [1, 2, 3, 4, 5, 6, 0].forEach(i => { const b = el('button', 'tcb-chip', DSEM[i].slice(0, 3)); b.type = 'button'; b.dataset.d = i; b.addEventListener('click', () => { habitual = i; pintar(); }); chipsD.appendChild(b); });
    const pintar = () => {
      [...chipsT.children].forEach(b => b.classList.toggle('on', b.dataset.k === tienda));
      [...chipsD.children].forEach(b => b.classList.toggle('on', +b.dataset.d === habitual));
      let totA = 0, totB = 0; const lineas = new Map(), mejorDia = [0, 0, 0, 0, 0, 0, 0];
      semanas.forEach(s => {
        const dH = s.a + ((habitual - diaSem(s.a) + 7) % 7);   // el día habitual de esa semana
        prods.forEach(p => {
          const b = P.get(p.ean) && P.get(p.ean).get(tienda); if (!b) return;
          // Habitual: el precio de ese día (si ese día no se registró, el más cercano de la semana)
          let hA = null; for (let dd = 0; dd <= 6 && !hA; dd++) hA = b.get(dH - dd) && dH - dd >= s.a ? b.get(dH - dd) : (b.get(dH + dd) && dH + dd <= s.b ? b.get(dH + dd) : null);
          if (!hA) return;
          // Super Cart: el día más barato de esa semana
          let hB = null, dB = null; for (let d = s.a; d <= s.b; d++) { const y = b.get(d); if (y && (!hB || y.p < hB.p - 0.5)) { hB = y; dB = d; } }
          totA += hA.p * p.qty; totB += hB.p * p.qty;
          if (hB.p < hA.p - 0.5) mejorDia[diaSem(dB)]++;
          const L = lineas.get(p.ean) || lineas.set(p.ean, { p, a: 0, b: 0, dB, hB, n: 0 }).get(p.ean);
          L.a += hA.p * p.qty; L.b += hB.p * p.qty; L.n++; if (hB.p * p.qty <= L.b / L.n + 0.5) { L.dB = dB; L.hB = hB; }
        });
      });
      zona.innerHTML = '';
      if (!lineas.size) { zona.appendChild(el('div', 'tch-msg', 'No hay precios de estos productos en ' + nom(tienda) + ' en esas semanas.')); return; }
      const nS = semanas.length, ah = totA - totB, pc = totA ? Math.round(ah / totA * 100) : 0;
      const periodo = nS === 1 ? 'la semana del ' + ddmm(isoDe(semanas[0].a)) + ' al ' + ddmm(isoDe(semanas[0].b)) : 'las últimas ' + nS + ' semanas (' + ddmm(isoDe(semanas[0].a)) + ' al ' + ddmm(isoDe(semanas[nS - 1].b)) + ')';
      const card = el('div', 'tcb-card');
      card.appendChild(el('div', 'tcb-t', 'Tu compra en ' + nom(tienda) + ', ' + periodo));
      const tot = el('div', 'tcb-tot'); tot.textContent = ah > 0.5 ? fmt(ah / nS) : fmt(0); card.appendChild(tot);
      card.appendChild(el('div', 'tcb-r', ah > 0.5 ? 'menos por semana, comprando cada producto el día que estuvo más barato' : 'Esa semana no hubo diferencias entre días'));
      if (ah > 0.5) {
        const r2 = el('div', 'tcb-ah'); r2.textContent = 'En un año: ' + fmt(ah / nS * 52) + ' (' + pc + '%)'; card.appendChild(r2);
        const top = mejorDia.map((n, i) => [i, n]).sort((p, q) => q[1] - p[1])[0];
        if (top[1]) { const r3 = el('div', 'tcb-r'); r3.append('El día que más productos estuvieron más baratos: ', el('b', '', DSEM[top[0]] + ' (' + top[1] + ')')); card.appendChild(r3); }
      }
      card.appendChild(el('div', 'tch-s', lineas.size + ' de ' + prods.length + ' productos con precio en ' + nom(tienda) + ' · con sus cantidades'));
      zona.appendChild(card);
      // Los dos tickets
      const ls = [...lineas.values()].sort((p, q) => (q.a - q.b) - (p.a - p.b));
      const tks = el('div', 'tct-par');
      const ticket = (cls, tit, sub, val, fila) => {
        const t = el('div', 'tct ' + cls);
        t.append(el('div', 'tct-h', tit), el('div', 'tct-sub', sub));
        const cuerpoT = el('div', 'tct-ls');
        ls.forEach((L, i) => { const f = el('div', 'tct-l' + (i >= 8 ? ' mas' : '')); f.append(el('span', 'tct-n', (L.p.qty > 1 ? L.p.qty + '× ' : '') + L.p.name)); fila(f, L); cuerpoT.appendChild(f); });
        t.appendChild(cuerpoT);
        const tt = el('div', 'tct-t'); tt.append(el('span', '', nS > 1 ? 'TOTAL x semana' : 'TOTAL'), el('b', '', fmt(val / nS))); t.appendChild(tt);
        return t;
      };
      tks.append(
        ticket('hab', 'Compra habitual', 'Todo el ' + DSEM[habitual].toLowerCase() + ' en ' + nom(tienda), totA, (f, L) => f.append(el('span', 'tct-p', fmt(L.a / L.n)))),
        ticket('sc', 'Con Super Cart', 'Cada producto en su mejor día', totB, (f, L) => {
          const p = el('span', 'tct-p', fmt(L.b / L.n));
          if (L.b < L.a - 0.5) p.appendChild(el('small', '', ' ' + DCORTO[diaSem(L.dB)] + (L.hB.suc ? ' 🏬' : '')));
          f.appendChild(p);
        }));
      zona.appendChild(tks);
      if (ls.length > 8) {
        const mas = el('button', 'tct-mas', 'Ver los ' + ls.length + ' productos'); mas.type = 'button';
        mas.addEventListener('click', () => { const ab = tks.classList.toggle('todo'); mas.textContent = ab ? 'Ver menos' : 'Ver los ' + ls.length + ' productos'; });
        zona.appendChild(mas);
      }
      zona.appendChild(el('div', 'tch-n', 'Precios reales de ' + nom(tienda) + ' de cada día: online y, cuando fue más bajo, el informado por la cadena a Precios Claros (🏬 sucursal). Compra habitual: todo el mismo día de la semana. Super Cart: cada producto el día de esa semana en que estuvo más barato. Los tickets están ordenados por la diferencia.' + (nS < 4 ? ' Por ahora hay ' + nS + (nS === 1 ? ' semana' : ' semanas') + ' de historial: se va a ir completando hasta 4.' : '')));
    };
    pintar();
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

  window.tcHistorial = { boton, abrir, cerrar, mejores, todosBajos, simular, COPA };
  // Botón "Mejores precios" de las apps: la copa dorada en lugar del ícono de línea
  const pintarCopa = () => { document.querySelectorAll('.mejores-btn:not(.bajos-btn)').forEach(b => { const v = b.querySelector('svg:not(.copa)'); if (v) v.outerHTML = COPA; }); document.querySelectorAll('.bajos-btn').forEach(b => { const v = b.querySelector('svg:not(.copa)'); if (v) v.outerHTML = BAJA; }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pintarCopa); else pintarCopa();
})();
