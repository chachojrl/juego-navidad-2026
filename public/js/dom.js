// Mini motor de vistas: se describe la pantalla entera y solo se cambia lo que es distinto.
// Todo el texto entra como nodo de texto, nunca como HTML.
const SVG = 'http://www.w3.org/2000/svg';

function montar(el, props, hijos) {
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'vars') for (const [n, x] of Object.entries(v)) el.style.setProperty(n, x);
    else if (k.slice(0, 2) === 'on') escuchar(el, k.slice(2).toLowerCase(), v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  const meter = (h) => {
    if (h === null || h === undefined || h === false || h === true) return;
    if (Array.isArray(h)) h.forEach(meter);
    else el.appendChild(h instanceof Node ? h : document.createTextNode(String(h)));
  };
  hijos.forEach(meter);
  return el;
}
export const h = (etiqueta, props, ...hijos) => montar(document.createElement(etiqueta), props, hijos);
export const s = (etiqueta, props, ...hijos) => montar(document.createElementNS(SVG, etiqueta), props, hijos);

function escuchar(el, tipo, fn) {
  if (!el._on) el._on = {};
  if (!(tipo in el._on)) el.addEventListener(tipo, (e) => el._on[tipo] && el._on[tipo](e));
  el._on[tipo] = fn;
}

const clave = (n) => (n.nodeType === 1 ? n.getAttribute('data-k') : null);
function parchear(viejo, nuevo) {
  if (viejo.nodeType === 3) { if (viejo.data !== nuevo.data) viejo.data = nuevo.data; return; }
  for (const a of Array.from(viejo.attributes)) if (a.name !== 'style' && !nuevo.hasAttribute(a.name) && a.name !== 'open') viejo.removeAttribute(a.name);
  for (const a of Array.from(nuevo.attributes)) if (a.name !== 'style' && viejo.getAttribute(a.name) !== a.value) viejo.setAttribute(a.name, a.value);
  if (viejo.style.cssText !== nuevo.style.cssText) viejo.style.cssText = nuevo.style.cssText;
  const eventos = nuevo._on || {};
  for (const t of Object.keys(viejo._on || {})) if (!(t in eventos)) viejo._on[t] = null;
  for (const t of Object.keys(eventos)) escuchar(viejo, t, eventos[t]);
  if (viejo.tagName === 'TEXTAREA' || nuevo.hasAttribute('data-fijo')) return;
  hijos(viejo, Array.from(nuevo.childNodes));
}
function hijos(padre, nuevos) {
  const conClave = new Map();
  for (const n of Array.from(padre.childNodes)) { const k = clave(n); if (k) conClave.set(k, n); }
  let actual = padre.firstChild;
  for (const nuevo of nuevos) {
    const k = clave(nuevo);
    let igual = null;
    if (k) igual = conClave.get(k) || null;
    else if (actual && !clave(actual) && actual.nodeType === nuevo.nodeType && actual.nodeName === nuevo.nodeName) igual = actual;
    if (igual && igual.nodeName === nuevo.nodeName) {
      if (igual !== actual) padre.insertBefore(igual, actual); else actual = actual.nextSibling;
      parchear(igual, nuevo);
    } else padre.insertBefore(nuevo, actual);
  }
  while (actual) { const sig = actual.nextSibling; padre.removeChild(actual); actual = sig; }
}
/** Deja `padre` con el contenido descrito, conservando foco, animaciones y lo que se esté escribiendo. */
export function pintar(padre, ...contenido) {
  const caja = document.createElement('div');
  montar(caja, null, contenido);
  hijos(padre, Array.from(caja.childNodes));
}

export const menosMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function almacen(clave_, valor) {
  try {
    if (valor === undefined) return JSON.parse(localStorage.getItem(clave_));
    if (valor === null) localStorage.removeItem(clave_); else localStorage.setItem(clave_, JSON.stringify(valor));
  } catch { /* navegación privada: se juega igual, sin recordar */ }
  return null;
}
