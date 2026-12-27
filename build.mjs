import * as esbuild from 'esbuild';
import fs from 'fs';
const out = process.argv[2] || 'dist';
const V = Date.now().toString(36);
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync('public', out, { recursive: true });
for (const f of ['index.html', 'staff.html', 'admin.html', 'gestione.html']) {
  fs.writeFileSync(`${out}/${f}`, fs.readFileSync(`${out}/${f}`, 'utf8').replaceAll('__V__', V));
}
if (process.env.CONFIG) fs.copyFileSync(process.env.CONFIG, `${out}/config.js`);
await esbuild.build({ entryPoints: ['src/guest.js', 'src/staff.js', 'src/admin.js', 'src/gestione.js'], bundle: true, minify: true, format: 'esm', target: ['es2020', 'safari15'], outdir: out, splitting: true, chunkNames: 'chunks/[name]-[hash]', legalComments: 'none' });
for (const c of ['guest.css', 'staff.css', 'gestione.css']) fs.copyFileSync(`src/${c}`, `${out}/${c}`);
fs.copyFileSync('node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs', `${out}/pdf.worker.js`); // legge i PDF in Gestione, si scarica solo quando serve
fs.writeFileSync(`${out}/.nojekyll`, '');
console.log('built', out, V);
