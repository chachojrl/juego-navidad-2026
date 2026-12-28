// Qué se celebra según la fecha de este dispositivo. Va en la cabecera, sin módulos, para que los colores estén puestos antes de pintar nada.
// Del 26 de diciembre al 6 de enero, Nochevieja y Año Nuevo; el resto, Nochebuena.
(() => {
  const calcular = (d = new Date()) => {
    const a = d.getFullYear(), m = d.getMonth(), dia = d.getDate(); const nuevo = m === 0 && dia <= 6, vieja = m === 11 && dia >= 26; const ano = nuevo ? a : a + 1;
    return { nochevieja: nuevo || vieja, nuevo, ano, medianoche: new Date(ano, 0, 1).getTime(), titulo: nuevo ? `Año Nuevo ${a}` : vieja ? `Nochevieja ${a}` : `Nochebuena ${a}`, saludo: nuevo ? `¡Feliz ${a}!` : vieja ? '¡Feliz Nochevieja!' : '¡Feliz Nochebuena!' };
  };
  globalThis.fiesta = calcular; if (typeof document === 'undefined' || !calcular().nochevieja) return;
  document.documentElement.classList.add('nochevieja'); const color = document.querySelector('meta[name="theme-color"]'); if (color) color.content = '#0b1433';
  document.addEventListener('DOMContentLoaded', () => {
    const f = calcular(), ancha = matchMedia('(min-width: 900px)').matches; // en pantallas anchas los fuegos van animados, detrás de todo
    document.title = document.title.replace(/Nochebuena \d+/, f.titulo); document.querySelectorAll('[data-fiesta]').forEach((n) => { n.textContent = f.titulo; });
    document.querySelectorAll('.paisaje').forEach((n) => { n.src = ancha ? '/img/pueblo-nochevieja-ancho.svg' : '/img/pueblo-nochevieja.svg'; });
  });
})();
