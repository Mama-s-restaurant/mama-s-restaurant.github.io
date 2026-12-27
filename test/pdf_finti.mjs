// PDF INVENTATI con la stessa impaginazione dei documenti veri: RiBa della banca, Libro unico, Riepilogo paghe
import fs from 'fs'; import { PDFDocument, StandardFonts, degrees } from 'pdf-lib';
const it = n => new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' }).format(n);
async function pdf(file, pages, extra) { // pagine: righe [y, [x, testo], …]; un testo con "<" davanti si allinea a destra su x
  const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica);
  for (const rows of pages) { const p = d.addPage([595, 842]); for (const [y, ...cells] of rows) for (const [x, t] of cells) { const r = t[0] === '<', s = r ? t.slice(1) : t; p.drawText(s, { x: r ? x - f.widthOfTextAtSize(s, 6) : x, y, size: 6, font: f }); } extra?.(p, f); }
  fs.writeFileSync(file, await d.save());
}
export const RIBA = [ // effetto, importo, beneficiario, causale
  ['000000000000001', 1220, 'BIRRE INVENTATE SRLVIA DELLE PROVE 7', 'FATTURA 000000501 DEL 30.04.2027'],
  ['000000000000002', 915, 'ORTOFRUTTA FINTA S.R.L.', 'SU FATTURE 7701 7702'],
  ['000000000000003', 333.33, 'CARTA PROVA S.P.A. PIAZZA NESSUNA 1', 'NS FORNITURA APRILE'],
  ['000000000000004', 610, 'GELATI IMMAGINARI SRL', 'DOC 55501 01-02 05 202755502 01-06 05 20'],
  ['000000000000005', 450, 'SURGELATI ESEMPIO S.P.A.', '0000099999 300427 0000'],
  ['000000000000006', 777.77, 'AZIENDA MAI VISTA SRL', 'PREMIO POLIZZA'],
  ['000000000000007', 88.8, 'SIGLA DIVERSA GMBH', '15073-5 2027-04-30'],
];
export async function riba(file, list = RIBA, wrong = 0) {
  const rows = [[700, [57, 'DATA:'], [116, 'da 31/05/2027 a 31/05/2027']], [640, [49, 'PAGAMENTO'], [96, 'SCADENZ.'], [148, 'NUM. EFFETTO'], [240, 'IMPORTO'], [283, 'DESCRIZIONE OPERAZIONE']]]; let y = 620;
  for (const [n, a, b, c] of list) { rows.push([y, [56, '31/05/2027'], [104, '31/05/2027'], [150, n], [279, '<' + it(a)], [283, 'Benef:' + b]], [y - 8, [283, 'Caus:' + c]], [y - 16, [283, 'A mezzo:BANCA FINTA SPA']], [y - 24, [283, 'Rif.:0000']]); y -= 36; }
  rows.push([y, [56, '31/05/2027'], [279, '<' + it(list.reduce((s, x) => s + x[1], 0) + wrong)], [283, 'TOTALE ADDEBITO']], [y - 10, [264, `2,40 Commissioni per n. ${String(list.length).padStart(7, '0')} effetti pagati`]]);
  await pdf(file, [rows], (p, f) => p.drawText('PORTAFOGLIO: DISPOSIZIONI PAGATE 99.999,99', { x: 20, y: 200, size: 8, font: f, rotate: degrees(90) }));
}
// due dipendenti e un amministratore: tutto inventato
export const PEOPLE = [
  { code: '0000101', name: 'ROSSI PROVA', role: 'CAMERIERE', hours: 160, base: 1800, x13: 150, x14: 150, tips: 100, tfr: 145, net: 1650 },
  { code: '0000102', name: 'VERDI ESEMPIO', role: 'CUOCO', hours: 120.5, base: 2000, x13: 170, x14: 170, tips: 80, tfr: 161.5, net: 1800, two: true },
  { code: '0000103', name: 'BIANCHI FINTA', role: '', hours: 0, comp: 1000, net: 700 }];
const C = x => ['<' + it(x)];
export async function libro(file) {
  const head = (code, name, role, kind, hours) => [[790, [431, 'Maggio 2027']], [770, [31, 'Codicesdipendente'], [98, 'COGNOMEsEsNOME'], [448, 'CodicesFiscale']], [762, [29, code], [99, name], [449, 'FINTO']],
    [750, [32, 'DatasdisNascita'], [90, 'DatasAssunzione'], [150, 'DatasCessazione']], [742, [168, kind], [259, kind === 'OPE' ? "5' Livello" : '']].filter(c => c[1] !== ''), [734, [29, '01-01-1990'], [77, '01-04-2027']], ...(role ? [[726, [168, role]]] : []),
    [715, [30, 'Settimane'], [182, 'Ore ordinarie'], [240, 'Ore straordinarie']], ...(hours ? [[707, [36, '5'], [183, it(hours)]]] : []), [690, [26, 'SOGG']], [660, [86, 'VOCIsVARIABILIsDELsMESE'], [251, 'IMPORTOsBASE'], [448, 'TRATTENUTE'], [518, 'COMPETENZE']]];
  const pages = [], foot = (paid, net) => [[200, [28, 'CONGUAGLIO']], [150, [423, 'TOTALEsCOMPETENZE'], ...(paid ? [[578, C(paid)[0]]] : [])], [130, [487, 'NETTOsDELsMESE']], ...(net ? [[120, [504, it(net) + ' €']]] : [])];
  const voice = (y, code, d, v, col = 569) => [y, [25, `${code} ${d}`], [315, '<9,99'], [col, '<' + it(v)]];
  let P = 0, N = 0;
  for (const p of PEOPLE) {
    const paid = p.comp || p.base + p.x13 + p.x14 + p.tips + p.tfr; P += paid; N += p.net;
    const h = head(p.code, p.name, p.role, p.comp ? 'Co.Co.Co' : 'OPE', p.hours);
    if (p.comp) { pages.push([...h, voice(640, '* *', '000318 COMPENSO', p.comp), ...foot(paid, p.net)]); continue; }
    pages.push([[780, [57, 'AZIENDA']], [700, [60, 'GIORNO'], [90, 'ORE']]]); // foglio presenze: va ignorato
    const v = [voice(640, '* *', 'Z00001 Retribuzione', p.base + 100), voice(632, '* *', 'Z02001 Assenza assunti/dimessi', 100, 493), voice(624, '* *', '000250 GRATIFICA NATALIZIA', p.x13), voice(616, '* *', '000252 QUATTORDICESIMA', p.x14), voice(608, '*', '000263 ACCONTO T.F.R.', p.tfr), voice(600, '', '008831 MANCIA', p.tips),
      [592, [25, "* ZP8165 T.F.R. gia' liquidato"], [502, '('], [569, '<999,99'], [571, ')']], voice(584, '*', 'Z00000 Contributo IVS', 175, 493)];
    pages.push(...(p.two ? [[...h, ...v, ...foot()], [...h, voice(640, '', 'F06990 Reddito di riferimento', 5), ...foot(paid, p.net)]] : [[...h, ...v, ...foot(paid, p.net)]]));
  }
  pages.push([[790, [431, 'Maggio 2027']], [770, [98, 'COGNOMEsEsNOME']], [762, [99, '***** RIEPILOGO GENERALE *****']], [660, [86, 'VOCIsVARIABILIsDELsMESE']], ...foot(P, N)]);
  await pdf(file, pages);
}
export async function riepilogo(file, gross = 4440) {
  const t = (y, l, ...v) => [y, [21, l], ...v.map(([x, n]) => [x, '<' + it(n)])], block = (n, voices, tot, bodies, y0 = 800) => { let y = y0; const r = [[y, [23, 'Prospetto riepilogativo elaborazione paghe']], [y -= 10, [23, 'Periodo di elaborazione:'], [149, 'Dal Maggio'], [204, '2027 Agg.1 - Al Maggio'], [315, '2027 Norm.']], [y -= 10, [21, `NUMERO DIPENDENTI ${n}`]]];
    for (const [l, v] of voices) r.push(t(y -= 10, l, [440, v])); r.push([y -= 10, [105, 'Totale retribuzioni'], [440, '<' + it(tot)]]);
    for (const [l, a] of bodies) r.push(t(y -= 10, 'Z00000 IVS', [440, 1], [508, 1]), [y -= 10, [65, `Totale id 1 ${l}`], [372, '<' + it(a)], [440, '<-10,00'], [508, '<' + it(a + 10)]]); return r; };
  const dip = [['1 Retribuzioni Lorde', gross], ['4 ACC.TFR', 306.5], ['87 mance', 180]], enti = [['Ente Bilaterale Finto', 12.5], ['I.N.P.S.', 1332]], amm = [['I.N.P.S. - Gestione separata', 160]];
  await pdf(file, [block(1, [['9 COMP.COLL.', 1000]], 1000, amm), block(2, dip, gross + 486.5, enti), block(3, [...dip, ['9 COMP.COLL.', 1000]], gross + 1486.5, [...enti, ...amm])]);
}
