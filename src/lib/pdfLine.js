// Una riga di pdfText.js come testo semplice (qui a parte, per non caricare il lettore di PDF quando non serve)
export const line = row => row.map(i => i.s).join(' ').replace(/\s+/g, ' ');
