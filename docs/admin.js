import{a as B,b as H,c as Y,d as D}from"./chunks/chunk-DHUXUDXY.js";import{B as O,D as R,G as b,a as n,b as m,c as N,g as V,h as G,p,q as z,r as E,t as S}from"./chunks/chunk-PIHDGTKY.js";G("it");var I=document.getElementById("app"),k=["de","nl","en","fr"],le={it:"Italiano",de:"Tedesco",nl:"Olandese",en:"Inglese",fr:"Francese"},U=["Lun","Mar","Mer","Gio","Ven","Sab","Dom"],s={me:void 0,tab:location.hash.replace("#","")||"menu",venues:[],sections:[],items:[],specials:[],events:[],settings:null,profiles:[],venue:"rest",kind:"menu",edit:null,toast:"",loginErr:"",busy:!1,stats:null,range:{from:E(z().date,-6),to:z().date}};async function f(e){let{data:t,error:a}=await e;if(a)throw a;return t}function h(e){s.toast=e,c(),clearTimeout(h.h),h.h=setTimeout(()=>{s.toast="",c()},3500)}var T=e=>s.venues.find(t=>t.id===e);async function ne(e,t){try{let{data:o,error:d}=await b.functions.invoke("translate",{body:{texts:[e],target:t}});if(!d&&o?.texts?.[0])return o.texts[0]}catch{}let i=(await(await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(e)}&langpair=it|${t}&de=${encodeURIComponent(s.settings?.privacy?.email||"")}`)).json())?.responseData?.translatedText;if(!i||/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(i))throw new Error("traduzione non disponibile");return i}async function K(e,t={}){let a=(e.it||"").trim();return a?(await Promise.all(k.map(async l=>{if(!(t.onlyEmpty&&e[l]))try{e[l]=await ne(a,l)}catch{e[l]=e[l]||a}})),e):(k.forEach(l=>{e[l]=""}),e)}function g(e,t,a,l={}){let i=e[t]=e[t]||{},o=r=>{i.it=r.target.value,i._dirty=!0},d=l.multiline?"textarea":"input";return n`<div class="i18n">
    <label class="field"><span class="label">${a} (IT)</span>
      ${d==="textarea"?n`<textarea rows="2" .value=${i.it||""} @input=${o}></textarea>`:n`<input .value=${i.it||""} @input=${o}>`}</label>
    <details class="tr"><summary>Traduzioni ${k.every(r=>i[r])?"\u2713":"(da fare)"}</summary>
      ${k.map(r=>n`<label class="field"><span class="label">${le[r]}</span><input .value=${i[r]||""} @input=${u=>{i[r]=u.target.value,i["_m_"+r]=!0}}></label>`)}
      <button type="button" class="sbtn mt8" @click=${async()=>{s.busy=!0,c(),await K(i),k.forEach(r=>delete i["_m_"+r]),s.busy=!1,c()}}>${p("refresh",16)} Traduci di nuovo dall'italiano</button>
    </details></div>`}async function oe(e,t){for(let a of t){let l=e[a];if(l){if(l._dirty||k.some(i=>!l[i])){let i=k.filter(d=>l["_m_"+d]),o=Object.fromEntries(i.map(d=>[d,l[d]]));await K(l,{onlyEmpty:!l._dirty}),Object.assign(l,o)}for(let i of Object.keys(l))i.startsWith("_")&&delete l[i]}}}async function A(){let[e,t,a,l,i,o]=await Promise.all([f(b.from("venues").select("*").order("sort")),f(b.from("menu_sections").select("*").order("sort")),f(b.from("menu_items").select("*").order("sort")),f(b.from("specials").select("*").order("sort")),f(b.from("events").select("*").order("day",{ascending:!1})),f(b.from("settings").select("*").eq("id",1).single())]);Object.assign(s,{venues:e,sections:t,items:a,specials:l,events:i,settings:o})}async function X(){s.profiles=await f(b.from("profiles").select("*").order("created_at"))}var y=e=>JSON.parse(JSON.stringify(e));async function x(e,t,a=[],l=[]){s.busy=!0,c();try{await oe(t,a);let i={...t};["id","updated_at","created_at",...l].forEach(o=>delete i[o]),t.id?await f(b.from(e).update(i).eq("id",t.id)):await f(b.from(e).insert(i)),await A(),s.edit=null,h("Salvato \u2713")}catch(i){h("Errore: "+(i.message||i))}s.busy=!1,c()}async function M(e,t,a){if(confirm(`Eliminare ${a}?`)){try{await f(b.from(e).delete().eq("id",t)),await A(),s.edit=null,h("Eliminato")}catch(l){h("Errore: "+l.message)}c()}}async function w(e,t,a,l){let i=a+l;if(i<0||i>=t.length)return;let o=t[a],d=t[i],r=o.sort,u=d.sort===o.sort?o.sort+l:d.sort;try{await f(b.from(e).update({sort:u}).eq("id",o.id)),await f(b.from(e).update({sort:r}).eq("id",d.id)),await A()}catch(v){h("Errore: "+v.message)}c()}async function ce(e,t){let a=await new Promise((u,v)=>{let $=new Image;$.onload=()=>u($),$.onerror=v,$.src=URL.createObjectURL(e)}),l=Math.min(1,1600/Math.max(a.width,a.height)),i=document.createElement("canvas");i.width=Math.round(a.width*l),i.height=Math.round(a.height*l),i.getContext("2d").drawImage(a,0,0,i.width,i.height);let o=await new Promise(u=>i.toBlob(u,"image/jpeg",.82)),d=`${t}/${Date.now()}-${Math.random().toString(36).slice(2,7)}.jpg`,{error:r}=await b.storage.from("media").upload(d,o,{contentType:"image/jpeg",cacheControl:"31536000"});if(r)throw r;return b.storage.from("media").getPublicUrl(d).data.publicUrl}function C(e,t,a="Carica foto"){return n`<label class="sbtn" style="cursor:pointer">${p("image",16)} ${a}<input type="file" accept="image/*" hidden @change=${async l=>{let i=l.target.files[0];if(i){s.busy=!0,c();try{e(await ce(i,t)),h("Foto caricata: ricordati di salvare")}catch(o){h("Errore foto: "+o.message)}s.busy=!1,c()}}}></label>`}function ee(e=()=>!0){return n`<div class="chips" style="padding:0;margin:0 0 14px">${s.venues.filter(e).map(t=>n`<button class="chip ${s.venue===t.id?"on":""}" @click=${()=>{s.venue=t.id,s.edit=null,c()}}><span class="dot" style="background:${t.color};margin-right:6px"></span>${t.name}</button>`)}</div>`}function J(){let e=[["menu","Menu"],["bar","Menu bar"],["wine","Carta dei vini"],["aisle","Corsie Market"]],t=s.sections.filter(a=>a.venue===s.venue&&a.kind===s.kind);return n`<h1 class="ah">Menu e carte</h1>
    ${ee()}
    <div class="seg" style="max-width:520px">${e.map(([a,l])=>n`<button class=${s.kind===a?"on":""} @click=${()=>{s.kind=a,s.edit=null,c()}}>${l}</button>`)}</div>
    <div class="small mt8">Scrivi in italiano: le traduzioni si fanno da sole quando salvi. Puoi correggerle in "Traduzioni". Il numero tra parentesi sono gli allergeni.</div>
    ${t.map((a,l)=>n`<div class="asec">
      <div class="asec-h"><b>${a.name.it}</b>${a.visible?m:n`<span class="tag noshow">nascosta</span>`}
        <span style="flex:1"></span>
        <button class="iconbtn sm" title="Su" @click=${()=>w("menu_sections",t,l,-1)}>${p("up",16)}</button>
        <button class="iconbtn sm" title="Giù" @click=${()=>w("menu_sections",t,l,1)}>${p("down",16)}</button>
        <button class="sbtn" @click=${()=>{s.edit={t:"section",row:y(a)},c()}}>${p("edit",16)} Sezione</button></div>
      ${s.items.filter(i=>i.section_id===a.id).map((i,o,d)=>n`<div class="arow ${i.visible?"":"hid"}">
        <div class="tx" @click=${()=>{s.edit={t:"item",row:y(i)},c()}}><b>${i.name.it}${i.frozen?"*":""}</b>
          ${i.allergens?.length?n`<span class="small"> (${i.allergens.join(", ")})</span>`:m}
          <div class="small">${i.description?.it||""}</div>
          <div class="flags">${i.takeaway?n`<span class="tag confirmed">asporto</span>`:m}${i.available?m:n`<span class="tag pending">esaurito</span>`}${i.visible?m:n`<span class="tag noshow">nascosto</span>`}${k.every(r=>i.name[r])?m:n`<span class="tag noshow">da tradurre</span>`}</div></div>
        <div class="pr">${i.price_text||(i.price!=null?O(i.price):"")}${i.price_glass?n`<div class="small">calice ${O(i.price_glass)}</div>`:m}</div>
        <div class="ud"><button class="iconbtn sm" @click=${()=>w("menu_items",d,o,-1)}>${p("up",14)}</button><button class="iconbtn sm" @click=${()=>w("menu_items",d,o,1)}>${p("down",14)}</button></div>
      </div>`)}
      <button class="sbtn mt8" @click=${()=>{s.edit={t:"item",row:{section_id:a.id,name:{},description:{},price:null,price_glass:null,allergens:[],frozen:!1,vegetarian:!1,takeaway:s.venue===s.settings?.takeaway_venue&&s.kind==="menu",available:!0,visible:!0,sort:(s.items.filter(i=>i.section_id===a.id).pop()?.sort??-1)+1}},c()}}>${p("plus",16)} Aggiungi ${s.kind==="wine"?"vino":s.kind==="aisle"?"corsia":"piatto"}</button>
    </div>`)}
    <button class="btn btn-line mt16" style="max-width:320px" @click=${()=>{s.edit={t:"section",row:{venue:s.venue,kind:s.kind,name:{},note:{},visible:!0,sort:(t.pop()?.sort??0)+1}},c()}}>${p("plus")} Nuova sezione</button>`}function re(e){let t=s.sections.find(i=>i.id===e.section_id)?.kind,a=i=>o=>{e[i]=o.target.value===""?null:Number(String(o.target.value).replace(",","."))},l=i=>o=>{e[i]=o.target.checked};return n`<h2>${e.id?"Modifica":"Nuovo"} ${t==="wine"?"vino":t==="aisle"?"corsia":"piatto"}</h2>
    <form class="mform" @submit=${i=>{i.preventDefault(),x("menu_items",e,["name","description"])}}>
      ${g(e,"name",t==="wine"?"Nome del vino":"Nome")}
      ${g(e,"description",t==="wine"?"Zona \xB7 vitigno":"Descrizione",{multiline:t!=="wine"})}
      <label class="field"><span class="label">Sezione</span><select @change=${i=>{e.section_id=Number(i.target.value)}}>
        ${s.sections.filter(i=>i.venue===s.sections.find(o=>o.id===e.section_id)?.venue&&i.kind===t).map(i=>n`<option value=${i.id} ?selected=${i.id===e.section_id}>${i.name.it}</option>`)}</select></label>
      ${t!=="aisle"?n`<div class="two"><label class="field"><span class="label">${t==="wine"?"Prezzo bottiglia \u20AC":"Prezzo \u20AC"}</span><input inputmode="decimal" .value=${e.price??""} @input=${a("price")}></label>
        ${t==="wine"?n`<label class="field"><span class="label">Calice € (vuoto se non al calice)</span><input inputmode="decimal" .value=${e.price_glass??""} @input=${a("price_glass")}></label>`:t==="bar"?n`<label class="field"><span class="label">Prezzo scritto (facoltativo, es. € 5,00 / € 8,00)</span><input .value=${e.price_text??""} @input=${i=>{e.price_text=i.target.value.trim()||null}}></label>`:n`<span></span>`}</div>
      <div class="label mt8">Allergeni</div>
      <div class="allgrid">${V.slice(1).map((i,o)=>n`<label class="ck"><input type="checkbox" .checked=${e.allergens.includes(o+1)} @change=${d=>{e.allergens=d.target.checked?[...e.allergens,o+1].sort((r,u)=>r-u):e.allergens.filter(r=>r!==o+1)}}><span class="al">${o+1}</span>${i[0]}</label>`)}</div>
      <div class="flagsform">
        ${t==="menu"||t==="bar"?n`<label class="ck"><input type="checkbox" .checked=${e.frozen} @change=${l("frozen")}>Surgelato / abbattuto (*)</label>`:m}
        ${t==="menu"?n`<label class="ck"><input type="checkbox" .checked=${e.takeaway} @change=${l("takeaway")}>Ordinabile da asporto</label>`:m}
        <label class="ck"><input type="checkbox" .checked=${e.available} @change=${l("available")}>Disponibile (togli = esaurito)</label>
        <label class="ck"><input type="checkbox" .checked=${e.visible} @change=${l("visible")}>Visibile nel portale</label></div>`:n`
      <div class="photo" style=${e.photo?`background-image:url(${e.photo})`:""}></div>
      <div>${C(i=>{e.photo=i},"aisles")} ${e.photo?n`<button type="button" class="sbtn" @click=${()=>{e.photo=null,c()}}>Togli foto</button>`:m}</div>
      <label class="ck"><input type="checkbox" .checked=${e.visible} @change=${l("visible")}>Visibile nel portale</label>`}
      ${q(e,()=>M("menu_items",e.id,"questa voce"))}
    </form>`}function de(e){return n`<h2>${e.id?"Modifica sezione":"Nuova sezione"}</h2>
    <form class="mform" @submit=${t=>{t.preventDefault(),x("menu_sections",e,["name","note"])}}>
      ${g(e,"name","Nome sezione")}
      ${g(e,"note","Nota sotto la sezione (facoltativa)")}
      <label class="ck"><input type="checkbox" .checked=${e.visible} @change=${t=>{e.visible=t.target.checked}}>Visibile</label>
      ${e.kind==="menu"&&e.venue===s.settings?.takeaway_venue?n`<label class="ck"><input type="checkbox" .checked=${!!e.afternoon_takeaway} @change=${t=>{e.afternoon_takeaway=t.target.checked}}>Ordinabile da asporto anche nel pomeriggio della Pizzeria (es. Pizze)</label>`:m}
      ${e.kind==="menu"&&e.venue===s.settings?.takeaway_venue?n`<label class="field" style="max-width:420px"><span class="label">Gli ordini di questa sezione vanno al tablet</span><select @change=${t=>{e.station=t.target.value}}>
        <option value="kitchen" ?selected=${(e.station||"kitchen")==="kitchen"}>Cucina</option><option value="pizza" ?selected=${e.station==="pizza"}>Pizzeria</option></select></label>`:m}
      ${q(e,()=>M("menu_sections",e.id,"la sezione e tutte le sue voci"))}
    </form>`}function q(e,t){return n`<div class="actions"><button type="button" class="btn btn-line" @click=${()=>{s.edit=null,c()}}>Annulla</button>
    ${e.id&&t?n`<button type="button" class="btn btn-line" style="max-width:120px" @click=${t}>${p("trash")}</button>`:m}
    <button class="btn btn-k" ?disabled=${s.busy}>${s.busy?"Salvo e traduco\u2026":"Salva"}</button></div>`}function ue(){let e=s.specials.filter(a=>a.venue===s.venue),t=z().date;return n`<h1 class="ah">Specials della lavagna</h1>${ee(a=>a.features?.menu)}
    <div class="small">Le date sono facoltative: se le metti, lo special compare solo in quei giorni (per esempio il weekend).</div>
    <div class="asec">${e.map((a,l)=>n`<div class="arow ${a.visible?"":"hid"}"><div class="tx" @click=${()=>{s.edit={t:"special",row:y(a)},c()}}>
      <b>${a.name.it}</b><div class="small">${a.valid_from||a.valid_to?`${a.valid_from?S(a.valid_from,{day:"numeric",month:"short"}):"\u2026"} \u2013 ${a.valid_to?S(a.valid_to,{day:"numeric",month:"short"}):"\u2026"}`:"sempre"}${a.valid_to&&a.valid_to<t?" \xB7 scaduto":""}</div></div>
      <div class="pr">${a.price_text?/^\d/.test(a.price_text)?"\u20AC "+a.price_text:a.price_text:""}</div>
      <div class="ud"><button class="iconbtn sm" @click=${()=>w("specials",e,l,-1)}>${p("up",14)}</button><button class="iconbtn sm" @click=${()=>w("specials",e,l,1)}>${p("down",14)}</button></div></div>`)}
      <button class="sbtn mt8" @click=${()=>{s.edit={t:"special",row:{venue:s.venue,name:{},price_text:"",valid_from:null,valid_to:null,visible:!0,sort:(e.at(-1)?.sort??-1)+1}},c()}}>${p("plus",16)} Aggiungi special</button></div>`}function pe(e){let t=a=>l=>{e[a]=l.target.value||null};return n`<h2>Special</h2><form class="mform" @submit=${a=>{a.preventDefault(),x("specials",e,["name"])}}>
    ${g(e,"name","Piatto")}
    <label class="field"><span class="label">Prezzo (es. 16 oppure "7 al calice")</span><input .value=${e.price_text||""} @input=${a=>{e.price_text=a.target.value}}></label>
    <div class="two"><label class="field"><span class="label">Dal (facoltativo)</span><input type="date" .value=${e.valid_from||""} @change=${t("valid_from")}></label>
      <label class="field"><span class="label">Al (facoltativo)</span><input type="date" .value=${e.valid_to||""} @change=${t("valid_to")}></label></div>
    <label class="ck"><input type="checkbox" .checked=${e.visible} @change=${a=>{e.visible=a.target.checked}}>Visibile</label>
    ${q(e,()=>M("specials",e.id,"lo special"))}</form>`}function me(){let e=z().date,t=s.events.filter(i=>i.day>=e).sort((i,o)=>i.day.localeCompare(o.day)),a=s.events.filter(i=>i.day<e),l=i=>n`<div class="arow ${i.visible?"":"hid"}" @click=${()=>{s.edit={t:"event",row:y(i)},c()}}>
    <div class="dt"><b>${Number(i.day.slice(8))}</b><span>${S(i.day,{month:"short"})}</span></div>
    <div class="tx"><b>${i.title.it}</b><div class="small"><span class="dot" style="background:${T(i.venue)?.color}"></span> ${T(i.venue)?.name} · ${S(i.day,{weekday:"long"})}${i.time?" \xB7 "+i.time:""}</div><div class="small">${i.note?.it||""}</div></div></div>`;return n`<h1 class="ah">Eventi</h1>
    <button class="btn btn-k" style="max-width:280px" @click=${()=>{s.edit={t:"event",row:{venue:"rest",day:e,time:"19:00",title:{},note:{},bookable:!1,visible:!0}},c()}}>${p("plus")} Nuovo evento</button>
    <div class="asec mt16"><div class="label">In programma</div>${t.length?t.map(l):n`<div class="small">Nessun evento futuro</div>`}</div>
    ${a.length?n`<details class="asec"><summary class="label">Passati (${a.length})</summary>${a.map(l)}</details>`:m}`}function ve(e){return n`<h2>Evento</h2><form class="mform" @submit=${t=>{t.preventDefault(),x("events",e,["title","note"])}}>
    <label class="field"><span class="label">Locale</span><select @change=${t=>{e.venue=t.target.value}}>${s.venues.map(t=>n`<option value=${t.id} ?selected=${t.id===e.venue}>${t.name}</option>`)}</select></label>
    <div class="two"><label class="field"><span class="label">Giorno</span><input type="date" required .value=${e.day} @change=${t=>{e.day=t.target.value}}></label>
      <label class="field"><span class="label">Ora</span><input type="time" .value=${e.time||""} @change=${t=>{e.time=t.target.value||null}}></label></div>
    ${g(e,"title","Titolo")}
    ${g(e,"note","Dettagli (prezzo, su prenotazione\u2026)")}
    <label class="ck"><input type="checkbox" .checked=${e.visible} @change=${t=>{e.visible=t.target.checked}}>Visibile</label>
    ${q(e,()=>M("events",e.id,"l'evento"))}</form>`}function ae(e){return(e||[]).map(([t,a])=>`${t}-${a}`).join(", ")}function te(e){return e=(e||"").trim(),!e||/chius/i.test(e)?[]:e.split(/[,;]/).map(t=>t.trim().replace(/\./g,":").split(/\s*[-–]\s*/)).map(([t,a])=>[F(t),F(a)]).filter(([t,a])=>t&&a)}function F(e){let t=/^(\d{1,2})(?::(\d{2}))?$/.exec((e||"").trim());return t?`${t[1].padStart(2,"0")}:${t[2]||"00"}`:null}var be={breakfast:"Colazioni",bar:"Bar",lunch:"Pranzo",pizzeria:"Pizzeria",dinner:"Cena"},Q=e=>e?`${Number(e.slice(3))}/${Number(e.slice(0,2))}`:"";function W(e){let t=/^(\d{1,2})\s*[\/.-]\s*(\d{1,2})$/.exec((e||"").trim());return t?`${t[2].padStart(2,"0")}-${t[1].padStart(2,"0")}`:null}function $e(e){let t=[],a=null;for(let l of e||[]){let i=/^(\d+)([a-z]*)$/i.exec(l);if(a&&i&&i[2]===a.suf&&Number(i[1])===a.b+1){a.b++;continue}a&&t.push(a.a===a.b?`${a.a}${a.suf}`:`${a.a}${a.suf}-${a.b}${a.suf}`),a=i?{a:Number(i[1]),b:Number(i[1]),suf:i[2]}:null,i||t.push(l)}return a&&t.push(a.a===a.b?`${a.a}${a.suf}`:`${a.a}${a.suf}-${a.b}${a.suf}`),t.join(", ")}function fe(e){return[...new Set((e||"").split(/[,;\s]+/).filter(Boolean).flatMap(t=>{let a=/^(\d+)([a-z]*)-(\d+)([a-z]*)$/i.exec(t);if(a&&(a[2]||a[4])===(a[4]||a[2])&&Number(a[3])>=Number(a[1])&&Number(a[3])-Number(a[1])<200){let l=a[2]||a[4];return Array.from({length:Number(a[3])-Number(a[1])+1},(i,o)=>`${Number(a[1])+o}${l}`)}return[t]}))]}function ge(e){let t=e.services=e.services||[];return n`<div class="label mt8">Orari per servizio <span class="small">(es. 12-14:30 · vuoto = chiuso quel giorno)</span></div>
    <div class="small">Ogni fascia ha un nome e, se serve, un periodo (es. Pizzeria dal 1/7 al 31/8). Sulla pagina del locale si vedono con il nome; "aperto ora" li considera tutti. L'asporto segue Pranzo e Cena (e la Pizzeria, solo pizze). Turni e coperti delle prenotazioni non cambiano: sono in "Prenotazioni".</div>
    ${t.map((a,l)=>n`<div class="svc">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
        <select style="height:40px;border-radius:12px;border:1.5px solid #000;padding:0 10px;background:transparent;font-weight:700" @change=${i=>{a.kind=i.target.value,c()}}>${Object.entries(be).map(([i,o])=>n`<option value=${i} ?selected=${a.kind===i}>${o}</option>`)}</select>
        <label class="field" style="width:110px;margin:0"><span class="label">Dal (g/m)</span><input placeholder="sempre" .value=${Q(a.from)} @change=${i=>{a.from=W(i.target.value),a.from||delete a.from,c()}}></label>
        <label class="field" style="width:110px;margin:0"><span class="label">Al (g/m)</span><input placeholder="sempre" .value=${Q(a.to)} @change=${i=>{a.to=W(i.target.value),a.to||delete a.to,c()}}></label>
        <span style="flex:1"></span>
        <button type="button" class="iconbtn sm" title="Su" ?disabled=${!l} @click=${()=>{t.splice(l-1,0,t.splice(l,1)[0]),c()}}>${p("up",16)}</button>
        <button type="button" class="sbtn" @click=${()=>{t.splice(l,1),c()}}>${p("trash",14)} Togli</button></div>
      <div class="hoursgrid">${U.map((i,o)=>n`<label class="field"><span class="label">${i}</span><input .value=${ae(a.hours?.[String(o+1)])} @change=${d=>{a.hours={...a.hours||{},[String(o+1)]:te(d.target.value)},c()}}></label>`)}</div>
      <button type="button" class="sbtn" @click=${()=>{let i=a.hours?.["1"]||[];a.hours=Object.fromEntries([1,2,3,4,5,6,7].map(o=>[String(o),i])),c()}}>Copia il lunedì su tutti i giorni</button>
    </div>`)}
    <button type="button" class="sbtn" @click=${()=>{t.push({kind:"bar",hours:Object.fromEntries([1,2,3,4,5,6,7].map(a=>[String(a),[]]))}),c()}}>${p("plus",14)} Aggiungi un servizio</button>`}function he(e){let t=e.tables=e.tables||[];return n`<div class="label mt8">Tavoli per zona</div>
    <div class="small">Per l'assegnazione dei tavoli dal tablet. Numeri separati da virgola, intervalli col trattino: es. <b>1-12</b>, <b>1b-9b</b>, <b>22-47</b>.</div>
    ${t.map((a,l)=>n`<div class="two" style="align-items:end">
      <label class="field"><span class="label">Zona</span><input .value=${a.zone||""} @change=${i=>{a.zone=i.target.value.trim()}}></label>
      <div style="display:flex;gap:8px;align-items:end"><label class="field" style="flex:1"><span class="label">Tavoli (${(a.tables||[]).length})</span><input .value=${$e(a.tables)} @change=${i=>{a.tables=fe(i.target.value),c()}}></label>
        <button type="button" class="sbtn" style="margin-bottom:6px" @click=${()=>{t.splice(l,1),c()}}>${p("trash",14)}</button></div></div>`)}
    <button type="button" class="sbtn" @click=${()=>{t.push({zone:"",tables:[]}),c()}}>${p("plus",14)} Aggiungi una zona</button>`}function ie(){let e=s.edit?.t==="venue"?s.edit.row:null;if(!e)return s.edit={t:"venue",row:y(T(s.venue))},ie();let t=e.features=e.features||{};return n`<h1 class="ah">Locali</h1>
    <div class="chips" style="padding:0;margin:0 0 14px">${s.venues.map(a=>n`<button class="chip ${a.id===e.id?"on":""}" @click=${()=>{s.venue=a.id,s.edit={t:"venue",row:y(a)},c()}}><span class="dot" style="background:${a.color};margin-right:6px"></span>${a.name}</button>`)}</div>
    <form class="mform panel" @submit=${a=>{a.preventDefault(),x("venues",e,["tagline","description","short","hours_note","place_note"]).then(()=>{s.edit={t:"venue",row:y(T(e.id))},c()})}}>
      <div class="vprev" style="background:${e.color};color:${e.fg}"><img src=${R(e.id,e.fg)} alt=""></div>
      ${g(e,"tagline","Frase scritta a mano")}
      ${g(e,"short","Testo breve (riquadro in home)",{multiline:!0})}
      ${g(e,"description","Descrizione (pagina del locale)",{multiline:!0})}
      <div class="two"><label class="field"><span class="label">Apertura stagione</span><input type="date" .value=${e.season_from||""} @change=${a=>{e.season_from=a.target.value||null}}></label>
        <label class="field"><span class="label">Chiusura stagione</span><input type="date" .value=${e.season_to||""} @change=${a=>{e.season_to=a.target.value||null}}></label></div>
      ${e.services?.length?ge(e):n`<div class="label mt8">Orari della settimana <span class="small">(es. 12-14:30, 18:30-22:30 · vuoto = chiuso)</span></div>
      <div class="hoursgrid">${U.map((a,l)=>n`<label class="field"><span class="label">${a}</span><input .value=${ae(e.hours?.[String(l+1)])} @change=${i=>{e.hours={...e.hours||{},[String(l+1)]:te(i.target.value)},c()}}></label>`)}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="sbtn" @click=${()=>{let a=e.hours?.["1"]||[];e.hours=Object.fromEntries([1,2,3,4,5,6,7].map(l=>[String(l),a])),c()}}>Copia il lunedì su tutti i giorni</button>
        <button type="button" class="sbtn" @click=${()=>{e.services=[{kind:"bar",hours:y(e.hours||{})}],c()}}>Dividi gli orari per servizio (Bar, Colazioni, Pranzo…)</button></div>`}
      ${g(e,"hours_note","Nota sotto gli orari (facoltativa)")}
      ${e.features?.booking?he(e):m}
      ${g(e,"place_note","Dove si trova nel campeggio")}
      <label class="field" style="max-width:220px"><span class="label">Minuti a piedi dalla reception</span><input type="number" min="0" .value=${e.walk_minutes??""} @input=${a=>{e.walk_minutes=a.target.value?Number(a.target.value):null}}></label>
      <div class="label mt8">Foto</div>
      <div class="small">La prima foto della galleria è quella del riquadro in home. La foto grande è quella in alto nella pagina del locale.</div>
      <div class="photos"><div class="ph big" style="background-image:url(${e.hero_photo})"><span>grande</span></div>
        ${(e.photos||[]).map((a,l)=>n`<div class="ph" style="background-image:url(${a})"><button type="button" title="Togli" @click=${()=>{e.photos.splice(l,1),c()}}>${p("close",14)}</button>
          ${l?n`<button type="button" class="l" title="Prima" @click=${()=>{e.photos.unshift(e.photos.splice(l,1)[0]),c()}}>${p("up",14)}</button>`:m}</div>`)}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${C(a=>{e.hero_photo=a},e.id,"Cambia foto grande")}${C(a=>{e.photos=[...e.photos||[],a]},e.id,"Aggiungi alla galleria")}</div>
      <div class="label mt8">Cosa mostra la pagina</div>
      <div class="flagsform">${[["menu","Menu"],["wine","Carta dei vini"],["booking","Prenotazione tavoli"],["takeaway","Asporto"],["aisles","Corsie (Market)"]].map(([a,l])=>n`<label class="ck"><input type="checkbox" .checked=${!!t[a]} @change=${i=>{t[a]=i.target.checked}}>${l}</label>`)}</div>
      <div class="actions"><button class="btn btn-k" ?disabled=${s.busy}>${s.busy?"Salvo e traduco\u2026":"Salva il locale"}</button></div>
    </form>`}function ye(){let e=s.venues.filter(r=>r.features?.booking);e.find(r=>r.id===s.venue)||(s.venue=e[0]?.id);let t=s.edit?.t==="booking"&&s.edit.row.id===s.venue?s.edit.row:(s.edit={t:"booking",row:y(T(s.venue))}).row,a=t.booking=t.booking||{};a.services=a.services||[];let l=r=>u=>{a[r]=Number(u.target.value)},i=r=>{let u=[];return(r.slots||[]).forEach(v=>{let $=v.g||v.t,_=u.find(P=>P.k===$);_?_.t.push(v.t):u.push({k:$,t:[v.t],cap:v.cap})}),u.map(v=>`${v.t.join("+")}=${v.cap}`).join(", ")},o=r=>r.split(/[,;\n]/).map(u=>u.trim()).filter(Boolean).flatMap(u=>{let[v,$]=u.split(/\s*=\s*/),_=v.split(/\s*[+\/]\s*/).map(F).filter(Boolean);return _.map(P=>({t:P,g:_[0],cap:Number($)||0}))}),d=r=>{let u={};return(r.slots||[]).forEach(v=>{u[v.g||v.t]=v.cap}),Object.values(u).reduce((v,$)=>v+$,0)};return n`<h1 class="ah">Prenotazioni tavoli</h1>
    <div class="chips" style="padding:0;margin:0 0 14px">${e.map(r=>n`<button class="chip ${r.id===t.id?"on":""}" @click=${()=>{s.venue=r.id,s.edit=null,c()}}>${r.name}</button>`)}</div>
    <form class="mform panel" @submit=${r=>{r.preventDefault(),x("venues",t,[]).then(()=>{s.edit=null,c()})}}>
      <label class="ck big"><input type="checkbox" .checked=${!!a.enabled} @change=${r=>{a.enabled=r.target.checked,c()}}>Prenotazioni online attive</label>
      <div class="label mt8">Turni e coperti</div>
      <div class="small">Per ogni servizio scrivi i turni con i coperti. Gli orari d'arrivo dello stesso turno vanno uniti con +, es. <b>18:00+18:30=60, 19:30+20:00=60</b>: due turni da 60, l'ospite sceglie l'orario d'arrivo. Per fasce separate: <b>19:00=20, 19:30=20</b>.</div>
      ${a.services.map((r,u)=>n`<div class="svc">
        <div style="display:flex;align-items:center;gap:10px"><b>${r.id==="lunch"?"Pranzo":"Cena"}</b><span style="flex:1"></span><button type="button" class="sbtn" @click=${()=>{a.services.splice(u,1),c()}}>${p("trash",14)} Togli</button></div>
        <div class="daysck">${U.map((v,$)=>n`<label class="ck"><input type="checkbox" .checked=${(r.days||[]).includes($+1)} @change=${_=>{r.days=_.target.checked?[...r.days||[],$+1].sort():r.days.filter(P=>P!==$+1)}}>${v}</label>`)}</div>
        <label class="field"><span class="label">Turni = coperti</span><input .value=${i(r)} @change=${v=>{r.slots=o(v.target.value),c()}}></label>
        <div class="small">Totale: ${d(r)} coperti per servizio</div></div>`)}
      <div style="display:flex;gap:8px">${["lunch","dinner"].filter(r=>!a.services.find(u=>u.id===r)).map(r=>n`<button type="button" class="sbtn" @click=${()=>{a.services.push({id:r,days:[1,2,3,4,5,6,7],slots:r==="lunch"?[{t:"12:30",g:"12:30",cap:30}]:[{t:"19:00",g:"19:00",cap:50},{t:"21:00",g:"21:00",cap:50}]}),a.services.sort(u=>u.id==="lunch"?-1:1),c()}}>${p("plus",14)} ${r==="lunch"?"Pranzo":"Cena"}</button>`)}</div>
      <div class="label mt8">Conferma</div>
      <label class="field" style="max-width:420px"><span class="label">Conferma automatica fino a quante persone? (0 = le confermano sempre i camerieri)</span><input type="number" min="0" max="40" .value=${a.auto_confirm_max??0} @input=${l("auto_confirm_max")}></label>
      <div class="small">Oltre questo numero la richiesta arriva sul tablet "da confermare" e l'ospite vede "in attesa".</div>
      <div class="two"><label class="field"><span class="label">Massimo persone per prenotazione</span><input type="number" min="1" max="40" .value=${a.max_people??10} @input=${l("max_people")}></label>
        <label class="field"><span class="label">Prenotabile fino a quanti giorni prima</span><input type="number" min="1" max="120" .value=${a.days_ahead??30} @input=${l("days_ahead")}></label></div>
      <label class="field" style="max-width:420px"><span class="label">Preavviso minimo (minuti)</span><input type="number" min="0" .value=${a.min_notice_min??60} @input=${l("min_notice_min")}></label>
      <label class="field"><span class="label">Giorni chiusi (date separate da virgola, es. 2027-08-15)</span><input .value=${(a.closed_dates||[]).join(", ")} @change=${r=>{a.closed_dates=r.target.value.split(/[,\s]+/).filter(u=>/^\d{4}-\d{2}-\d{2}$/.test(u))}}></label>
      <div class="actions"><button class="btn btn-k" ?disabled=${s.busy}>Salva</button></div>
    </form>`}function ke(){let e=s.edit?.t==="settings"?s.edit.row:(s.edit={t:"settings",row:y(s.settings)}).row;e.privacy=e.privacy||{};let t=a=>l=>{e.privacy[a]=l.target.value};return n`<h1 class="ah">Asporto e impostazioni</h1>
    <form class="mform panel" @submit=${a=>{a.preventDefault(),x("settings",e,["takeaway_note"]).then(()=>{s.edit=null,c()})}}>
      <div class="label">Asporto</div>
      <label class="ck big"><input type="checkbox" .checked=${e.takeaway_open} @change=${a=>{e.takeaway_open=a.target.checked}}>Asporto attivo (si può mettere in pausa anche dal tablet)</label>
      <div class="two"><label class="field"><span class="label">Locale che riceve gli ordini</span><select @change=${a=>{e.takeaway_venue=a.target.value}}>${s.venues.map(a=>n`<option value=${a.id} ?selected=${a.id===e.takeaway_venue}>${a.name}</option>`)}</select></label>
</div>
      <div class="label mt16">Tempi di preparazione (contano i piatti di quell'ordine per cucina o pizzeria)</div>
      ${(()=>{let a=e.prep_bands||[[3,10],[8,15],[null,20]];e.prep_bands=a;let l=(i,o)=>d=>{a[i][o]=Number(d.target.value)};return n`<div class="bands">
          <div>Da 1 a <input type="number" min="1" max="30" .value=${a[0][0]} @input=${l(0,0)}> piatti: <input type="number" min="1" max="90" .value=${a[0][1]} @input=${l(0,1)}> min</div>
          <div>Fino a <input type="number" min="2" max="40" .value=${a[1][0]} @input=${l(1,0)}> piatti: <input type="number" min="1" max="90" .value=${a[1][1]} @input=${l(1,1)}> min</div>
          <div>Oltre: <input type="number" min="1" max="120" .value=${a[2][1]} @input=${l(2,1)}> min</div></div>`})()}
      <div class="two"><label class="field"><span class="label">Pizze nel forno in contemporanea</span><input type="number" min="1" max="60" .value=${e.pizza_capacity??10} @input=${a=>{e.pizza_capacity=Number(a.target.value)}}></label>
        <label class="field"><span class="label">Ordini che la cucina prepara insieme</span><input type="number" min="1" max="20" .value=${e.kitchen_parallel??1} @input=${a=>{e.kitchen_parallel=Number(a.target.value)}}></label></div>
      <div class="small">L'attesa per l'ospite si calcola da sola: gli ordini si preparano in ordine d'arrivo, ognuno col suo tempo secondo i piatti; la pizzeria ne cuoce più insieme finché ci stanno nel forno. Per un ordine misto vale la parte più lenta. Si aggiorna a ogni «Inizio» e «Pronto».</div>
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
      ${e.map_image?n`<img src=${e.map_image} style="max-width:320px;border-radius:14px" alt="">`:m}
      <div style="display:flex;gap:8px">${C(a=>{e.map_image=a},"map","Carica piantina")}${e.map_image?n`<button type="button" class="sbtn" @click=${()=>{e.map_image=null,c()}}>Usa il disegno</button>`:m}</div>
      <div class="actions"><button class="btn btn-k" ?disabled=${s.busy}>Salva</button></div>
    </form>
    <div class="panel mt16"><div class="label">Link utili</div>
      <div class="small mt8">Portale ospiti: <a href="./" target="_blank">${location.origin+location.pathname.replace("admin.html","")}</a><br>
      Tablet staff: <a href="staff.html" target="_blank">${location.origin+location.pathname.replace("admin.html","staff.html")}</a></div></div>`}async function L(e){s.busy=!0,c();let{data:t,error:a}=await b.functions.invoke("admin-users",{body:e});return s.busy=!1,a||t?.error?(h("Errore: "+(t?.error||a?.message)),c(),!1):(await X(),h("Fatto \u2713"),c(),!0)}function _e(){return s.profiles.length||X().then(c),n`<h1 class="ah">Utenti</h1>
    <div class="small">Admin: vede e modifica tutto. Staff: solo la schermata del tablet (asporto, prenotazioni, esauriti).</div>
    <div class="asec mt16">${s.profiles.map(e=>n`<div class="arow"><div class="tx"><b>${e.display_name}</b> <span class="tag ${e.role==="admin"?"arrived":"confirmed"}">${e.role}</span><div class="small">Accesso: ${B(e.email)}</div></div>
      <div class="ud" style="flex-direction:row;gap:6px">
        <button class="sbtn" @click=${async()=>{let t=prompt("Nuova password (almeno 8 caratteri) per "+e.display_name);t&&L({action:"password",user_id:e.user_id,password:t})}}>Password</button>
        ${e.user_id!==s.me.user_id?n`<button class="sbtn" @click=${()=>{confirm("Eliminare "+e.display_name+"?")&&L({action:"delete",user_id:e.user_id})}}>${p("trash",14)}</button>`:m}</div></div>`)}</div>
    <form class="mform panel mt16" @submit=${async e=>{e.preventDefault();let t=Object.fromEntries(new FormData(e.target));await L({action:"create",...t})&&e.target.reset()}}>
      <div class="label">Nuovo utente</div>
      <div class="two"><label class="field"><span class="label">Nome</span><input name="name" required placeholder="Cucina"></label>
        <label class="field"><span class="label">Accesso (parola semplice o email)</span><input name="login" required placeholder="cucina" autocapitalize="none"></label></div>
      <div class="two"><label class="field"><span class="label">Password (min. 8)</span><input name="password" required minlength="8"></label>
        <label class="field"><span class="label">Ruolo</span><select name="role"><option value="staff">Staff (tablet)</option><option value="admin">Admin</option></select></label></div>
      <div class="actions"><button class="btn btn-k" ?disabled=${s.busy}>Crea utente</button></div>
    </form>`}async function Z(){try{s.stats=await f(b.rpc("stats",{p_from:s.range.from,p_to:s.range.to}))}catch(e){h("Errore: "+e.message)}try{s.stats.times=await f(b.rpc("takeaway_times",{p_from:s.range.from,p_to:s.range.to}))}catch{}c()}function j(e,t={}){let a=Object.entries(e||{}).sort((i,o)=>o[1]-i[1]),l=Math.max(1,...a.map(i=>i[1]));return a.length?n`<div class="bars">${a.map(([i,o])=>n`<div class="b"><span>${t[i]||i}</span><i style="width:${o/l*100}%"></i><b>${o}</b></div>`)}</div>`:n`<div class="small">Nessun dato</div>`}function xe(){s.stats||Z();let e=s.stats||{},t=(o,d)=>{s.range={from:o,to:d},Z()},a=z().date,l={home:"Home",asporto:"Asporto",carrello:"Carrello",prenota:"Prenota",eventi:"Eventi",mappa:"Mappa",locali:"Locali",privacy:"Privacy"};s.venues.forEach(o=>{l["v_"+o.id]=o.name,l["v_"+o.id+"_menu"]=o.name+" \xB7 menu",l["v_"+o.id+"_vini"]=o.name+" \xB7 vini"});let i=Object.values(e.visits_by_lang||{}).reduce((o,d)=>o+d,0);return n`<h1 class="ah">Statistiche</h1>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <button class="sbtn" @click=${()=>t(a,a)}>Oggi</button><button class="sbtn" @click=${()=>t(E(a,-6),a)}>7 giorni</button>
      <button class="sbtn" @click=${()=>t(E(a,-29),a)}>30 giorni</button><button class="sbtn" @click=${()=>t(a.slice(0,4)+"-01-01",a)}>Stagione</button>
      <input type="date" .value=${s.range.from} @change=${o=>t(o.target.value,s.range.to)}> → <input type="date" .value=${s.range.to} @change=${o=>t(s.range.from,o.target.value)}></div>
    <div class="kpis mt16">
      <div><b>${i}</b><span>aperture del portale</span></div>
      <div><b>${e.orders?.count??"\u2013"}</b><span>ordini asporto</span></div>
      <div><b>${e.orders?O(e.orders.total):"\u2013"}</b><span>incasso asporto</span></div>
      <div><b>${Object.values(e.reservations||{}).reduce((o,d)=>o+d.people,0)}</b><span>coperti prenotati</span></div></div>
    <div class="grid2 mt16">
      <div class="panel"><div class="label">Lingue degli ospiti</div>${j(e.visits_by_lang,{de:"Tedesco",nl:"Olandese",en:"Inglese",it:"Italiano",fr:"Francese"})}</div>
      <div class="panel"><div class="label">Pagine più viste</div>${j(e.visits_by_page,l)}</div>
      <div class="panel"><div class="label">Piatti più ordinati</div>${j(Object.fromEntries((e.top_items||[]).map(o=>[o.name,o.qty])))}</div>
      <div class="panel"><div class="label">Prenotazioni per locale</div>${Object.entries(e.reservations||{}).map(([o,d])=>n`<div class="kv"><span>${T(o)?.name}</span><b>${d.count} tavoli · ${d.people} coperti · ${d.noshow} no-show</b></div>`)}
        ${e.orders?.rejected?n`<div class="kv"><span>Ordini rifiutati</span><b>${e.orders.rejected}</b></div>`:m}</div>
      ${e.times?n`<div class="panel"><div class="label">Tempi dell'asporto (minuti medi)</div>
        ${[["In attesa in cucina, prima di \xABInizio\xBB",e.times.queue_kitchen],["Preparazione in cucina",e.times.prep_kitchen],["In coda in pizzeria, prima di \xABInizio\xBB",e.times.queue_pizza],["Preparazione in pizzeria",e.times.prep_pizza],["Dall'ordine a tutto pronto",e.times.to_ready],["Dall'ordine alla consegna",e.times.to_delivered]].map(([o,d])=>n`<div class="kv"><span>${o}</span><b>${d??"\u2013"}</b></div>`)}
        <div class="kv"><span>Ordini dal portale / al banco</span><b>${e.times.portal} / ${e.times.bar}</b></div></div>`:m}
    </div>
    <div class="small mt16">Contiamo solo numeri anonimi: nessun dato personale. I nomi degli ospiti si cancellano ogni lunedì notte.</div>`}var ze=[["menu","Menu e vini","menu"],["specials","Specials","star"],["eventi","Eventi","cal"],["locali","Locali e orari","store"],["prenotazioni","Prenotazioni","clock"],["impostazioni","Asporto e privacy","gear"],["utenti","Utenti","user"],["statistiche","Statistiche","chart"]];function we(){let e=s.edit;if(!e||["venue","booking","settings"].includes(e.t))return m;let t=e.t==="item"?re(e.row):e.t==="section"?de(e.row):e.t==="special"?pe(e.row):e.t==="event"?ve(e.row):m;return n`<div class="modal top" @click=${a=>{a.target===a.currentTarget&&(s.edit=null,c())}}><div class="box wide aform">${t}</div></div>`}function c(){if(s.me===void 0){N(n`<div class="skeleton">Un attimo…</div>`,I);return}if(!s.me||s.me.role!=="admin"){N(n`${Y(s,c,se,"Pagina admin")}${s.me&&s.me.role!=="admin"?n`<div class="center small">Questo utente non è admin. <a href="staff.html">Vai al tablet</a> · <a href="#" @click=${D}>Esci</a></div>`:m}`,I);return}let e={menu:J,specials:ue,eventi:me,locali:ie,prenotazioni:ye,impostazioni:ke,utenti:_e,statistiche:xe}[s.tab]||J;N(n`<div class="adm">
    <aside><img src="img/logo_mamas_iv.png" alt="MAMA'S"><div class="label" style="color:var(--soft);margin:6px 0 18px">Admin</div>
      ${ze.map(([t,a,l])=>n`<a href="#${t}" class=${s.tab===t?"on":""}>${p(l,18)} ${a}</a>`)}
      <span style="flex:1"></span>
      <a href="staff.html">${p("bell",18)} Tablet staff</a><a href="./" target="_blank">${p("eye",18)} Vedi il portale</a>
      <a href="#" @click=${t=>{t.preventDefault(),D()}}>${p("logout",18)} Esci (${s.me.display_name})</a></aside>
    <main>${s.venues.length?e():n`<div class="skeleton">Carico…</div>`}</main></div>
    ${we()}${s.toast?n`<div class="toast">${s.toast}</div>`:m}`,I)}window.addEventListener("hashchange",()=>{s.tab=location.hash.replace("#","")||"menu",s.edit=null,s.tab==="statistiche"&&(s.stats=null),c(),window.scrollTo(0,0)});async function se(){s.me=await H(),s.me?.role==="admin"&&await A(),c()}c();se().catch(e=>{console.error(e),s.me=null,c()});export{K as autoTranslate};
