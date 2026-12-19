import{a as G,b as B,c as H,d as D}from"./chunks/chunk-WBYQH5YU.js";import{A as M,C as V,F as b,a as n,b as v,c as P,g as U,h as R,p as m,q as x,r as N,t as S}from"./chunks/chunk-KF5STQR7.js";R("it");var I=document.getElementById("app"),k=["de","nl","en","fr"],ae={it:"Italiano",de:"Tedesco",nl:"Olandese",en:"Inglese",fr:"Francese"},Q=["Lun","Mar","Mer","Gio","Ven","Sab","Dom"],s={me:void 0,tab:location.hash.replace("#","")||"menu",venues:[],sections:[],items:[],specials:[],events:[],settings:null,profiles:[],venue:"rest",kind:"menu",edit:null,toast:"",loginErr:"",busy:!1,stats:null,range:{from:N(x().date,-6),to:x().date}};async function f(e){let{data:t,error:a}=await e;if(a)throw a;return t}function h(e){s.toast=e,r(),clearTimeout(h.h),h.h=setTimeout(()=>{s.toast="",r()},3500)}var T=e=>s.venues.find(t=>t.id===e);async function te(e,t){try{let{data:o,error:d}=await b.functions.invoke("translate",{body:{texts:[e],target:t}});if(!d&&o?.texts?.[0])return o.texts[0]}catch{}let i=(await(await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(e)}&langpair=it|${t}&de=${encodeURIComponent(s.settings?.privacy?.email||"")}`)).json())?.responseData?.translatedText;if(!i||/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(i))throw new Error("traduzione non disponibile");return i}async function W(e,t={}){let a=(e.it||"").trim();return a?(await Promise.all(k.map(async l=>{if(!(t.onlyEmpty&&e[l]))try{e[l]=await te(a,l)}catch{e[l]=e[l]||a}})),e):(k.forEach(l=>{e[l]=""}),e)}function g(e,t,a,l={}){let i=e[t]=e[t]||{},o=c=>{i.it=c.target.value,i._dirty=!0},d=l.multiline?"textarea":"input";return n`<div class="i18n">
    <label class="field"><span class="label">${a} (IT)</span>
      ${d==="textarea"?n`<textarea rows="2" .value=${i.it||""} @input=${o}></textarea>`:n`<input .value=${i.it||""} @input=${o}>`}</label>
    <details class="tr"><summary>Traduzioni ${k.every(c=>i[c])?"\u2713":"(da fare)"}</summary>
      ${k.map(c=>n`<label class="field"><span class="label">${ae[c]}</span><input .value=${i[c]||""} @input=${u=>{i[c]=u.target.value,i["_m_"+c]=!0}}></label>`)}
      <button type="button" class="sbtn mt8" @click=${async()=>{s.busy=!0,r(),await W(i),k.forEach(c=>delete i["_m_"+c]),s.busy=!1,r()}}>${m("refresh",16)} Traduci di nuovo dall'italiano</button>
    </details></div>`}async function se(e,t){for(let a of t){let l=e[a];if(l){if(l._dirty||k.some(i=>!l[i])){let i=k.filter(d=>l["_m_"+d]),o=Object.fromEntries(i.map(d=>[d,l[d]]));await W(l,{onlyEmpty:!l._dirty}),Object.assign(l,o)}for(let i of Object.keys(l))i.startsWith("_")&&delete l[i]}}}async function O(){let[e,t,a,l,i,o]=await Promise.all([f(b.from("venues").select("*").order("sort")),f(b.from("menu_sections").select("*").order("sort")),f(b.from("menu_items").select("*").order("sort")),f(b.from("specials").select("*").order("sort")),f(b.from("events").select("*").order("day",{ascending:!1})),f(b.from("settings").select("*").eq("id",1).single())]);Object.assign(s,{venues:e,sections:t,items:a,specials:l,events:i,settings:o})}async function Z(){s.profiles=await f(b.from("profiles").select("*").order("created_at"))}var y=e=>JSON.parse(JSON.stringify(e));async function w(e,t,a=[],l=[]){s.busy=!0,r();try{await se(t,a);let i={...t};["id","updated_at","created_at",...l].forEach(o=>delete i[o]),t.id?await f(b.from(e).update(i).eq("id",t.id)):await f(b.from(e).insert(i)),await O(),s.edit=null,h("Salvato \u2713")}catch(i){h("Errore: "+(i.message||i))}s.busy=!1,r()}async function C(e,t,a){if(confirm(`Eliminare ${a}?`)){try{await f(b.from(e).delete().eq("id",t)),await O(),s.edit=null,h("Eliminato")}catch(l){h("Errore: "+l.message)}r()}}async function z(e,t,a,l){let i=a+l;if(i<0||i>=t.length)return;let o=t[a],d=t[i],c=o.sort,u=d.sort===o.sort?o.sort+l:d.sort;try{await f(b.from(e).update({sort:u}).eq("id",o.id)),await f(b.from(e).update({sort:c}).eq("id",d.id)),await O()}catch(p){h("Errore: "+p.message)}r()}async function ie(e,t){let a=await new Promise((u,p)=>{let $=new Image;$.onload=()=>u($),$.onerror=p,$.src=URL.createObjectURL(e)}),l=Math.min(1,1600/Math.max(a.width,a.height)),i=document.createElement("canvas");i.width=Math.round(a.width*l),i.height=Math.round(a.height*l),i.getContext("2d").drawImage(a,0,0,i.width,i.height);let o=await new Promise(u=>i.toBlob(u,"image/jpeg",.82)),d=`${t}/${Date.now()}-${Math.random().toString(36).slice(2,7)}.jpg`,{error:c}=await b.storage.from("media").upload(d,o,{contentType:"image/jpeg",cacheControl:"31536000"});if(c)throw c;return b.storage.from("media").getPublicUrl(d).data.publicUrl}function A(e,t,a="Carica foto"){return n`<label class="sbtn" style="cursor:pointer">${m("image",16)} ${a}<input type="file" accept="image/*" hidden @change=${async l=>{let i=l.target.files[0];if(i){s.busy=!0,r();try{e(await ie(i,t)),h("Foto caricata: ricordati di salvare")}catch(o){h("Errore foto: "+o.message)}s.busy=!1,r()}}}></label>`}function K(e=()=>!0){return n`<div class="chips" style="padding:0;margin:0 0 14px">${s.venues.filter(e).map(t=>n`<button class="chip ${s.venue===t.id?"on":""}" @click=${()=>{s.venue=t.id,s.edit=null,r()}}><span class="dot" style="background:${t.color};margin-right:6px"></span>${t.name}</button>`)}</div>`}function Y(){let e=[["menu","Menu"],["wine","Carta dei vini"],["aisle","Corsie Market"]],t=s.sections.filter(a=>a.venue===s.venue&&a.kind===s.kind);return n`<h1 class="ah">Menu e carte</h1>
    ${K()}
    <div class="seg" style="max-width:520px">${e.map(([a,l])=>n`<button class=${s.kind===a?"on":""} @click=${()=>{s.kind=a,s.edit=null,r()}}>${l}</button>`)}</div>
    <div class="small mt8">Scrivi in italiano: le traduzioni si fanno da sole quando salvi. Puoi correggerle in "Traduzioni". Il numero tra parentesi sono gli allergeni.</div>
    ${t.map((a,l)=>n`<div class="asec">
      <div class="asec-h"><b>${a.name.it}</b>${a.visible?v:n`<span class="tag noshow">nascosta</span>`}
        <span style="flex:1"></span>
        <button class="iconbtn sm" title="Su" @click=${()=>z("menu_sections",t,l,-1)}>${m("up",16)}</button>
        <button class="iconbtn sm" title="Giù" @click=${()=>z("menu_sections",t,l,1)}>${m("down",16)}</button>
        <button class="sbtn" @click=${()=>{s.edit={t:"section",row:y(a)},r()}}>${m("edit",16)} Sezione</button></div>
      ${s.items.filter(i=>i.section_id===a.id).map((i,o,d)=>n`<div class="arow ${i.visible?"":"hid"}">
        <div class="tx" @click=${()=>{s.edit={t:"item",row:y(i)},r()}}><b>${i.name.it}${i.frozen?"*":""}</b>
          ${i.allergens?.length?n`<span class="small"> (${i.allergens.join(", ")})</span>`:v}
          <div class="small">${i.description?.it||""}</div>
          <div class="flags">${i.takeaway?n`<span class="tag confirmed">asporto</span>`:v}${i.available?v:n`<span class="tag pending">esaurito</span>`}${i.visible?v:n`<span class="tag noshow">nascosto</span>`}${k.every(c=>i.name[c])?v:n`<span class="tag noshow">da tradurre</span>`}</div></div>
        <div class="pr">${i.price!=null?M(i.price):""}${i.price_glass?n`<div class="small">calice ${M(i.price_glass)}</div>`:v}</div>
        <div class="ud"><button class="iconbtn sm" @click=${()=>z("menu_items",d,o,-1)}>${m("up",14)}</button><button class="iconbtn sm" @click=${()=>z("menu_items",d,o,1)}>${m("down",14)}</button></div>
      </div>`)}
      <button class="sbtn mt8" @click=${()=>{s.edit={t:"item",row:{section_id:a.id,name:{},description:{},price:null,price_glass:null,allergens:[],frozen:!1,vegetarian:!1,takeaway:s.venue===s.settings?.takeaway_venue&&s.kind==="menu",available:!0,visible:!0,sort:(s.items.filter(i=>i.section_id===a.id).pop()?.sort??-1)+1}},r()}}>${m("plus",16)} Aggiungi ${s.kind==="wine"?"vino":s.kind==="aisle"?"corsia":"piatto"}</button>
    </div>`)}
    <button class="btn btn-line mt16" style="max-width:320px" @click=${()=>{s.edit={t:"section",row:{venue:s.venue,kind:s.kind,name:{},note:{},visible:!0,sort:(t.pop()?.sort??0)+1}},r()}}>${m("plus")} Nuova sezione</button>`}function le(e){let t=s.sections.find(i=>i.id===e.section_id)?.kind,a=i=>o=>{e[i]=o.target.value===""?null:Number(String(o.target.value).replace(",","."))},l=i=>o=>{e[i]=o.target.checked};return n`<h2>${e.id?"Modifica":"Nuovo"} ${t==="wine"?"vino":t==="aisle"?"corsia":"piatto"}</h2>
    <form class="mform" @submit=${i=>{i.preventDefault(),w("menu_items",e,["name","description"])}}>
      ${g(e,"name",t==="wine"?"Nome del vino":"Nome")}
      ${g(e,"description",t==="wine"?"Zona \xB7 vitigno":"Descrizione",{multiline:t!=="wine"})}
      <label class="field"><span class="label">Sezione</span><select @change=${i=>{e.section_id=Number(i.target.value)}}>
        ${s.sections.filter(i=>i.venue===s.sections.find(o=>o.id===e.section_id)?.venue&&i.kind===t).map(i=>n`<option value=${i.id} ?selected=${i.id===e.section_id}>${i.name.it}</option>`)}</select></label>
      ${t!=="aisle"?n`<div class="two"><label class="field"><span class="label">${t==="wine"?"Prezzo bottiglia \u20AC":"Prezzo \u20AC"}</span><input inputmode="decimal" .value=${e.price??""} @input=${a("price")}></label>
        ${t==="wine"?n`<label class="field"><span class="label">Calice € (vuoto se non al calice)</span><input inputmode="decimal" .value=${e.price_glass??""} @input=${a("price_glass")}></label>`:n`<span></span>`}</div>
      <div class="label mt8">Allergeni</div>
      <div class="allgrid">${U.slice(1).map((i,o)=>n`<label class="ck"><input type="checkbox" .checked=${e.allergens.includes(o+1)} @change=${d=>{e.allergens=d.target.checked?[...e.allergens,o+1].sort((c,u)=>c-u):e.allergens.filter(c=>c!==o+1)}}><span class="al">${o+1}</span>${i[0]}</label>`)}</div>
      <div class="flagsform">
        ${t==="menu"?n`<label class="ck"><input type="checkbox" .checked=${e.frozen} @change=${l("frozen")}>Surgelato / abbattuto (*)</label>
        <label class="ck"><input type="checkbox" .checked=${e.takeaway} @change=${l("takeaway")}>Ordinabile da asporto</label>`:v}
        <label class="ck"><input type="checkbox" .checked=${e.available} @change=${l("available")}>Disponibile (togli = esaurito)</label>
        <label class="ck"><input type="checkbox" .checked=${e.visible} @change=${l("visible")}>Visibile nel portale</label></div>`:n`
      <div class="photo" style=${e.photo?`background-image:url(${e.photo})`:""}></div>
      <div>${A(i=>{e.photo=i},"aisles")} ${e.photo?n`<button type="button" class="sbtn" @click=${()=>{e.photo=null,r()}}>Togli foto</button>`:v}</div>
      <label class="ck"><input type="checkbox" .checked=${e.visible} @change=${l("visible")}>Visibile nel portale</label>`}
      ${q(e,()=>C("menu_items",e.id,"questa voce"))}
    </form>`}function ne(e){return n`<h2>${e.id?"Modifica sezione":"Nuova sezione"}</h2>
    <form class="mform" @submit=${t=>{t.preventDefault(),w("menu_sections",e,["name","note"])}}>
      ${g(e,"name","Nome sezione")}
      ${g(e,"note","Nota sotto la sezione (facoltativa)")}
      <label class="ck"><input type="checkbox" .checked=${e.visible} @change=${t=>{e.visible=t.target.checked}}>Visibile</label>
      ${q(e,()=>C("menu_sections",e.id,"la sezione e tutte le sue voci"))}
    </form>`}function q(e,t){return n`<div class="actions"><button type="button" class="btn btn-line" @click=${()=>{s.edit=null,r()}}>Annulla</button>
    ${e.id&&t?n`<button type="button" class="btn btn-line" style="max-width:120px" @click=${t}>${m("trash")}</button>`:v}
    <button class="btn btn-k" ?disabled=${s.busy}>${s.busy?"Salvo e traduco\u2026":"Salva"}</button></div>`}function oe(){let e=s.specials.filter(a=>a.venue===s.venue),t=x().date;return n`<h1 class="ah">Specials della lavagna</h1>${K(a=>a.features?.menu)}
    <div class="small">Le date sono facoltative: se le metti, lo special compare solo in quei giorni (per esempio il weekend).</div>
    <div class="asec">${e.map((a,l)=>n`<div class="arow ${a.visible?"":"hid"}"><div class="tx" @click=${()=>{s.edit={t:"special",row:y(a)},r()}}>
      <b>${a.name.it}</b><div class="small">${a.valid_from||a.valid_to?`${a.valid_from?S(a.valid_from,{day:"numeric",month:"short"}):"\u2026"} \u2013 ${a.valid_to?S(a.valid_to,{day:"numeric",month:"short"}):"\u2026"}`:"sempre"}${a.valid_to&&a.valid_to<t?" \xB7 scaduto":""}</div></div>
      <div class="pr">${a.price_text?/^\d/.test(a.price_text)?"\u20AC "+a.price_text:a.price_text:""}</div>
      <div class="ud"><button class="iconbtn sm" @click=${()=>z("specials",e,l,-1)}>${m("up",14)}</button><button class="iconbtn sm" @click=${()=>z("specials",e,l,1)}>${m("down",14)}</button></div></div>`)}
      <button class="sbtn mt8" @click=${()=>{s.edit={t:"special",row:{venue:s.venue,name:{},price_text:"",valid_from:null,valid_to:null,visible:!0,sort:(e.at(-1)?.sort??-1)+1}},r()}}>${m("plus",16)} Aggiungi special</button></div>`}function ce(e){let t=a=>l=>{e[a]=l.target.value||null};return n`<h2>Special</h2><form class="mform" @submit=${a=>{a.preventDefault(),w("specials",e,["name"])}}>
    ${g(e,"name","Piatto")}
    <label class="field"><span class="label">Prezzo (es. 16 oppure "7 al calice")</span><input .value=${e.price_text||""} @input=${a=>{e.price_text=a.target.value}}></label>
    <div class="two"><label class="field"><span class="label">Dal (facoltativo)</span><input type="date" .value=${e.valid_from||""} @change=${t("valid_from")}></label>
      <label class="field"><span class="label">Al (facoltativo)</span><input type="date" .value=${e.valid_to||""} @change=${t("valid_to")}></label></div>
    <label class="ck"><input type="checkbox" .checked=${e.visible} @change=${a=>{e.visible=a.target.checked}}>Visibile</label>
    ${q(e,()=>C("specials",e.id,"lo special"))}</form>`}function re(){let e=x().date,t=s.events.filter(i=>i.day>=e).sort((i,o)=>i.day.localeCompare(o.day)),a=s.events.filter(i=>i.day<e),l=i=>n`<div class="arow ${i.visible?"":"hid"}" @click=${()=>{s.edit={t:"event",row:y(i)},r()}}>
    <div class="dt"><b>${Number(i.day.slice(8))}</b><span>${S(i.day,{month:"short"})}</span></div>
    <div class="tx"><b>${i.title.it}</b><div class="small"><span class="dot" style="background:${T(i.venue)?.color}"></span> ${T(i.venue)?.name} · ${S(i.day,{weekday:"long"})}${i.time?" \xB7 "+i.time:""}</div><div class="small">${i.note?.it||""}</div></div></div>`;return n`<h1 class="ah">Eventi</h1>
    <button class="btn btn-k" style="max-width:280px" @click=${()=>{s.edit={t:"event",row:{venue:"rest",day:e,time:"19:00",title:{},note:{},bookable:!1,visible:!0}},r()}}>${m("plus")} Nuovo evento</button>
    <div class="asec mt16"><div class="label">In programma</div>${t.length?t.map(l):n`<div class="small">Nessun evento futuro</div>`}</div>
    ${a.length?n`<details class="asec"><summary class="label">Passati (${a.length})</summary>${a.map(l)}</details>`:v}`}function de(e){return n`<h2>Evento</h2><form class="mform" @submit=${t=>{t.preventDefault(),w("events",e,["title","note"])}}>
    <label class="field"><span class="label">Locale</span><select @change=${t=>{e.venue=t.target.value}}>${s.venues.map(t=>n`<option value=${t.id} ?selected=${t.id===e.venue}>${t.name}</option>`)}</select></label>
    <div class="two"><label class="field"><span class="label">Giorno</span><input type="date" required .value=${e.day} @change=${t=>{e.day=t.target.value}}></label>
      <label class="field"><span class="label">Ora</span><input type="time" .value=${e.time||""} @change=${t=>{e.time=t.target.value||null}}></label></div>
    ${g(e,"title","Titolo")}
    ${g(e,"note","Dettagli (prezzo, su prenotazione\u2026)")}
    <label class="ck"><input type="checkbox" .checked=${e.visible} @change=${t=>{e.visible=t.target.checked}}>Visibile</label>
    ${q(e,()=>C("events",e.id,"l'evento"))}</form>`}function ue(e){return(e||[]).map(([t,a])=>`${t}-${a}`).join(", ")}function pe(e){return e=(e||"").trim(),!e||/chius/i.test(e)?[]:e.split(/[,;]/).map(t=>t.trim().replace(/\./g,":").split(/\s*[-–]\s*/)).map(([t,a])=>[F(t),F(a)]).filter(([t,a])=>t&&a)}function F(e){let t=/^(\d{1,2})(?::(\d{2}))?$/.exec((e||"").trim());return t?`${t[1].padStart(2,"0")}:${t[2]||"00"}`:null}function X(){let e=s.edit?.t==="venue"?s.edit.row:null;if(!e)return s.edit={t:"venue",row:y(T(s.venue))},X();let t=e.features=e.features||{};return n`<h1 class="ah">Locali</h1>
    <div class="chips" style="padding:0;margin:0 0 14px">${s.venues.map(a=>n`<button class="chip ${a.id===e.id?"on":""}" @click=${()=>{s.venue=a.id,s.edit={t:"venue",row:y(a)},r()}}><span class="dot" style="background:${a.color};margin-right:6px"></span>${a.name}</button>`)}</div>
    <form class="mform panel" @submit=${a=>{a.preventDefault(),w("venues",e,["tagline","description","short","hours_note","place_note"]).then(()=>{s.edit={t:"venue",row:y(T(e.id))},r()})}}>
      <div class="vprev" style="background:${e.color};color:${e.fg}"><img src=${V(e.id,e.fg)} alt=""></div>
      ${g(e,"tagline","Frase scritta a mano")}
      ${g(e,"short","Testo breve (riquadro in home)",{multiline:!0})}
      ${g(e,"description","Descrizione (pagina del locale)",{multiline:!0})}
      <div class="two"><label class="field"><span class="label">Apertura stagione</span><input type="date" .value=${e.season_from||""} @change=${a=>{e.season_from=a.target.value||null}}></label>
        <label class="field"><span class="label">Chiusura stagione</span><input type="date" .value=${e.season_to||""} @change=${a=>{e.season_to=a.target.value||null}}></label></div>
      <div class="label mt8">Orari della settimana <span class="small">(es. 12-14:30, 18:30-22:30 · vuoto = chiuso)</span></div>
      <div class="hoursgrid">${Q.map((a,l)=>n`<label class="field"><span class="label">${a}</span><input .value=${ue(e.hours?.[String(l+1)])} @change=${i=>{e.hours={...e.hours||{},[String(l+1)]:pe(i.target.value)},r()}}></label>`)}</div>
      <button type="button" class="sbtn" @click=${()=>{let a=e.hours?.["1"]||[];e.hours=Object.fromEntries([1,2,3,4,5,6,7].map(l=>[String(l),a])),r()}}>Copia il lunedì su tutti i giorni</button>
      ${g(e,"hours_note","Nota sotto gli orari (facoltativa)")}
      ${g(e,"place_note","Dove si trova nel campeggio")}
      <label class="field" style="max-width:220px"><span class="label">Minuti a piedi dalla reception</span><input type="number" min="0" .value=${e.walk_minutes??""} @input=${a=>{e.walk_minutes=a.target.value?Number(a.target.value):null}}></label>
      <div class="label mt8">Foto</div>
      <div class="small">La prima foto della galleria è quella del riquadro in home. La foto grande è quella in alto nella pagina del locale.</div>
      <div class="photos"><div class="ph big" style="background-image:url(${e.hero_photo})"><span>grande</span></div>
        ${(e.photos||[]).map((a,l)=>n`<div class="ph" style="background-image:url(${a})"><button type="button" title="Togli" @click=${()=>{e.photos.splice(l,1),r()}}>${m("close",14)}</button>
          ${l?n`<button type="button" class="l" title="Prima" @click=${()=>{e.photos.unshift(e.photos.splice(l,1)[0]),r()}}>${m("up",14)}</button>`:v}</div>`)}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${A(a=>{e.hero_photo=a},e.id,"Cambia foto grande")}${A(a=>{e.photos=[...e.photos||[],a]},e.id,"Aggiungi alla galleria")}</div>
      <div class="label mt8">Cosa mostra la pagina</div>
      <div class="flagsform">${[["menu","Menu"],["wine","Carta dei vini"],["booking","Prenotazione tavoli"],["takeaway","Asporto"],["aisles","Corsie (Market)"]].map(([a,l])=>n`<label class="ck"><input type="checkbox" .checked=${!!t[a]} @change=${i=>{t[a]=i.target.checked}}>${l}</label>`)}</div>
      <div class="actions"><button class="btn btn-k" ?disabled=${s.busy}>${s.busy?"Salvo e traduco\u2026":"Salva il locale"}</button></div>
    </form>`}function me(){let e=s.venues.filter(c=>c.features?.booking);e.find(c=>c.id===s.venue)||(s.venue=e[0]?.id);let t=s.edit?.t==="booking"&&s.edit.row.id===s.venue?s.edit.row:(s.edit={t:"booking",row:y(T(s.venue))}).row,a=t.booking=t.booking||{};a.services=a.services||[];let l=c=>u=>{a[c]=Number(u.target.value)},i=c=>{let u=[];return(c.slots||[]).forEach(p=>{let $=p.g||p.t,_=u.find(E=>E.k===$);_?_.t.push(p.t):u.push({k:$,t:[p.t],cap:p.cap})}),u.map(p=>`${p.t.join("+")}=${p.cap}`).join(", ")},o=c=>c.split(/[,;\n]/).map(u=>u.trim()).filter(Boolean).flatMap(u=>{let[p,$]=u.split(/\s*=\s*/),_=p.split(/\s*[+\/]\s*/).map(F).filter(Boolean);return _.map(E=>({t:E,g:_[0],cap:Number($)||0}))}),d=c=>{let u={};return(c.slots||[]).forEach(p=>{u[p.g||p.t]=p.cap}),Object.values(u).reduce((p,$)=>p+$,0)};return n`<h1 class="ah">Prenotazioni tavoli</h1>
    <div class="chips" style="padding:0;margin:0 0 14px">${e.map(c=>n`<button class="chip ${c.id===t.id?"on":""}" @click=${()=>{s.venue=c.id,s.edit=null,r()}}>${c.name}</button>`)}</div>
    <form class="mform panel" @submit=${c=>{c.preventDefault(),w("venues",t,[]).then(()=>{s.edit=null,r()})}}>
      <label class="ck big"><input type="checkbox" .checked=${!!a.enabled} @change=${c=>{a.enabled=c.target.checked,r()}}>Prenotazioni online attive</label>
      <div class="label mt8">Turni e coperti</div>
      <div class="small">Per ogni servizio scrivi i turni con i coperti. Gli orari d'arrivo dello stesso turno vanno uniti con +, es. <b>18:00+18:30=60, 19:30+20:00=60</b>: due turni da 60, l'ospite sceglie l'orario d'arrivo. Per fasce separate: <b>19:00=20, 19:30=20</b>.</div>
      ${a.services.map((c,u)=>n`<div class="svc">
        <div style="display:flex;align-items:center;gap:10px"><b>${c.id==="lunch"?"Pranzo":"Cena"}</b><span style="flex:1"></span><button type="button" class="sbtn" @click=${()=>{a.services.splice(u,1),r()}}>${m("trash",14)} Togli</button></div>
        <div class="daysck">${Q.map((p,$)=>n`<label class="ck"><input type="checkbox" .checked=${(c.days||[]).includes($+1)} @change=${_=>{c.days=_.target.checked?[...c.days||[],$+1].sort():c.days.filter(E=>E!==$+1)}}>${p}</label>`)}</div>
        <label class="field"><span class="label">Turni = coperti</span><input .value=${i(c)} @change=${p=>{c.slots=o(p.target.value),r()}}></label>
        <div class="small">Totale: ${d(c)} coperti per servizio</div></div>`)}
      <div style="display:flex;gap:8px">${["lunch","dinner"].filter(c=>!a.services.find(u=>u.id===c)).map(c=>n`<button type="button" class="sbtn" @click=${()=>{a.services.push({id:c,days:[1,2,3,4,5,6,7],slots:c==="lunch"?[{t:"12:30",g:"12:30",cap:30}]:[{t:"19:00",g:"19:00",cap:50},{t:"21:00",g:"21:00",cap:50}]}),a.services.sort(u=>u.id==="lunch"?-1:1),r()}}>${m("plus",14)} ${c==="lunch"?"Pranzo":"Cena"}</button>`)}</div>
      <div class="label mt8">Conferma</div>
      <label class="field" style="max-width:420px"><span class="label">Conferma automatica fino a quante persone? (0 = le confermano sempre i camerieri)</span><input type="number" min="0" max="40" .value=${a.auto_confirm_max??0} @input=${l("auto_confirm_max")}></label>
      <div class="small">Oltre questo numero la richiesta arriva sul tablet "da confermare" e l'ospite vede "in attesa".</div>
      <div class="two"><label class="field"><span class="label">Massimo persone per prenotazione</span><input type="number" min="1" max="40" .value=${a.max_people??10} @input=${l("max_people")}></label>
        <label class="field"><span class="label">Prenotabile fino a quanti giorni prima</span><input type="number" min="1" max="120" .value=${a.days_ahead??30} @input=${l("days_ahead")}></label></div>
      <label class="field" style="max-width:420px"><span class="label">Preavviso minimo (minuti)</span><input type="number" min="0" .value=${a.min_notice_min??60} @input=${l("min_notice_min")}></label>
      <label class="field"><span class="label">Giorni chiusi (date separate da virgola, es. 2027-08-15)</span><input .value=${(a.closed_dates||[]).join(", ")} @change=${c=>{a.closed_dates=c.target.value.split(/[,\s]+/).filter(u=>/^\d{4}-\d{2}-\d{2}$/.test(u))}}></label>
      <div class="actions"><button class="btn btn-k" ?disabled=${s.busy}>Salva</button></div>
    </form>`}function ve(){let e=s.edit?.t==="settings"?s.edit.row:(s.edit={t:"settings",row:y(s.settings)}).row;e.privacy=e.privacy||{};let t=a=>l=>{e.privacy[a]=l.target.value};return n`<h1 class="ah">Asporto e impostazioni</h1>
    <form class="mform panel" @submit=${a=>{a.preventDefault(),w("settings",e,["takeaway_note"]).then(()=>{s.edit=null,r()})}}>
      <div class="label">Asporto</div>
      <label class="ck big"><input type="checkbox" .checked=${e.takeaway_open} @change=${a=>{e.takeaway_open=a.target.checked}}>Asporto attivo (si può mettere in pausa anche dal tablet)</label>
      <div class="two"><label class="field"><span class="label">Locale che riceve gli ordini</span><select @change=${a=>{e.takeaway_venue=a.target.value}}>${s.venues.map(a=>n`<option value=${a.id} ?selected=${a.id===e.takeaway_venue}>${a.name}</option>`)}</select></label>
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
      ${e.map_image?n`<img src=${e.map_image} style="max-width:320px;border-radius:14px" alt="">`:v}
      <div style="display:flex;gap:8px">${A(a=>{e.map_image=a},"map","Carica piantina")}${e.map_image?n`<button type="button" class="sbtn" @click=${()=>{e.map_image=null,r()}}>Usa il disegno</button>`:v}</div>
      <div class="actions"><button class="btn btn-k" ?disabled=${s.busy}>Salva</button></div>
    </form>
    <div class="panel mt16"><div class="label">Link utili</div>
      <div class="small mt8">Portale ospiti: <a href="./" target="_blank">${location.origin+location.pathname.replace("admin.html","")}</a><br>
      Tablet staff: <a href="staff.html" target="_blank">${location.origin+location.pathname.replace("admin.html","staff.html")}</a></div></div>`}async function L(e){s.busy=!0,r();let{data:t,error:a}=await b.functions.invoke("admin-users",{body:e});return s.busy=!1,a||t?.error?(h("Errore: "+(t?.error||a?.message)),r(),!1):(await Z(),h("Fatto \u2713"),r(),!0)}function be(){return s.profiles.length||Z().then(r),n`<h1 class="ah">Utenti</h1>
    <div class="small">Admin: vede e modifica tutto. Staff: solo la schermata del tablet (asporto, prenotazioni, esauriti).</div>
    <div class="asec mt16">${s.profiles.map(e=>n`<div class="arow"><div class="tx"><b>${e.display_name}</b> <span class="tag ${e.role==="admin"?"arrived":"confirmed"}">${e.role}</span><div class="small">Accesso: ${G(e.email)}</div></div>
      <div class="ud" style="flex-direction:row;gap:6px">
        <button class="sbtn" @click=${async()=>{let t=prompt("Nuova password (almeno 8 caratteri) per "+e.display_name);t&&L({action:"password",user_id:e.user_id,password:t})}}>Password</button>
        ${e.user_id!==s.me.user_id?n`<button class="sbtn" @click=${()=>{confirm("Eliminare "+e.display_name+"?")&&L({action:"delete",user_id:e.user_id})}}>${m("trash",14)}</button>`:v}</div></div>`)}</div>
    <form class="mform panel mt16" @submit=${async e=>{e.preventDefault();let t=Object.fromEntries(new FormData(e.target));await L({action:"create",...t})&&e.target.reset()}}>
      <div class="label">Nuovo utente</div>
      <div class="two"><label class="field"><span class="label">Nome</span><input name="name" required placeholder="Cucina"></label>
        <label class="field"><span class="label">Accesso (parola semplice o email)</span><input name="login" required placeholder="cucina" autocapitalize="none"></label></div>
      <div class="two"><label class="field"><span class="label">Password (min. 8)</span><input name="password" required minlength="8"></label>
        <label class="field"><span class="label">Ruolo</span><select name="role"><option value="staff">Staff (tablet)</option><option value="admin">Admin</option></select></label></div>
      <div class="actions"><button class="btn btn-k" ?disabled=${s.busy}>Crea utente</button></div>
    </form>`}async function J(){try{s.stats=await f(b.rpc("stats",{p_from:s.range.from,p_to:s.range.to}))}catch(e){h("Errore: "+e.message)}r()}function j(e,t={}){let a=Object.entries(e||{}).sort((i,o)=>o[1]-i[1]),l=Math.max(1,...a.map(i=>i[1]));return a.length?n`<div class="bars">${a.map(([i,o])=>n`<div class="b"><span>${t[i]||i}</span><i style="width:${o/l*100}%"></i><b>${o}</b></div>`)}</div>`:n`<div class="small">Nessun dato</div>`}function $e(){s.stats||J();let e=s.stats||{},t=(o,d)=>{s.range={from:o,to:d},J()},a=x().date,l={home:"Home",asporto:"Asporto",carrello:"Carrello",prenota:"Prenota",eventi:"Eventi",mappa:"Mappa",locali:"Locali",privacy:"Privacy"};s.venues.forEach(o=>{l["v_"+o.id]=o.name,l["v_"+o.id+"_menu"]=o.name+" \xB7 menu",l["v_"+o.id+"_vini"]=o.name+" \xB7 vini"});let i=Object.values(e.visits_by_lang||{}).reduce((o,d)=>o+d,0);return n`<h1 class="ah">Statistiche</h1>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <button class="sbtn" @click=${()=>t(a,a)}>Oggi</button><button class="sbtn" @click=${()=>t(N(a,-6),a)}>7 giorni</button>
      <button class="sbtn" @click=${()=>t(N(a,-29),a)}>30 giorni</button><button class="sbtn" @click=${()=>t(a.slice(0,4)+"-01-01",a)}>Stagione</button>
      <input type="date" .value=${s.range.from} @change=${o=>t(o.target.value,s.range.to)}> → <input type="date" .value=${s.range.to} @change=${o=>t(s.range.from,o.target.value)}></div>
    <div class="kpis mt16">
      <div><b>${i}</b><span>aperture del portale</span></div>
      <div><b>${e.orders?.count??"\u2013"}</b><span>ordini asporto</span></div>
      <div><b>${e.orders?M(e.orders.total):"\u2013"}</b><span>incasso asporto</span></div>
      <div><b>${Object.values(e.reservations||{}).reduce((o,d)=>o+d.people,0)}</b><span>coperti prenotati</span></div></div>
    <div class="grid2 mt16">
      <div class="panel"><div class="label">Lingue degli ospiti</div>${j(e.visits_by_lang,{de:"Tedesco",nl:"Olandese",en:"Inglese",it:"Italiano",fr:"Francese"})}</div>
      <div class="panel"><div class="label">Pagine più viste</div>${j(e.visits_by_page,l)}</div>
      <div class="panel"><div class="label">Piatti più ordinati</div>${j(Object.fromEntries((e.top_items||[]).map(o=>[o.name,o.qty])))}</div>
      <div class="panel"><div class="label">Prenotazioni per locale</div>${Object.entries(e.reservations||{}).map(([o,d])=>n`<div class="kv"><span>${T(o)?.name}</span><b>${d.count} tavoli · ${d.people} coperti · ${d.noshow} no-show</b></div>`)}
        ${e.orders?.rejected?n`<div class="kv"><span>Ordini rifiutati</span><b>${e.orders.rejected}</b></div>`:v}</div>
    </div>
    <div class="small mt16">Contiamo solo numeri anonimi: nessun dato personale. I nomi degli ospiti si cancellano ogni lunedì notte.</div>`}var fe=[["menu","Menu e vini","menu"],["specials","Specials","star"],["eventi","Eventi","cal"],["locali","Locali e orari","store"],["prenotazioni","Prenotazioni","clock"],["impostazioni","Asporto e privacy","gear"],["utenti","Utenti","user"],["statistiche","Statistiche","chart"]];function ge(){let e=s.edit;if(!e||["venue","booking","settings"].includes(e.t))return v;let t=e.t==="item"?le(e.row):e.t==="section"?ne(e.row):e.t==="special"?ce(e.row):e.t==="event"?de(e.row):v;return n`<div class="modal top" @click=${a=>{a.target===a.currentTarget&&(s.edit=null,r())}}><div class="box wide aform">${t}</div></div>`}function r(){if(s.me===void 0){P(n`<div class="skeleton">Un attimo…</div>`,I);return}if(!s.me||s.me.role!=="admin"){P(n`${H(s,r,ee,"Pagina admin")}${s.me&&s.me.role!=="admin"?n`<div class="center small">Questo utente non è admin. <a href="staff.html">Vai al tablet</a> · <a href="#" @click=${D}>Esci</a></div>`:v}`,I);return}let e={menu:Y,specials:oe,eventi:re,locali:X,prenotazioni:me,impostazioni:ve,utenti:be,statistiche:$e}[s.tab]||Y;P(n`<div class="adm">
    <aside><img src="img/logo_mamas_iv.png" alt="MAMA'S"><div class="label" style="color:var(--soft);margin:6px 0 18px">Admin</div>
      ${fe.map(([t,a,l])=>n`<a href="#${t}" class=${s.tab===t?"on":""}>${m(l,18)} ${a}</a>`)}
      <span style="flex:1"></span>
      <a href="staff.html">${m("bell",18)} Tablet staff</a><a href="./" target="_blank">${m("eye",18)} Vedi il portale</a>
      <a href="#" @click=${t=>{t.preventDefault(),D()}}>${m("logout",18)} Esci (${s.me.display_name})</a></aside>
    <main>${s.venues.length?e():n`<div class="skeleton">Carico…</div>`}</main></div>
    ${ge()}${s.toast?n`<div class="toast">${s.toast}</div>`:v}`,I)}window.addEventListener("hashchange",()=>{s.tab=location.hash.replace("#","")||"menu",s.edit=null,s.tab==="statistiche"&&(s.stats=null),r(),window.scrollTo(0,0)});async function ee(){s.me=await B(),s.me?.role==="admin"&&await O(),r()}r();ee().catch(e=>{console.error(e),s.me=null,r()});export{W as autoTranslate};
