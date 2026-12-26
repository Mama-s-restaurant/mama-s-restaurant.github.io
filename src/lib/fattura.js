// Lettura delle fatture elettroniche (FatturaPA): .xml, .xml.p7m (firmate) e .zip che le contengono.
// Tutto avviene nel browser: i file non passano da altri servizi.
import { unzipSync } from 'fflate';

// ---------- busta firmata .p7m: si prende il contenuto, senza verificare la firma ----------
function tlv(b, p) {
  const tag = b[p]; let q = p + 1;
  if ((tag & 31) === 31) while (b[q++] & 128);
  let len = b[q++];
  if (len === 128) len = -1; // lunghezza indefinita
  else if (len > 128) { let n = len & 127; if (n > 4) throw new Error('file firmato non leggibile'); len = 0; while (n--) len = len * 256 + b[q++]; }
  if (q > b.length) throw new Error('file firmato incompleto');
  return { tag, start: q, end: len < 0 ? -1 : q + len };
}
const atEnd = (b, p, t) => t.end < 0 ? b[p] === 0 && b[p + 1] === 0 : p >= t.end;
function skip(b, p) { const t = tlv(b, p); if (t.end >= 0) return t.end; let q = t.start; while (!atEnd(b, q, t)) q = skip(b, q); return q + 2; }
function octets(b, p, out) {
  const t = tlv(b, p);
  if (!(t.tag & 32)) { out.push(b.subarray(t.start, t.end)); return; }
  for (let q = t.start; !atEnd(b, q, t); q = skip(b, q)) octets(b, q, out);
}
export function unwrapP7m(b) {
  if (b[0] !== 0x30) b = Uint8Array.from(atob(new TextDecoder('latin1').decode(b).replace(/-----[^-]+-----|\s/g, '')), x => x.charCodeAt(0));
  const seq = tlv(b, 0), ctx = tlv(b, skip(b, seq.start)), signed = tlv(b, ctx.start);
  const encap = tlv(b, skip(b, skip(b, signed.start))), content = tlv(b, skip(b, encap.start)), out = [];
  octets(b, content.start, out);
  const all = new Uint8Array(out.reduce((a, x) => a + x.length, 0)); let o = 0;
  for (const x of out) { all.set(x, o); o += x.length; }
  return all;
}

// ---------- file scelti -> [{ name, bytes }] ----------
export function expand(name, bytes) {
  if (!/\.zip$/i.test(name)) return [{ name, bytes }];
  // i file di servizio dello SdI (metadati e ricevute) non sono fatture
  const files = unzipSync(bytes, { filter: f => /\.(xml|p7m|zip)$/i.test(f.name) && !/_(MT|RC|NS|MC|NE|DT|AT|EC|SE)_[^/]*\.xml$/i.test(f.name) && !f.name.startsWith('__MACOSX') });
  return Object.entries(files).flatMap(([n, b]) => expand(n.split('/').pop(), b));
}

// ---------- XML ----------
const kids = (el, name) => el ? [...el.children].filter(x => x.localName === name) : [];
const at = (el, path) => path.split('/').reduce((e, n) => kids(e, n)[0], el);
const txt = (el, path) => (path ? at(el, path) : el)?.textContent.trim() || '';
const n = (el, path) => { const v = parseFloat(txt(el, path)); return Number.isFinite(v) ? v : 0; };
const r2 = x => Math.round(x * 100) / 100;
const addDays = (iso, d) => { const x = new Date(iso + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };
const day = s => /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null;

function party(el) {
  const a = at(el, 'DatiAnagrafici') || at(el, 'IdentificativiFiscali') || el, id = at(a, 'IdFiscaleIVA');
  const code = txt(id, 'IdCodice'), an = at(a, 'Anagrafica') || a; // nella semplificata il nome sta direttamente sotto
  return { vat: code ? (txt(id, 'IdPaese') || 'IT').toUpperCase() + code.toUpperCase() : txt(a, 'CodiceFiscale').toUpperCase(),
    name: txt(an, 'Denominazione') || [txt(an, 'Nome'), txt(an, 'Cognome')].filter(Boolean).join(' ') || code };
}
function decode(bytes) {
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 200)), enc = head.match(/encoding\s*=\s*["']([\w-]+)["']/i)?.[1] || 'utf-8';
  try { return new TextDecoder(enc).decode(bytes); } catch (e) { return new TextDecoder().decode(bytes); }
}

// un file può contenere più fatture: ritorna una voce per ciascuna
export function parseFattura(name, bytes) {
  if (/\.p7m$/i.test(name)) bytes = unwrapP7m(bytes);
  let text = decode(bytes).replace(/^\uFEFF/, '').trim();
  const doc = new DOMParser().parseFromString(text, 'text/xml'), root = doc.documentElement;
  if (doc.getElementsByTagName('parsererror').length) throw new Error('file danneggiato o non leggibile');
  if (!/^FatturaElettronica/.test(root.localName)) throw new Error('non è una fattura elettronica');
  // gli allegati (di solito il PDF) pesano molto e non servono qui
  const att = [...root.getElementsByTagName('*')].filter(x => x.localName === 'Allegati');
  if (att.length) { att.forEach(x => x.remove()); text = new XMLSerializer().serializeToString(doc); }
  const h = at(root, 'FatturaElettronicaHeader'), supplier = party(at(h, 'CedentePrestatore')), buyer = party(at(h, 'CessionarioCommittente'));

  return kids(root, 'FatturaElettronicaBody').map(b => {
    const g = at(b, 'DatiGenerali/DatiGeneraliDocumento'), type = txt(g, 'TipoDocumento') || 'TD01', date = day(txt(g, 'Data'));
    if (!date || !txt(g, 'Numero')) throw new Error('mancano numero o data');
    const sign = type === 'TD04' || type === 'TD08' ? -1 : 1, goods = at(b, 'DatiBeniServizi');
    let vat_lines, lines;
    if (type === 'TD07' || type === 'TD08' || type === 'TD09') { // semplificata: importi IVA compresa
      const rows = kids(b, 'DatiBeniServizi');
      lines = rows.map(l => ({ text: txt(l, 'Descrizione'), total: n(l, 'Importo'), rate: n(l, 'DatiIVA/Aliquota') }));
      vat_lines = rows.map(l => { const t = n(l, 'Importo'), rate = n(l, 'DatiIVA/Aliquota'), tax = n(l, 'DatiIVA/Imposta') || r2(t - t / (1 + rate / 100)); return { rate, nature: txt(l, 'Natura'), taxable: r2(t - tax), tax }; });
    } else {
      lines = kids(goods, 'DettaglioLinee').map(l => ({ text: txt(l, 'Descrizione'), qty: txt(l, 'Quantita') ? n(l, 'Quantita') : null, unit: txt(l, 'UnitaMisura'), price: n(l, 'PrezzoUnitario'), total: n(l, 'PrezzoTotale'), rate: n(l, 'AliquotaIVA') }));
      vat_lines = kids(goods, 'DatiRiepilogo').map(l => ({ rate: n(l, 'AliquotaIVA'), nature: txt(l, 'Natura'), taxable: n(l, 'ImponibileImporto'), tax: n(l, 'Imposta') }));
    }
    // qualche programma scrive già negativi gli importi delle note di credito
    const s = x => sign < 0 ? -Math.abs(x) : x;
    const taxable = r2(vat_lines.reduce((a, x) => a + x.taxable, 0)), tax = r2(vat_lines.reduce((a, x) => a + x.tax, 0));
    const total = txt(g, 'ImportoTotaleDocumento') ? n(g, 'ImportoTotaleDocumento') : r2(taxable + tax);
    const dues = kids(b, 'DatiPagamento').flatMap(p => {
      const all = kids(p, 'DettaglioPagamento');
      // TP01 = a rate; con TP02 più righe sono modi alternativi di pagare lo stesso importo
      return txt(p, 'CondizioniPagamento') !== 'TP01' && all.length > 1 && all.every(x => n(x, 'ImportoPagamento') === n(all[0], 'ImportoPagamento')) && n(all[0], 'ImportoPagamento') >= total - 0.01 ? all.slice(0, 1) : all;
    }).map(d => {
      const from = day(txt(d, 'DataRiferimentoTerminiPagamento')), days = txt(d, 'GiorniTerminiPagamento');
      return { due: day(txt(d, 'DataScadenzaPagamento')) || (days ? addDays(from || date, Number(days)) : null), amount: s(n(d, 'ImportoPagamento')), method: txt(d, 'ModalitaPagamento') || null, iban: txt(d, 'IBAN') || null };
    });
    return { supplier, buyer, doc_type: type, number: txt(g, 'Numero'), doc_date: date, taxable: s(taxable), tax: s(tax), total: s(total), vat_lines, lines,
      note: at(g, 'DatiRitenuta') ? `Ritenuta d'acconto: ${kids(g, 'DatiRitenuta').map(x => txt(x, 'ImportoRitenuta')).join(' + ')} €` : '',
      dues: dues.length ? dues : [{ due: null, amount: s(total), method: null, iban: null }], source: 'xml', file_name: name, xml: text };
  });
}
