import os from 'node:os';

const VIRTUAL = /(vethernet|virtual|vmware|vbox|docker|wsl|hyper-v|br-|veth|virbr|tun|tap|utun|tailscale|zerotier|bridge|vpn|awdl|llw)/i;

/** Direcciones IPv4 de este equipo, con la más probable de la wifi primero. */
export function direcciones(interfaces = os.networkInterfaces()) {
  const lista = [];
  for (const [nombre, dirs] of Object.entries(interfaces)) {
    for (const d of dirs || []) {
      if ((d.family !== 'IPv4' && d.family !== 4) || d.internal || d.address.startsWith('169.254.')) continue;
      let nota = 0;
      if (d.address.startsWith('192.168.')) nota += 30;
      else if (d.address.startsWith('10.')) nota += 20;
      else if (/^172\.(1[6-9]|2\d|3[01])\./.test(d.address)) nota += 10;
      if (VIRTUAL.test(nombre) || d.address.startsWith('192.168.56.')) nota -= 40;
      if (/^(wi-?fi|wlan|wlp|en0|eth0|ethernet)/i.test(nombre)) nota += 5;
      lista.push({ nombre, ip: d.address, nota });
    }
  }
  return lista.sort((a, b) => b.nota - a.nota);
}

const LOCAL = /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/i;

/** URL que deben abrir los demás: la que ya funciona en la petición o, si es "localhost", la de la wifi. */
export function urlBase({ host, cfg, puerto }) {
  if (cfg.urlPublica) return cfg.urlPublica;
  const esquema = cfg.forzarHttps ? 'https' : 'http';
  if (host && !LOCAL.test(host) && /^[a-z0-9.:[\]-]{1,100}$/i.test(host)) return `${esquema}://${host}`;
  return `${esquema}://${direcciones()[0]?.ip || 'localhost'}:${puerto}`;
}
