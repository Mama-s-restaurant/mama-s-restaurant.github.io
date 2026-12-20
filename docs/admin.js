import{a as B,b as H,c as Y,d as q}from"./chunks/chunk-WRRYVEDI.js";import{B as O,D as G,G as v,a as n,b,c as E,g as V,h as R,p,q as w,r as N,t as P}from"./chunks/chunk-ZW4URLB6.js";R("it");var L=document.getElementById("app"),k=["de","nl","en","fr"],le={it:"Italiano",de:"Tedesco",nl:"Olandese",en:"Inglese",fr:"Francese"},U=["Lun","Mar","Mer","Gio","Ven","Sab","Dom"],i={me:void 0,tab:location.hash.replace("#","")||"menu",venues:[],sections:[],items:[],specials:[],events:[],settings:null,profiles:[],venue:"rest",kind:"menu",edit:null,toast:"",loginErr:"",busy:!1,stats:null,range:{from:N(w().date,-6),to:w().date}};async function f(e){let{data:t,error:a}=await e;if(a)throw a;return t}function h(e){i.toast=e,c(),clearTimeout(h.h),h.h=setTimeout(()=>{i.toast="",c()},3500)}var T=e=>i.venues.find(t=>t.id===e);async function ne(e,t){try{let{data:o,error:d}=await v.functions.invoke("translate",{body:{texts:[e],target:t}});if(!d&&o?.texts?.[0])return o.texts[0]}catch{}let s=(await(await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(e)}&langpair=it|${t}&de=${encodeURIComponent(i.settings?.privacy?.email||"")}`)).json())?.responseData?.translatedText;if(!s||/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(s))throw new Error("traduzione non disponibile");return s}async function K(e,t={}){let a=(e.it||"").trim();return a?(await Promise.all(k.map(async l=>{if(!(t.onlyEmpty&&e[l]))try{e[l]=await ne(a,l)}catch{e[l]=e[l]||a}})),e):(k.forEach(l=>{e[l]=""}),e)}function g(e,t,a,l={}){let s=e[t]=e[t]||{},o=r=>{s.it=r.target.value,s._dirty=!0},d=l.multiline?"textarea":"input";return n`<div class="i18n">
    <label class="field"><span class="label">${a} (IT)</span>
      ${d==="textarea"?n`<textarea rows="2" .value=${s.it||""} @input=${o}></textarea>`:n`<input .value=${s.it||""} @input=${o}>`}</label>
    <details class="tr"><summary>Traduzioni ${k.every(r=>s[r])?"\u2713":"(da fare)"}</summary>
      ${k.map(r=>n`<label class="field"><span class="label">${le[r]}</span><input .value=${s[r]||""} @input=${u=>{s[r]=u.target.value,s["_m_"+r]=!0}}></label>`)}
      <button type="button" class="sbtn mt8" @click=${async()=>{i.busy=!0,c(),await K(s),k.forEach(r=>delete s["_m_"+r]),i.busy=!1,c()}}>${p("refresh",16)} Traduci di nuovo dall'italiano</button>
    </details></div>`}async function oe(e,t){for(let a of t){let l=e[a];if(l){if(l._dirty||k.some(s=>!l[s])){let s=k.filter(d=>l["_m_"+d]),o=Object.fromEntries(s.map(d=>[d,l[d]]));await K(l,{onlyEmpty:!l._dirty}),Object.assign(l,o)}for(let s of Object.keys(l))s.startsWith("_")&&delete l[s]}}}async function A(){let[e,t,a,l,s,o]=await Promise.all([f(v.from("venues").select("*").order("sort")),f(v.from("menu_sections").select("*").order("sort")),f(v.from("menu_items").select("*").order("sort")),f(v.from("specials").select("*").order("sort")),f(v.from("events").select("*").order("day",{ascending:!1})),f(v.from("settings").select("*").eq("id",1).single())]);Object.assign(i,{venues:e,sections:t,items:a,specials:l,events:s,settings:o})}async function X(){i.profiles=await f(v.from("profiles").select("*").order("created_at"))}var y=e=>JSON.parse(JSON.stringify(e));async function x(e,t,a=[],l=[]){i.busy=!0,c();try{await oe(t,a);let s={...t};["id","updated_at","created_at",...l].forEach(o=>delete s[o]),t.id?await f(v.from(e).update(s).eq("id",t.id)):await f(v.from(e).insert(s)),await A(),i.edit=null,h("Salvato \u2713")}catch(s){h("Errore: "+(s.message||s))}i.busy=!1,c()}async function M(e,t,a){if(confirm(`Eliminare ${a}?`)){try{await f(v.from(e).delete().eq("id",t)),await A(),i.edit=null,h("Eliminato")}catch(l){h("Errore: "+l.message)}c()}}async function z(e,t,a,l){let s=a+l;if(s<0||s>=t.length)return;let o=t[a],d=t[s],r=o.sort,u=d.sort===o.sort?o.sort+l:d.sort;try{await f(v.from(e).update({sort:u}).eq("id",o.id)),await f(v.from(e).update({sort:r}).eq("id",d.id)),await A()}catch(m){h("Errore: "+m.message)}c()}async function ce(e,t){let a=await new Promise((u,m)=>{let $=new Image;$.onload=()=>u($),$.onerror=m,$.src=URL.createObjectURL(e)}),l=Math.min(1,1600/Math.max(a.width,a.height)),s=document.createElement("canvas");s.width=Math.round(a.width*l),s.height=Math.round(a.height*l),s.getContext("2d").drawImage(a,0,0,s.width,s.height);let o=await new Promise(u=>s.toBlob(u,"image/jpeg",.82)),d=`${t}/${Date.now()}-${Math.random().toString(36).slice(2,7)}.jpg`,{error:r}=await v.storage.from("media").upload(d,o,{contentType:"image/jpeg",cacheControl:"31536000"});if(r)throw r;return v.storage.from("media").getPublicUrl(d).data.publicUrl}function C(e,t,a="Carica foto"){return n`<label class="sbtn" style="cursor:pointer">${p("image",16)} ${a}<input type="file" accept="image/*" hidden @change=${async l=>{let s=l.target.files[0];if(s){i.busy=!0,c();try{e(await ce(s,t)),h("Foto caricata: ricordati di salvare")}catch(o){h("Errore foto: "+o.message)}i.busy=!1,c()}}}></label>`}function ee(e=()=>!0){return n`<div class="chips" style="padding:0;margin:0 0 14px">${i.venues.filter(e).map(t=>n`<button class="chip ${i.venue===t.id?"on":""}" @click=${()=>{i.venue=t.id,i.edit=null,c()}}><span class="dot" style="background:${t.color};margin-right:6px"></span>${t.name}</button>`)}</div>`}function J(){let e=[["menu","Menu"],["bar","Menu bar"],["wine","Carta dei vini"],["aisle","Corsie Market"]],t=i.sections.filter(a=>a.venue===i.venue&&a.kind===i.kind);return n`<h1 class="ah">Menu e carte</h1>
    ${ee()}
    <div class="seg" style="max-width:520px">${e.map(([a,l])=>n`<button class=${i.kind===a?"on":""} @click=${()=>{i.kind=a,i.edit=null,c()}}>${l}</button>`)}</div>
    <div class="small mt8">Scrivi in italiano: le traduzioni si fanno da sole quando salvi. Puoi correggerle in "Traduzioni". Il numero tra parentesi sono gli allergeni.</div>
    ${t.map((a,l)=>n`<div class="asec">
      <div class="asec-h"><b>${a.name.it}</b>${a.visible?b:n`<span class="tag noshow">nascosta</span>`}
        <span style="flex:1"></span>
        <button class="iconbtn sm" title="Su" @click=${()=>z("menu_sections",t,l,-1)}>${p("up",16)}</button>
        <button class="iconbtn sm" title="Giù" @click=${()=>z("menu_sections",t,l,1)}>${p("down",16)}</button>
        <button class="sbtn" @click=${()=>{i.edit={t:"section",row:y(a)},c()}}>${p("edit",16)} Sezione</button></div>
      ${i.items.filter(s=>s.section_id===a.id).map((s,o,d)=>n`<div class="arow ${s.visible?"":"hid"}">
        <div class="tx" @click=${()=>{i.edit={t:"item",row:y(s)},c()}}><b>${s.name.it}${s.frozen?"*":""}</b>
          ${s.allergens?.length?n`<span class="small"> (${s.allergens.join(", ")})</span>`:b}
          <div class="small">${s.description?.it||""}</div>
          <div class="flags">${s.takeaway?n`<span class="tag confirmed">asporto</span>`:b}${s.available?b:n`<span class="tag pending">esaurito</span>`}${s.visible?b:n`<span class="tag noshow">nascosto</span>`}${k.every(r=>s.name[r])?b:n`<span class="tag noshow">da tradurre</span>`}</div></div>
        <div class="pr">${s.price_text||(s.price!=null?O(s.price):"")}${s.price_glass?n`<div class="small">calice ${O(s.price_glass)}</div>`:b}</div>
        <div class="ud"><button class="iconbtn sm" @click=${()=>z("menu_items",d,o,-1)}>${p("up",14)}</button><button class="iconbtn sm" @click=${()=>z("menu_items",d,o,1)}>${p("down",14)}</button></div>
      </div>`)}
      <button class="sbtn mt8" @click=${()=>{i.edit={t:"item",row:{section_id:a.id,name:{},description:{},price:null,price_glass:null,allergens:[],frozen:!1,vegetarian:!1,takeaway:i.venue===i.settings?.takeaway_venue&&i.kind==="menu",available:!0,visible:!0,sort:(i.items.filter(s=>s.section_id===a.id).pop()?.sort??-1)+1}},c()}}>${p("plus",16)} Aggiungi ${i.kind==="wine"?"vino":i.kind==="aisle"?"corsia":"piatto"}</button>
    </div>`)}
    <button class="btn btn-line mt16" style="max-width:320px" @click=${()=>{i.edit={t:"section",row:{venue:i.venue,kind:i.kind,name:{},note:{},visible:!0,sort:(t.pop()?.sort??0)+1}},c()}}>${p("plus")} Nuova sezione</button>`}function re(e){let t=i.sections.find(s=>s.id===e.section_id)?.kind,a=s=>o=>{e[s]=o.target.value===""?null:Number(String(o.target.value).replace(",","."))},l=s=>o=>{e[s]=o.target.checked};return n`<h2>${e.id?"Modifica":"Nuovo"} ${t==="wine"?"vino":t==="aisle"?"corsia":"piatto"}</h2>
    <form class="mform" @submit=${s=>{s.preventDefault(),x("menu_items",e,["name","description"])}}>
      ${g(e,"name",t==="wine"?"Nome del vino":"Nome")}
      ${g(e,"description",t==="wine"?"Zona \xB7 vitigno":"Descrizione",{multiline:t!=="wine"})}
      <label class="field"><span class="label">Sezione</span><select @change=${s=>{e.section_id=Number(s.target.value)}}>
        ${i.sections.filter(s=>s.venue===i.sections.find(o=>o.id===e.section_id)?.venue&&s.kind===t).map(s=>n`<option value=${s.id} ?selected=${s.id===e.section_id}>${s.name.it}</option>`)}</select></label>
      ${t!=="aisle"?n`<div class="two"><label class="field"><span class="label">${t==="wine"?"Prezzo bottiglia \u20AC":"Prezzo \u20AC"}</span><input inputmode="decimal" .value=${e.price??""} @input=${a("price")}></label>
        ${t==="wine"?n`<label class="field"><span class="label">Calice € (vuoto se non al calice)</span><input inputmode="decimal" .value=${e.price_glass??""} @input=${a("price_glass")}></label>`:t==="bar"?n`<label class="field"><span class="label">Prezzo scritto (facoltativo, es. € 5,00 / € 8,00)</span><input .value=${e.price_text??""} @input=${s=>{e.price_text=s.target.value.trim()||null}}></label>`:n`<span></span>`}</div>
      <div class="label mt8">Allergeni</div>
      <div class="allgrid">${V.slice(1).map((s,o)=>n`<label class="ck"><input type="checkbox" .checked=${e.allergens.includes(o+1)} @change=${d=>{e.allergens=d.target.checked?[...e.allergens,o+1].sort((r,u)=>r-u):e.allergens.filter(r=>r!==o+1)}}><span class="al">${o+1}</span>${s[0]}</label>`)}</div>
      <div class="flagsform">
        ${t==="menu"||t==="bar"?n`<label class="ck"><input type="checkbox" .checked=${e.frozen} @change=${l("frozen")}>Surgelato / abbattuto (*)</label>`:b}
        ${t==="menu"?n`<label class="ck"><input type="checkbox" .checked=${e.takeaway} @change=${l("takeaway")}>Ordinabile da asporto</label>`:b}
        <label class="ck"><input type="checkbox" .checked=${e.available} @change=${l("available")}>Disponibile (togli = esaurito)</label>
        <label class="ck"><input type="checkbox" .checked=${e.visible} @change=${l("visible")}>Visibile nel portale</label></div>`:n`
      <div class="photo" style=${e.photo?`background-image:url(${e.photo})`:""}></div>
      <div>${C(s=>{e.photo=s},"aisles")} ${e.photo?n`<button type="button" class="sbtn" @click=${()=>{e.photo=null,c()}}>Togli foto</button>`:b}</div>
      <label class="ck"><input type="checkbox" .checked=${e.visible} @change=${l("visible")}>Visibile nel portale</label>`}
      ${D(e,()=>M("menu_items",e.id,"questa voce"))}
    </form>`}function de(e){return n`<h2>${e.id?"Modifica sezione":"Nuova sezione"}</h2>
    <form class="mform" @submit=${t=>{t.preventDefault(),x("menu_sections",e,["name","note"])}}>
      ${g(e,"name","Nome sezione")}
      ${g(e,"note","Nota sotto la sezione (facoltativa)")}
      <label class="ck"><input type="checkbox" .checked=${e.visible} @change=${t=>{e.visible=t.target.checked}}>Visibile</label>
      ${e.kind==="menu"&&e.venue===i.settings?.takeaway_venue?n`<label class="ck"><input type="checkbox" .checked=${!!e.afternoon_takeaway} @change=${t=>{e.afternoon_takeaway=t.target.checked}}>Ordinabile da asporto anche nel pomeriggio della Pizzeria (es. Pizze)</label>`:b}
      ${D(e,()=>M("menu_sections",e.id,"la sezione e tutte le sue voci"))}
    </form>`}function D(e,t){return n`<div class="actions"><button type="button" class="btn btn-line" @click=${()=>{i.edit=null,c()}}>Annulla</button>
    ${e.id&&t?n`<button type="button" class="btn btn-line" style="max-width:120px" @click=${t}>${p("trash")}</button>`:b}
    <button class="btn btn-k" ?disabled=${i.busy}>${i.busy?"Salvo e traduco\u2026":"Salva"}</button></div>`}function ue(){let e=i.specials.filter(a=>a.venue===i.venue),t=w().date;return n`<h1 class="ah">Specials della lavagna</h1>${ee(a=>a.features?.menu)}
    <div class="small">Le date sono facoltative: se le metti, lo special compare solo in quei giorni (per esempio il weekend).</div>
    <div class="asec">${e.map((a,l)=>n`<div class="arow ${a.visible?"":"hid"}"><div class="tx" @click=${()=>{i.edit={t:"special",row:y(a)},c()}}>
      <b>${a.name.it}</b><div class="small">${a.valid_from||a.valid_to?`${a.valid_from?P(a.valid_from,{day:"numeric",month:"short"}):"\u2026"} \u2013 ${a.valid_to?P(a.valid_to,{day:"numeric",month:"short"}):"\u2026"}`:"sempre"}${a.valid_to&&a.valid_to<t?" \xB7 scaduto":""}</div></div>
      <div class="pr">${a.price_text?/^\d/.test(a.price_text)?"\u20AC "+a.price_text:a.price_text:""}</div>
      <div class="ud"><button class="iconbtn sm" @click=${()=>z("specials",e,l,-1)}>${p("up",14)}</button><button class="iconbtn sm" @click=${()=>z("specials",e,l,1)}>${p("down",14)}</button></div></div>`)}
      <button class="sbtn mt8" @click=${()=>{i.edit={t:"special",row:{venue:i.venue,name:{},price_text:"",valid_from:null,valid_to:null,visible:!0,sort:(e.at(-1)?.sort??-1)+1}},c()}}>${p("plus",16)} Aggiungi special</button></div>`}function pe(e){let t=a=>l=>{e[a]=l.target.value||null};return n`<h2>Special</h2><form class="mform" @submit=${a=>{a.preventDefault(),x("specials",e,["name"])}}>
    ${g(e,"name","Piatto")}
    <label class="field"><span class="label">Prezzo (es. 16 oppure "7 al calice")</span><input .value=${e.price_text||""} @input=${a=>{e.price_text=a.target.value}}></label>
    <div class="two"><label class="field"><span class="label">Dal (facoltativo)</span><input type="date" .value=${e.valid_from||""} @change=${t("valid_from")}></label>
      <label class="field"><span class="label">Al (facoltativo)</span><input type="date" .value=${e.valid_to||""} @change=${t("valid_to")}></label></div>
    <label class="ck"><input type="checkbox" .checked=${e.visible} @change=${a=>{e.visible=a.target.checked}}>Visibile</label>
    ${D(e,()=>M("specials",e.id,"lo special"))}</form>`}function me(){let e=w().date,t=i.events.filter(s=>s.day>=e).sort((s,o)=>s.day.localeCompare(o.day)),a=i.events.filter(s=>s.day<e),l=s=>n`<div class="arow ${s.visible?"":"hid"}" @click=${()=>{i.edit={t:"event",row:y(s)},c()}}>
    <div class="dt"><b>${Number(s.day.slice(8))}</b><span>${P(s.day,{month:"short"})}</span></div>
    <div class="tx"><b>${s.title.it}</b><div class="small"><span class="dot" style="background:${T(s.venue)?.color}"></span> ${T(s.venue)?.name} · ${P(s.day,{weekday:"long"})}${s.time?" \xB7 "+s.time:""}</div><div class="small">${s.note?.it||""}</div></div></div>`;return n`<h1 class="ah">Eventi</h1>
    <button class="btn btn-k" style="max-width:280px" @click=${()=>{i.edit={t:"event",row:{venue:"rest",day:e,time:"19:00",title:{},note:{},bookable:!1,visible:!0}},c()}}>${p("plus")} Nuovo evento</button>
    <div class="asec mt16"><div class="label">In programma</div>${t.length?t.map(l):n`<div class="small">Nessun evento futuro</div>`}</div>
    ${a.length?n`<details class="asec"><summary class="label">Passati (${a.length})</summary>${a.map(l)}</details>`:b}`}function be(e){return n`<h2>Evento</h2><form class="mform" @submit=${t=>{t.preventDefault(),x("events",e,["title","note"])}}>
    <label class="field"><span class="label">Locale</span><select @change=${t=>{e.venue=t.target.value}}>${i.venues.map(t=>n`<option value=${t.id} ?selected=${t.id===e.venue}>${t.name}</option>`)}</select></label>
    <div class="two"><label class="field"><span class="label">Giorno</span><input type="date" required .value=${e.day} @change=${t=>{e.day=t.target.value}}></label>
      <label class="field"><span class="label">Ora</span><input type="time" .value=${e.time||""} @change=${t=>{e.time=t.target.value||null}}></label></div>
    ${g(e,"title","Titolo")}
    ${g(e,"note","Dettagli (prezzo, su prenotazione\u2026)")}
    <label class="ck"><input type="checkbox" .checked=${e.visible} @change=${t=>{e.visible=t.target.checked}}>Visibile</label>
    ${D(e,()=>M("events",e.id,"l'evento"))}</form>`}function ae(e){return(e||[]).map(([t,a])=>`${t}-${a}`).join(", ")}function te(e){return e=(e||"").trim(),!e||/chius/i.test(e)?[]:e.split(/[,;]/).map(t=>t.trim().replace(/\./g,":").split(/\s*[-–]\s*/)).map(([t,a])=>[F(t),F(a)]).filter(([t,a])=>t&&a)}function F(e){let t=/^(\d{1,2})(?::(\d{2}))?$/.exec((e||"").trim());return t?`${t[1].padStart(2,"0")}:${t[2]||"00"}`:null}var ve={breakfast:"Colazioni",bar:"Bar",lunch:"Pranzo",pizzeria:"Pizzeria",dinner:"Cena"},Q=e=>e?`${Number(e.slice(3))}/${Number(e.slice(0,2))}`:"";function W(e){let t=/^(\d{1,2})\s*[\/.-]\s*(\d{1,2})$/.exec((e||"").trim());return t?`${t[2].padStart(2,"0")}-${t[1].padStart(2,"0")}`:null}function $e(e){let t=[],a=null;for(let l of e||[]){let s=/^(\d+)([a-z]*)$/i.exec(l);if(a&&s&&s[2]===a.suf&&Number(s[1])===a.b+1){a.b++;continue}a&&t.push(a.a===a.b?`${a.a}${a.suf}`:`${a.a}${a.suf}-${a.b}${a.suf}`),a=s?{a:Number(s[1]),b:Number(s[1]),suf:s[2]}:null,s||t.push(l)}return a&&t.push(a.a===a.b?`${a.a}${a.suf}`:`${a.a}${a.suf}-${a.b}${a.suf}`),t.join(", ")}function fe(e){return[...new Set((e||"").split(/[,;\s]+/).filter(Boolean).flatMap(t=>{let a=/^(\d+)([a-z]*)-(\d+)([a-z]*)$/i.exec(t);if(a&&(a[2]||a[4])===(a[4]||a[2])&&Number(a[3])>=Number(a[1])&&Number(a[3])-Number(a[1])<200){let l=a[2]||a[4];return Array.from({length:Number(a[3])-Number(a[1])+1},(s,o)=>`${Number(a[1])+o}${l}`)}return[t]}))]}function ge(e){let t=e.services=e.services||[];return n`<div class="label mt8">Orari per servizio <span class="small">(es. 12-14:30 · vuoto = chiuso quel giorno)</span></div>
    <div class="small">Ogni fascia ha un nome e, se serve, un periodo (es. Pizzeria dal 1/7 al 31/8). Sulla pagina del locale si vedono con il nome; "aperto ora" li considera tutti. L'asporto segue Pranzo e Cena (e la Pizzeria, solo pizze). Turni e coperti delle prenotazioni non cambiano: sono in "Prenotazioni".</div>
    ${t.map((a,l)=>n`<div class="svc">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
        <select style="height:40px;border-radius:12px;border:1.5px solid #000;padding:0 10px;background:transparent;font-weight:700" @change=${s=>{a.kind=s.target.value,c()}}>${Object.entries(ve).map(([s,o])=>n`<option value=${s} ?selected=${a.kind===s}>${o}</option>`)}</select>
        <label class="field" style="width:110px;margin:0"><span class="label">Dal (g/m)</span><input placeholder="sempre" .value=${Q(a.from)} @change=${s=>{a.from=W(s.target.value),a.from||delete a.from,c()}}></label>
        <label class="field" style="width:110px;margin:0"><span class="label">Al (g/m)</span><input placeholder="sempre" .value=${Q(a.to)} @change=${s=>{a.to=W(s.target.value),a.to||delete a.to,c()}}></label>
        <span style="flex:1"></span>
        <button type="button" class="iconbtn sm" title="Su" ?disabled=${!l} @click=${()=>{t.splice(l-1,0,t.splice(l,1)[0]),c()}}>${p("up",16)}</button>
        <button type="button" class="sbtn" @click=${()=>{t.splice(l,1),c()}}>${p("trash",14)} Togli</button></div>
      <div class="hoursgrid">${U.map((s,o)=>n`<label class="field"><span class="label">${s}</span><input .value=${ae(a.hours?.[String(o+1)])} @change=${d=>{a.hours={...a.hours||{},[String(o+1)]:te(d.target.value)},c()}}></label>`)}</div>
      <button type="button" class="sbtn" @click=${()=>{let s=a.hours?.["1"]||[];a.hours=Object.fromEntries([1,2,3,4,5,6,7].map(o=>[String(o),s])),c()}}>Copia il lunedì su tutti i giorni</button>
    </div>`)}
    <button type="button" class="sbtn" @click=${()=>{t.push({kind:"bar",hours:Object.fromEntries([1,2,3,4,5,6,7].map(a=>[String(a),[]]))}),c()}}>${p("plus",14)} Aggiungi un servizio</button>`}function he(e){let t=e.tables=e.tables||[];return n`<div class="label mt8">Tavoli per zona</div>
    <div class="small">Per l'assegnazione dei tavoli dal tablet. Numeri separati da virgola, intervalli col trattino: es. <b>1-12</b>, <b>1b-9b</b>, <b>22-47</b>.</div>
    ${t.map((a,l)=>n`<div class="two" style="align-items:end">
      <label class="field"><span class="label">Zona</span><input .value=${a.zone||""} @change=${s=>{a.zone=s.target.value.trim()}}></label>
      <div style="display:flex;gap:8px;align-items:end"><label class="field" style="flex:1"><span class="label">Tavoli (${(a.tables||[]).length})</span><input .value=${$e(a.tables)} @change=${s=>{a.tables=fe(s.target.value),c()}}></label>
        <button type="button" class="sbtn" style="margin-bottom:6px" @click=${()=>{t.splice(l,1),c()}}>${p("trash",14)}</button></div></div>`)}
    <button type="button" class="sbtn" @click=${()=>{t.push({zone:"",tables:[]}),c()}}>${p("plus",14)} Aggiungi una zona</button>`}function se(){let e=i.edit?.t==="venue"?i.edit.row:null;if(!e)return i.edit={t:"venue",row:y(T(i.venue))},se();let t=e.features=e.features||{};return n`<h1 class="ah">Locali</h1>
    <div class="chips" style="padding:0;margin:0 0 14px">${i.venues.map(a=>n`<button class="chip ${a.id===e.id?"on":""}" @click=${()=>{i.venue=a.id,i.edit={t:"venue",row:y(a)},c()}}><span class="dot" style="background:${a.color};margin-right:6px"></span>${a.name}</button>`)}</div>
    <form class="mform panel" @submit=${a=>{a.preventDefault(),x("venues",e,["tagline","description","short","hours_note","place_note"]).then(()=>{i.edit={t:"venue",row:y(T(e.id))},c()})}}>
      <div class="vprev" style="background:${e.color};color:${e.fg}"><img src=${G(e.id,e.fg)} alt=""></div>
      ${g(e,"tagline","Frase scritta a mano")}
      ${g(e,"short","Testo breve (riquadro in home)",{multiline:!0})}
      ${g(e,"description","Descrizione (pagina del locale)",{multiline:!0})}
      <div class="two"><label class="field"><span class="label">Apertura stagione</span><input type="date" .value=${e.season_from||""} @change=${a=>{e.season_from=a.target.value||null}}></label>
        <label class="field"><span class="label">Chiusura stagione</span><input type="date" .value=${e.season_to||""} @change=${a=>{e.season_to=a.target.value||null}}></label></div>
      ${e.services?.length?ge(e):n`<div class="label mt8">Orari della settimana <span class="small">(es. 12-14:30, 18:30-22:30 · vuoto = chiuso)</span></div>
      <div class="hoursgrid">${U.map((a,l)=>n`<label class="field"><span class="label">${a}</span><input .value=${ae(e.hours?.[String(l+1)])} @change=${s=>{e.hours={...e.hours||{},[String(l+1)]:te(s.target.value)},c()}}></label>`)}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="sbtn" @click=${()=>{let a=e.hours?.["1"]||[];e.hours=Object.fromEntries([1,2,3,4,5,6,7].map(l=>[String(l),a])),c()}}>Copia il lunedì su tutti i giorni</button>
        <button type="button" class="sbtn" @click=${()=>{e.services=[{kind:"bar",hours:y(e.hours||{})}],c()}}>Dividi gli orari per servizio (Bar, Colazioni, Pranzo…)</button></div>`}
      ${g(e,"hours_note","Nota sotto gli orari (facoltativa)")}
      ${e.features?.booking?he(e):b}
      ${g(e,"place_note","Dove si trova nel campeggio")}
      <label class="field" style="max-width:220px"><span class="label">Minuti a piedi dalla reception</span><input type="number" min="0" .value=${e.walk_minutes??""} @input=${a=>{e.walk_minutes=a.target.value?Number(a.target.value):null}}></label>
      <div class="label mt8">Foto</div>
      <div class="small">La prima foto della galleria è quella del riquadro in home. La foto grande è quella in alto nella pagina del locale.</div>
      <div class="photos"><div class="ph big" style="background-image:url(${e.hero_photo})"><span>grande</span></div>
        ${(e.photos||[]).map((a,l)=>n`<div class="ph" style="background-image:url(${a})"><button type="button" title="Togli" @click=${()=>{e.photos.splice(l,1),c()}}>${p("close",14)}</button>
          ${l?n`<button type="button" class="l" title="Prima" @click=${()=>{e.photos.unshift(e.photos.splice(l,1)[0]),c()}}>${p("up",14)}</button>`:b}</div>`)}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${C(a=>{e.hero_photo=a},e.id,"Cambia foto grande")}${C(a=>{e.photos=[...e.photos||[],a]},e.id,"Aggiungi alla galleria")}</div>
      <div class="label mt8">Cosa mostra la pagina</div>
      <div class="flagsform">${[["menu","Menu"],["wine","Carta dei vini"],["booking","Prenotazione tavoli"],["takeaway","Asporto"],["aisles","Corsie (Market)"]].map(([a,l])=>n`<label class="ck"><input type="checkbox" .checked=${!!t[a]} @change=${s=>{t[a]=s.target.checked}}>${l}</label>`)}</div>
      <div class="actions"><button class="btn btn-k" ?disabled=${i.busy}>${i.busy?"Salvo e traduco\u2026":"Salva il locale"}</button></div>
    </form>`}function ye(){let e=i.venues.filter(r=>r.features?.booking);e.find(r=>r.id===i.venue)||(i.venue=e[0]?.id);let t=i.edit?.t==="booking"&&i.edit.row.id===i.venue?i.edit.row:(i.edit={t:"booking",row:y(T(i.venue))}).row,a=t.booking=t.booking||{};a.services=a.services||[];let l=r=>u=>{a[r]=Number(u.target.value)},s=r=>{let u=[];return(r.slots||[]).forEach(m=>{let $=m.g||m.t,_=u.find(S=>S.k===$);_?_.t.push(m.t):u.push({k:$,t:[m.t],cap:m.cap})}),u.map(m=>`${m.t.join("+")}=${m.cap}`).join(", ")},o=r=>r.split(/[,;\n]/).map(u=>u.trim()).filter(Boolean).flatMap(u=>{let[m,$]=u.split(/\s*=\s*/),_=m.split(/\s*[+\/]\s*/).map(F).filter(Boolean);return _.map(S=>({t:S,g:_[0],cap:Number($)||0}))}),d=r=>{let u={};return(r.slots||[]).forEach(m=>{u[m.g||m.t]=m.cap}),Object.values(u).reduce((m,$)=>m+$,0)};return n`<h1 class="ah">Prenotazioni tavoli</h1>
    <div class="chips" style="padding:0;margin:0 0 14px">${e.map(r=>n`<button class="chip ${r.id===t.id?"on":""}" @click=${()=>{i.venue=r.id,i.edit=null,c()}}>${r.name}</button>`)}</div>
    <form class="mform panel" @submit=${r=>{r.preventDefault(),x("venues",t,[]).then(()=>{i.edit=null,c()})}}>
      <label class="ck big"><input type="checkbox" .checked=${!!a.enabled} @change=${r=>{a.enabled=r.target.checked,c()}}>Prenotazioni online attive</label>
      <div class="label mt8">Turni e coperti</div>
      <div class="small">Per ogni servizio scrivi i turni con i coperti. Gli orari d'arrivo dello stesso turno vanno uniti con +, es. <b>18:00+18:30=60, 19:30+20:00=60</b>: due turni da 60, l'ospite sceglie l'orario d'arrivo. Per fasce separate: <b>19:00=20, 19:30=20</b>.</div>
      ${a.services.map((r,u)=>n`<div class="svc">
        <div style="display:flex;align-items:center;gap:10px"><b>${r.id==="lunch"?"Pranzo":"Cena"}</b><span style="flex:1"></span><button type="button" class="sbtn" @click=${()=>{a.services.splice(u,1),c()}}>${p("trash",14)} Togli</button></div>
        <div class="daysck">${U.map((m,$)=>n`<label class="ck"><input type="checkbox" .checked=${(r.days||[]).includes($+1)} @change=${_=>{r.days=_.target.checked?[...r.days||[],$+1].sort():r.days.filter(S=>S!==$+1)}}>${m}</label>`)}</div>
        <label class="field"><span class="label">Turni = coperti</span><input .value=${s(r)} @change=${m=>{r.slots=o(m.target.value),c()}}></label>
        <div class="small">Totale: ${d(r)} coperti per servizio</div></div>`)}
      <div style="display:flex;gap:8px">${["lunch","dinner"].filter(r=>!a.services.find(u=>u.id===r)).map(r=>n`<button type="button" class="sbtn" @click=${()=>{a.services.push({id:r,days:[1,2,3,4,5,6,7],slots:r==="lunch"?[{t:"12:30",g:"12:30",cap:30}]:[{t:"19:00",g:"19:00",cap:50},{t:"21:00",g:"21:00",cap:50}]}),a.services.sort(u=>u.id==="lunch"?-1:1),c()}}>${p("plus",14)} ${r==="lunch"?"Pranzo":"Cena"}</button>`)}</div>
      <div class="label mt8">Conferma</div>
      <label class="field" style="max-width:420px"><span class="label">Conferma automatica fino a quante persone? (0 = le confermano sempre i camerieri)</span><input type="number" min="0" max="40" .value=${a.auto_confirm_max??0} @input=${l("auto_confirm_max")}></label>
      <div class="small">Oltre questo numero la richiesta arriva sul tablet "da confermare" e l'ospite vede "in attesa".</div>
      <div class="two"><label class="field"><span class="label">Massimo persone per prenotazione</span><input type="number" min="1" max="40" .value=${a.max_people??10} @input=${l("max_people")}></label>
        <label class="field"><span class="label">Prenotabile fino a quanti giorni prima</span><input type="number" min="1" max="120" .value=${a.days_ahead??30} @input=${l("days_ahead")}></label></div>
      <label class="field" style="max-width:420px"><span class="label">Preavviso minimo (minuti)</span><input type="number" min="0" .value=${a.min_notice_min??60} @input=${l("min_notice_min")}></label>
      <label class="field"><span class="label">Giorni chiusi (date separate da virgola, es. 2027-08-15)</span><input .value=${(a.closed_dates||[]).join(", ")} @change=${r=>{a.closed_dates=r.target.value.split(/[,\s]+/).filter(u=>/^\d{4}-\d{2}-\d{2}$/.test(u))}}></label>
      <div class="actions"><button class="btn btn-k" ?disabled=${i.busy}>Salva</button></div>
    </form>`}function ke(){let e=i.edit?.t==="settings"?i.edit.row:(i.edit={t:"settings",row:y(i.settings)}).row;e.privacy=e.privacy||{};let t=a=>l=>{e.privacy[a]=l.target.value};return n`<h1 class="ah">Asporto e impostazioni</h1>
    <form class="mform panel" @submit=${a=>{a.preventDefault(),x("settings",e,["takeaway_note"]).then(()=>{i.edit=null,c()})}}>
      <div class="label">Asporto</div>
      <label class="ck big"><input type="checkbox" .checked=${e.takeaway_open} @change=${a=>{e.takeaway_open=a.target.checked}}>Asporto attivo (si può mettere in pausa anche dal tablet)</label>
      <div class="two"><label class="field"><span class="label">Locale che riceve gli ordini</span><select @change=${a=>{e.takeaway_venue=a.target.value}}>${i.venues.map(a=>n`<option value=${a.id} ?selected=${a.id===e.takeaway_venue}>${a.name}</option>`)}</select></label>
        <label class="field"><span class="label">Tempo d'attesa mostrato (minuti)</span><input type="number" min="5" max="120" .value=${e.takeaway_wait} @input=${a=>{e.takeaway_wait=Number(a.target.value)}}></label></div>
      <label class="field" style="max-width:420px"><span class="label">Ordini aperti al massimo per piazzola</span><input type="number" min="1" max="10" .value=${e.max_open_orders_per_pitch} @input=${a=>{e.max_open_orders_per_pitch=Number(a.target.value)}}></label>
      ${g(e,"takeaway_note","Frase sotto il tempo d'attesa")}
      <div class="small">Gli ordini si accettano solo negli orari di apertura del locale che li riceve.</div>
      <div class="label mt16">Dati per l'informativa privacy</div>
      <label class="field"><span class="label">Ragione sociale (titolare)</span><input .value=${e.privacy.owner||""} @input=${t("owner")}></label>
      <div class="two"><label class="field"><span class="label">Indirizzo sede</span><input .value=${e.privacy.address||""} @input=${t("address")}></label>
        <label class="field"><span class="label">P. IVA</span><input .value=${e.privacy.vat||""} @input=${t("vat")}></label></div>
      <label class="field"><span class="label">Email per la privacy</span><input type="email" .value=${e.privacy.email||""} @input=${t("email")}></label>
      <div class="label mt16">Mappa del campeggio</div>
      <div class="small">Se carichi una piantina vera, sostituisce il disegno nella pagina Mappa.</div>
      ${e.map_image?n`<img src=${e.map_image} style="max-width:320px;border-radius:14px" alt="">`:b}
      <div style="display:flex;gap:8px">${C(a=>{e.map_image=a},"map","Carica piantina")}${e.map_image?n`<button type="button" class="sbtn" @click=${()=>{e.map_image=null,c()}}>Usa il disegno</button>`:b}</div>
      <div class="actions"><button class="btn btn-k" ?disabled=${i.busy}>Salva</button></div>
    </form>
    <div class="panel mt16"><div class="label">Link utili</div>
      <div class="small mt8">Portale ospiti: <a href="./" target="_blank">${location.origin+location.pathname.replace("admin.html","")}</a><br>
      Tablet staff: <a href="staff.html" target="_blank">${location.origin+location.pathname.replace("admin.html","staff.html")}</a></div></div>`}async function j(e){i.busy=!0,c();let{data:t,error:a}=await v.functions.invoke("admin-users",{body:e});return i.busy=!1,a||t?.error?(h("Errore: "+(t?.error||a?.message)),c(),!1):(await X(),h("Fatto \u2713"),c(),!0)}function _e(){return i.profiles.length||X().then(c),n`<h1 class="ah">Utenti</h1>
    <div class="small">Admin: vede e modifica tutto. Staff: solo la schermata del tablet (asporto, prenotazioni, esauriti).</div>
    <div class="asec mt16">${i.profiles.map(e=>n`<div class="arow"><div class="tx"><b>${e.display_name}</b> <span class="tag ${e.role==="admin"?"arrived":"confirmed"}">${e.role}</span><div class="small">Accesso: ${B(e.email)}</div></div>
      <div class="ud" style="flex-direction:row;gap:6px">
        <button class="sbtn" @click=${async()=>{let t=prompt("Nuova password (almeno 8 caratteri) per "+e.display_name);t&&j({action:"password",user_id:e.user_id,password:t})}}>Password</button>
        ${e.user_id!==i.me.user_id?n`<button class="sbtn" @click=${()=>{confirm("Eliminare "+e.display_name+"?")&&j({action:"delete",user_id:e.user_id})}}>${p("trash",14)}</button>`:b}</div></div>`)}</div>
    <form class="mform panel mt16" @submit=${async e=>{e.preventDefault();let t=Object.fromEntries(new FormData(e.target));await j({action:"create",...t})&&e.target.reset()}}>
      <div class="label">Nuovo utente</div>
      <div class="two"><label class="field"><span class="label">Nome</span><input name="name" required placeholder="Cucina"></label>
        <label class="field"><span class="label">Accesso (parola semplice o email)</span><input name="login" required placeholder="cucina" autocapitalize="none"></label></div>
      <div class="two"><label class="field"><span class="label">Password (min. 8)</span><input name="password" required minlength="8"></label>
        <label class="field"><span class="label">Ruolo</span><select name="role"><option value="staff">Staff (tablet)</option><option value="admin">Admin</option></select></label></div>
      <div class="actions"><button class="btn btn-k" ?disabled=${i.busy}>Crea utente</button></div>
    </form>`}async function Z(){try{i.stats=await f(v.rpc("stats",{p_from:i.range.from,p_to:i.range.to}))}catch(e){h("Errore: "+e.message)}c()}function I(e,t={}){let a=Object.entries(e||{}).sort((s,o)=>o[1]-s[1]),l=Math.max(1,...a.map(s=>s[1]));return a.length?n`<div class="bars">${a.map(([s,o])=>n`<div class="b"><span>${t[s]||s}</span><i style="width:${o/l*100}%"></i><b>${o}</b></div>`)}</div>`:n`<div class="small">Nessun dato</div>`}function xe(){i.stats||Z();let e=i.stats||{},t=(o,d)=>{i.range={from:o,to:d},Z()},a=w().date,l={home:"Home",asporto:"Asporto",carrello:"Carrello",prenota:"Prenota",eventi:"Eventi",mappa:"Mappa",locali:"Locali",privacy:"Privacy"};i.venues.forEach(o=>{l["v_"+o.id]=o.name,l["v_"+o.id+"_menu"]=o.name+" \xB7 menu",l["v_"+o.id+"_vini"]=o.name+" \xB7 vini"});let s=Object.values(e.visits_by_lang||{}).reduce((o,d)=>o+d,0);return n`<h1 class="ah">Statistiche</h1>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <button class="sbtn" @click=${()=>t(a,a)}>Oggi</button><button class="sbtn" @click=${()=>t(N(a,-6),a)}>7 giorni</button>
      <button class="sbtn" @click=${()=>t(N(a,-29),a)}>30 giorni</button><button class="sbtn" @click=${()=>t(a.slice(0,4)+"-01-01",a)}>Stagione</button>
      <input type="date" .value=${i.range.from} @change=${o=>t(o.target.value,i.range.to)}> → <input type="date" .value=${i.range.to} @change=${o=>t(i.range.from,o.target.value)}></div>
    <div class="kpis mt16">
      <div><b>${s}</b><span>aperture del portale</span></div>
      <div><b>${e.orders?.count??"\u2013"}</b><span>ordini asporto</span></div>
      <div><b>${e.orders?O(e.orders.total):"\u2013"}</b><span>incasso asporto</span></div>
      <div><b>${Object.values(e.reservations||{}).reduce((o,d)=>o+d.people,0)}</b><span>coperti prenotati</span></div></div>
    <div class="grid2 mt16">
      <div class="panel"><div class="label">Lingue degli ospiti</div>${I(e.visits_by_lang,{de:"Tedesco",nl:"Olandese",en:"Inglese",it:"Italiano",fr:"Francese"})}</div>
      <div class="panel"><div class="label">Pagine più viste</div>${I(e.visits_by_page,l)}</div>
      <div class="panel"><div class="label">Piatti più ordinati</div>${I(Object.fromEntries((e.top_items||[]).map(o=>[o.name,o.qty])))}</div>
      <div class="panel"><div class="label">Prenotazioni per locale</div>${Object.entries(e.reservations||{}).map(([o,d])=>n`<div class="kv"><span>${T(o)?.name}</span><b>${d.count} tavoli · ${d.people} coperti · ${d.noshow} no-show</b></div>`)}
        ${e.orders?.rejected?n`<div class="kv"><span>Ordini rifiutati</span><b>${e.orders.rejected}</b></div>`:b}</div>
    </div>
    <div class="small mt16">Contiamo solo numeri anonimi: nessun dato personale. I nomi degli ospiti si cancellano ogni lunedì notte.</div>`}var we=[["menu","Menu e vini","menu"],["specials","Specials","star"],["eventi","Eventi","cal"],["locali","Locali e orari","store"],["prenotazioni","Prenotazioni","clock"],["impostazioni","Asporto e privacy","gear"],["utenti","Utenti","user"],["statistiche","Statistiche","chart"]];function ze(){let e=i.edit;if(!e||["venue","booking","settings"].includes(e.t))return b;let t=e.t==="item"?re(e.row):e.t==="section"?de(e.row):e.t==="special"?pe(e.row):e.t==="event"?be(e.row):b;return n`<div class="modal top" @click=${a=>{a.target===a.currentTarget&&(i.edit=null,c())}}><div class="box wide aform">${t}</div></div>`}function c(){if(i.me===void 0){E(n`<div class="skeleton">Un attimo…</div>`,L);return}if(!i.me||i.me.role!=="admin"){E(n`${Y(i,c,ie,"Pagina admin")}${i.me&&i.me.role!=="admin"?n`<div class="center small">Questo utente non è admin. <a href="staff.html">Vai al tablet</a> · <a href="#" @click=${q}>Esci</a></div>`:b}`,L);return}let e={menu:J,specials:ue,eventi:me,locali:se,prenotazioni:ye,impostazioni:ke,utenti:_e,statistiche:xe}[i.tab]||J;E(n`<div class="adm">
    <aside><img src="img/logo_mamas_iv.png" alt="MAMA'S"><div class="label" style="color:var(--soft);margin:6px 0 18px">Admin</div>
      ${we.map(([t,a,l])=>n`<a href="#${t}" class=${i.tab===t?"on":""}>${p(l,18)} ${a}</a>`)}
      <span style="flex:1"></span>
      <a href="staff.html">${p("bell",18)} Tablet staff</a><a href="./" target="_blank">${p("eye",18)} Vedi il portale</a>
      <a href="#" @click=${t=>{t.preventDefault(),q()}}>${p("logout",18)} Esci (${i.me.display_name})</a></aside>
    <main>${i.venues.length?e():n`<div class="skeleton">Carico…</div>`}</main></div>
    ${ze()}${i.toast?n`<div class="toast">${i.toast}</div>`:b}`,L)}window.addEventListener("hashchange",()=>{i.tab=location.hash.replace("#","")||"menu",i.edit=null,i.tab==="statistiche"&&(i.stats=null),c(),window.scrollTo(0,0)});async function ie(){i.me=await H(),i.me?.role==="admin"&&await A(),c()}c();ie().catch(e=>{console.error(e),i.me=null,c()});export{K as autoTranslate};
