# MAMA'S – portale ospiti

Sito per gli ospiti del Camping Village Conca d'Oro (menu, vini, eventi, asporto, prenotazione tavoli),
schermata staff per tablet (`staff.html`), pannello di gestione (`admin.html`) e contabilità (`gestione.html`, solo per chi è in `gestione_access`).

- Sito pubblicato: https://mama-s-restaurant.github.io/ (cartella `docs/`, GitHub Pages).
- Database e accessi: Supabase (`supabase/`).
- Build: `npm i && node build.mjs docs`

Nessun dato degli ospiti, dei dipendenti o della contabilità è salvato in questo repository.

### Gestione: RiBa, dipendenti e mini bilancio
- I PDF (RiBa «Disposizioni pagate» della banca, Libro unico e Riepilogo paghe Zucchetti) si leggono nel browser con pdf.js (`src/lib/pdfText.js`, `pdf.worker.js`): il file non viene spedito, si salvano solo i dati estratti.
- `src/lib/riba.js`: lettura e abbinamento alle scadenze. `src/lib/paghe.js`: paghe e costo del personale; i contributi a testa sono una stima, il totale è esatto. `src/lib/bilancio.js`: voci del mini bilancio.
- Prove: `test/flow_gestione_conti.mjs`, con PDF inventati da `test/pdf_finti.mjs`. Non mettere mai qui PDF, nomi o importi veri.
