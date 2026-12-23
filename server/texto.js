/** Limpieza de todo texto escrito por personas. El cliente, además, nunca usa innerHTML. */
export function limpiarTexto(valor, max) {
  if (typeof valor !== 'string') return '';
  const limpio = valor
    .slice(0, max * 8)
    .normalize('NFC')
    // controles, invisibles y marcas que cambian la dirección del texto
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ')
    .replace(/[\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF\u00AD\u115F\u1160\u3164\uFFA0]/g, '')
    .replace(/\p{M}{3,}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return [...limpio].slice(0, max).join('').trim();
}

/** Clave para comparar sin mayúsculas, tildes ni signos. */
export function clave(texto) {
  return String(texto).normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}\p{Extended_Pictographic}]+/gu, ' ').trim();
}
