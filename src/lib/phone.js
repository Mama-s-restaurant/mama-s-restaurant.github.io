// Telefono sempre in formato internazionale (+49…): serve per richiamare il cliente e, più avanti, per WhatsApp
export const PREFIXES = [['49', 'DE'], ['31', 'NL'], ['41', 'CH'], ['39', 'IT'], ['32', 'BE'], ['33', 'FR'], ['43', 'AT'], ['352', 'LU'], ['44', 'GB'], ['45', 'DK'], ['46', 'SE'], ['47', 'NO'], ['48', 'PL'], ['420', 'CZ'], ['34', 'ES']];
const BY_LANG = { de: '49', nl: '31', it: '39', fr: '33', en: '44' };

// prefisso proposto: prima il Paese impostato sul telefono (de-CH -> Svizzera), poi la lingua scelta
export function guessPrefix(lang) {
  for (const l of navigator.languages || []) {
    const p = PREFIXES.find(([, c]) => c === (l.split('-')[1] || '').toUpperCase());
    if (p) return p[0];
  }
  return BY_LANG[lang] || '49';
}
// "0151 234 567 89" + 49 -> "+4915123456789"; null se non è un numero plausibile
export function toIntl(prefix, raw) {
  let s = String(raw || '').replace(/\(0\)/g, '').replace(/[^\d+]/g, '');
  if (s.startsWith('00')) s = '+' + s.slice(2);
  if (!s.startsWith('+')) {
    if (!prefix) return null;
    if (prefix !== '39') s = s.replace(/^0/, ''); // in Italia lo zero dei fissi resta
    if (s.length < 6) return null;
    s = '+' + prefix + s;
  }
  return /^\+[1-9]\d{6,14}$/.test(s) ? s : null;
}
