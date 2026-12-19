// Traduzione automatica dei testi dell'admin con DeepL (facoltativo: serve il segreto DEEPL_KEY).
// Senza questa funzione l'admin usa il servizio gratuito MyMemory.
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const key = Deno.env.get('DEEPL_KEY');
  if (!key) return new Response(JSON.stringify({ error: 'no_key' }), { status: 501, headers: cors });
  const { texts, target } = await req.json();
  const host = key.endsWith(':fx') ? 'api-free.deepl.com' : 'api.deepl.com';
  const r = await fetch(`https://${host}/v2/translate`, {
    method: 'POST', headers: { Authorization: `DeepL-Auth-Key ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: texts, source_lang: 'IT', target_lang: target === 'en' ? 'EN-GB' : target.toUpperCase(), formality: 'prefer_less' }),
  });
  const d = await r.json();
  return new Response(JSON.stringify({ texts: (d.translations || []).map((x: { text: string }) => x.text) }), { headers: { ...cors, 'Content-Type': 'application/json' } });
});
