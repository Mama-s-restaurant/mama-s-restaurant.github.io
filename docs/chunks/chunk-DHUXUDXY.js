import{G as t,a as o}from"./chunk-PIHDGTKY.js";var a="staff.mamasrestaurant.eu";function c(e){return e=(e||"").trim().toLowerCase(),e.includes("@")?e:`${e}@${a}`}function g(e){return(e||"").endsWith("@"+a)?e.split("@")[0]:e}async function f(){let{data:{session:e}}=await t.auth.getSession();if(!e)return null;let{data:r}=await t.from("profiles").select("*").eq("user_id",e.user.id).maybeSingle();return r?{...r,email:e.user.email}:{role:null,email:e.user.email}}function b(e,r,i,l){return o`<div class="login"><img src="img/logo_mamas_k.png" alt="MAMA'S">
    <div class="label center" style="margin-bottom:18px;color:var(--mute)">${l}</div>
    <form class="form" @submit=${async s=>{s.preventDefault();let n=new FormData(s.target);e.loginErr="",e.loginBusy=!0,r();let{error:u}=await t.auth.signInWithPassword({email:c(n.get("u")),password:n.get("p")});if(e.loginBusy=!1,u){e.loginErr="Utente o password non corretti.",r();return}i()}}>
      <label class="field"><span class="label">Utente o email</span><input name="u" autocomplete="username" autocapitalize="none" required></label>
      <label class="field"><span class="label">Password</span><input name="p" type="password" autocomplete="current-password" required></label>
      ${e.loginErr?o`<div class="errmsg">${e.loginErr}</div>`:""}
      <button class="btn btn-k" ?disabled=${e.loginBusy}>${e.loginBusy?"Accesso\u2026":"Entra"}</button>
    </form></div>`}async function w(){await t.auth.signOut(),location.reload()}export{g as a,f as b,b as c,w as d};
