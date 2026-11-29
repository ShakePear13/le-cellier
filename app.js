const $=s=>document.querySelector(s);
const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
const euro=n=>n.toLocaleString("fr-FR",{style:"currency",currency:"EUR"});
const year=new Date().getFullYear();
let data=null,occasion="",current=null;

function card(w,why,rankLabel,slot){
  const s=state(w,year), d=el("details","card");
  const sum=el("summary");
  if(rankLabel)sum.append(el("span","rank",rankLabel));
  sum.append(el("strong",null,w.name+(w.year?" "+w.year:"")));
  sum.append(el("span","sub",[w.cuvee,w.appellation,w.style].filter(Boolean).join(" · ")));
  if(why)sum.append(el("span","why",why));
  sum.append(el("span","tag "+s.tone,s.label));
  sum.append(el("span","place",(w.place||"Emplacement non renseigné")+" · "+w.qty+" bt"));
  const dl=el("dl");
  [["Prix",w.price===null?"Non renseigné":euro(w.price)],["Ma note",w.rating===null?"":w.rating.toLocaleString("fr-FR")+" / 5"],["Couleur",w.color],["Région",w.region],["Cépage",w.grape],["Accords",w.pairings],["Apogée",w.peak],["Remarques",w.notes],["Histoire",w.story]]
    .forEach(([k,v])=>{if(v){dl.append(el("dt",null,k),el("dd",null,v))}});
  const url=webAddress(w.link);
  if(url){const a=el("a",null,"Ouvrir la page ("+new URL(url).hostname.replace(/^www\./,"")+")"), dd=el("dd");a.href=url;a.target="_blank";a.rel="noopener noreferrer";dd.append(a);dl.append(el("dt",null,"Lien"),dd)}
  const act=el("div","act"), drink=el("button","primary","Bouteille bue");drink.type="button";
  drink.onclick=e=>{e.stopPropagation();drinkOne(w,slot)};
  const edit=el("button","second","Modifier");edit.type="button";edit.onclick=()=>openEdit(w);
  const cook=el("button","second","3 recettes");cook.type="button";cook.onclick=()=>openRecipes(w);
  act.append(drink,edit,cook);
  d.append(sum,act,dl);return d;
}

// Sort une bouteille : celle de la case touchée, sinon une bouteille sans place, sinon la dernière de la ligne.
function drinkOne(w,slot){
  const now=data.wines.find(x=>x.id===w.id); if(!now)return;
  const key=slot||(now.qty>now.slots.length?null:now.slots[now.slots.length-1]);
  const batch=record([{type:"drink",wine:now.id,slot:key}],`Bue : ${now.name} ${now.year}`.trim());
  if($("#sheet").open)$("#sheet").close();
  const [c,r,k]=key?key.split("-"):[];
  changed(`Bouteille sortie de la cave : ${now.name}`+(key?` (casier ${c}, rangée ${r}, col. ${k}).`:"."),batch);
}
function undo(batch,label){record([{type:"cancel",target:batch}],"Annulation : "+label);changed("Annulé.")}
let toastTimer;
function toast(text,batch){
  const t=$("#toast");t.replaceChildren(el("span",null,text));t.hidden=false;
  if(batch){const b=el("button",null,"Annuler");b.type="button";b.onclick=()=>undo(batch,text);t.append(b)}
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,10000);
}
function changed(message,batch){render();toast(message,batch);refresh()}

let syncState="local";
const PROBLEMS={code:"Code refusé : il doit être identique à celui du script.",config:"Dans le script, remplace CHANGE-MOI par ton code (8 caractères au moins), puis redéploie.",
  adresse:"Adresse refusée : vérifie le lien (il finit par /exec) et l'accès « Tout le monde ».",script:"Le script a rencontré une erreur.",offline:"Pas de connexion à la feuille : l'envoi reprendra plus tard.",demande:"Le script a rencontré une erreur."};
function renderStatus(){
  if(!data)return;
  const waiting=Object.keys(localOps()).length;
  let t=data.wines.reduce((n,w)=>n+w.qty,0)+" bouteilles"+(navigator.onLine?"":" · hors ligne");
  if(link()){
    if(["code","config","adresse","script"].includes(syncState))t+=" · liaison à vérifier (Réglages)";
    else if(waiting)t+=` · ${waiting} à envoyer`;
    else if(syncState==="ok")t+=" · à jour";
  }else if(waiting)t+=" · changements sur cet appareil seulement";
  $("#count").textContent=t;
}
function renderSettings(){
  const l=link(), c=cache();
  $("#syncText").textContent=!l?"Non relié : les changements restent sur cet appareil.":syncState==="ok"?"Relié à ta feuille Google, à jour.":PROBLEMS[syncState]||"Liaison en cours…";
  $("#linkForm").hidden=!!l&&!["code","config","adresse"].includes(syncState);
  $("#linked").hidden=!l;
  const url=l&&/^https:\/\/docs\.google\.com\//.test(c?.url||"")?c.url:"";
  $("#openSheet").hidden=$("#getXlsx").hidden=!url;
  if(url){$("#openSheet").href=url;$("#getXlsx").href=url.replace(/\/(edit.*)?$/,"")+"/export?format=xlsx"}
  const items=history().slice(-20).reverse().map(b=>{
    const li=el("li");li.append(el("span",null,`${new Date(b.at).toLocaleDateString("fr-FR")} · ${b.label}${b.undone?" (annulé)":""}`));
    if(!b.undone){const u=el("button","link","Annuler");u.type="button";u.onclick=()=>{undo(b.batch,b.label);renderSettings()};li.append(u)}
    return li;
  });
  $("#history").replaceChildren(...(items.length?items:[el("li","muted","Aucun mouvement récent.")]));
}
async function refresh(){
  if(!base)return;
  const before=Object.keys(localOps()).join()+store.get("cellier-cache");
  syncState=(await sync(base.wines)).state;
  if(Object.keys(localOps()).join()+store.get("cellier-cache")!==before)render();else renderStatus();
  if($("#settings").open)renderSettings();
  // Un geste fait pendant l'envoi part à son tour.
  if(syncState==="ok"&&Object.keys(localOps()).length)return refresh();
}

function show(dish){
  current=dish; const r=$("#results"); r.replaceChildren();
  if(!dish){r.append(el("p","msg","Je ne connais pas ce plat. Choisis la famille la plus proche ci-dessous."));return}
  r.append(el("h2",null,dish.name),el("p","reason",dish.why));
  const picks=suggest(data.wines,dish,year,occasion);
  if(!picks.length){r.append(el("p","msg","Aucune bouteille de la cave n'est conseillée pour ce plat."));return}
  const labels=["Le meilleur choix","Autre possibilité","Autre possibilité"];
  picks.forEach((x,i)=>{
    const why=x.noted?"Accord noté sur la fiche de ce vin.":(x.i===0?"Style idéal : ":"Style qui convient aussi : ")+x.w.style.toLowerCase()+".";
    r.append(card(x.w,why,x.s.rank>=3?"En dépannage":labels[i]));
  });
}

function renderCellar(){
  const f=norm($("#filter").value), st=$("#style").value;
  const l=data.wines.filter(w=>(!st||w.style===st)&&norm([w.name,w.cuvee,w.appellation,w.region,w.grape,w.color,w.year].join(" ")).includes(f))
    .sort((a,b)=>state(a,year).rank-state(b,year).rank||a.name.localeCompare(b.name,"fr"));
  const q=l.reduce((n,w)=>n+w.qty,0), val=l.reduce((n,w)=>n+(w.price??0)*w.qty,0), no=l.reduce((n,w)=>n+(w.price===null?w.qty:0),0);
  $("#total").textContent=`${q} bouteilles · ${euro(val)}`+(no?` (hors ${no} sans prix)`:"");
  $("#list").replaceChildren(...l.map(w=>card(w)));
  const last=f||st?[]:recent(data.wines,5);
  $("#recent").replaceChildren(...(last.length?[el("h2",null,"Derniers ajouts"),
    ...last.map(([w,at])=>card(w,null,"Ajouté le "+new Date(at).toLocaleDateString("fr-FR",{day:"numeric",month:"long"}))),el("h2",null,"Toute la cave")]:[]));
}
// Dernières bouteilles ajoutées : la date d'un nouveau vin est contenue dans son identifiant ;
// les exemplaires ajoutés à un vin déjà connu viennent de l'historique de cet appareil.
function recent(wines,count){
  const at=new Map();
  for(const w of wines){const t=/^n[0-9a-z]{9,}$/.test(w.id)?parseInt(w.id.slice(1,9),36):0;if(t>1.7e12&&t<Date.now()+864e5)at.set(w.id,t)}
  for(const b of history())if(!b.undone)for(const o of b.ops)if(o.type==="more")at.set(o.wine,Math.max(o.at,at.get(o.wine)||0));
  return wines.filter(w=>at.has(w.id)).map(w=>[w,at.get(w.id)]).sort((a,b)=>b[1]-a[1]).slice(0,count);
}

let casier=1;
// Liste les emplacements trouvés ; renvoie les bouteilles correspondantes pour les entourer dans le plan.
function renderFound(l){
  const q=$("#find").value, box=$("#found"); box.replaceChildren();
  if(!norm(q))return null;
  const hits=data.wines.filter(w=>matches(w,q));
  if(!hits.length){box.append(el("p","msg","Aucune bouteille trouvée dans la cave."));return new Set()}
  for(const w of hits){
    const keys=[...l.slots].filter(([,v])=>v===w).map(([k])=>k), lost=l.unplaced.find(u=>u.w===w);
    const item=el("div","hit"); item.append(el("strong",null,w.name+(w.year?" "+w.year:"")),el("span","sub",[w.cuvee,w.appellation,w.color].filter(Boolean).join(" · ")));
    for(const p of describePlaces(keys)){
      const b=el("button","go",p.text+" ›");b.type="button";
      b.onclick=()=>{casier=p.casier;$("#find").blur();renderRacks();$("#casiers").scrollIntoView({behavior:"smooth"})};item.append(b);
    }
    if(lost)item.append(el("span","muted",`${lost.n} bouteille${lost.n>1?"s":""} sans emplacement`));
    box.append(item);
  }
  return new Set(hits);
}
const shortName=w=>w.short?w.short.replace("/","/\u200b"):(/^vinovalie/i.test(w.name)&&w.cuvee?w.cuvee:w.name.replace(/^(Château|Domaine( de la| de| des)?) /i,"").replace(/ \(.*?\)/g,""));
function openSheet(w,place,slot){
  const c=card(w,null,null,slot);c.open=true;c.querySelector("summary").onclick=e=>e.preventDefault();
  $("#sheetBody").replaceChildren(el("p","muted",place),c);$("#sheet").showModal();$("#sheet").scrollTop=0;
}
function renderRacks(){
  const l=layout(data.wines); casier=Math.min(casier,l.casiers);
  const hits=renderFound(l), count=c=>hits?[...l.slots].filter(([k,w])=>k.startsWith(c+"-")&&hits.has(w)).length:0;
  $("#casiers").replaceChildren(...Array.from({length:l.casiers},(_,i)=>{const b=el("button",i+1===casier?"on":null,"Casier "+(i+1)+(count(i+1)?` (${count(i+1)})`:""));b.type="button";b.onclick=()=>{casier=i+1;renderRacks()};return b}));
  const used=new Set(), cells=[el("span")]; let n=0;
  for(let k=1;k<=5;k++)cells.push(el("span","head","Col. "+k));
  for(let r=1;r<=l.rows;r++){
    cells.push(el("span","head","R"+r));
    for(let k=1;k<=5;k++){
      const w=l.slots.get(`${casier}-${r}-${k}`), where=`Casier ${casier}, rangée ${r}, colonne ${k}`;
      if(!w){const e=el("span","slot empty");e.setAttribute("aria-label",where+" : vide");cells.push(e);continue}
      n++; const f=family(w,r), s=state(w,year); used.add(f);
      const b=el("button","slot");b.type="button";b.style.background=FAMILIES[f][1];
      b.append(el("b",null,shortName(w)),el("small",null,w.year||""));
      if([0,4,5].includes(s.rank))b.append(el("i","dot "+(s.rank===0?"soon":"late")));
      b.setAttribute("aria-label",`${where} : ${w.name} ${w.year}. ${s.label}`);b.onclick=()=>openSheet(w,where,`${casier}-${r}-${k}`);if(hits&&hits.size)b.classList.add(hits.has(w)?"match":"dim");cells.push(b);
    }
  }
  $("#grid").replaceChildren(...cells);
  const free=l.rows*5-n;
  $("#occupancy").textContent=`${n} bouteilles · ${free} places libres. Touche une bouteille pour voir sa fiche.`;
  const item=(cls,text,color)=>{const s=el("span");const i=el("i",cls);if(color)i.style.background=color;s.append(i,text);return s};
  $("#legend").replaceChildren(...Object.keys(FAMILIES).filter(f=>used.has(f)).map(f=>item("swatch",FAMILIES[f][0],FAMILIES[f][1])),item("dot soon","À boire vite"),item("dot late","Peut-être passé"));
  const out=[];
  if(l.unplaced.length){out.push(el("h2",null,"Sans emplacement"));l.unplaced.forEach(u=>out.push(card(u.w,`${u.n} bouteille${u.n>1?"s":""} à placer`)))}
  if(l.clashes.length){out.push(el("h2",null,"Emplacements en double"));l.clashes.forEach(x=>out.push(el("p","msg",`${x.w.name} : place déjà occupée (casier-rangée-colonne ${x.key}).`)))}
  $("#unplaced").replaceChildren(...out);
}

let base=null;
// Cave affichée = feuille Google (ou liste d'origine si non reliée) + gestes en attente.
function render(){
  if(!base)return;
  data={...base,wines:applyOps((link()&&cache()?.wines)||base.wines,localOps())};
  renderStatus();
  const sel=$("#style"), keep=sel.value;
  sel.replaceChildren(new Option("Tous les styles",""),...[...new Set(data.wines.map(w=>w.style))].sort().map(s=>new Option(s,s)));sel.value=keep;
  renderCellar(); renderRacks(); if(current)show(data.dishes.find(d=>d.name===current.name));
}
async function load(){
  try{
    const res=await fetch("cellier.xlsx",{cache:"no-cache"}); if(!res.ok)throw new Error("Fichier de la cave introuvable.");
    base=parseCellar(readXlsx(await res.arrayBuffer()));
    render();
    $("#chips").replaceChildren(...data.dishes.map(d=>{const b=el("button","chip",d.name);b.type="button";b.onclick=()=>{$("#q").value=d.name;show(d);scrollTo({top:0,behavior:"smooth"})};return b}));
    await refresh();
  }catch(e){ $("#count").textContent="Cave illisible"; $("#results").replaceChildren(el("p","msg",e.message||"Erreur de lecture.")) }
}

$("#form").onsubmit=e=>{e.preventDefault();if(!data||!$("#q").value.trim())return;$("#q").blur();show(findDish(data.dishes,$("#q").value))};
$("#occ").onclick=e=>{const v=e.target.dataset.v;if(v===undefined)return;occasion=v;[...$("#occ").children].forEach(b=>b.classList.toggle("on",b===e.target));if(current)show(current)};
// Croix d'effacement à droite de chaque champ de recherche.
document.querySelectorAll('input[type="search"]').forEach(i=>{
  const box=el("span","search"), x=el("button",null,"×");x.type="button";x.setAttribute("aria-label","Effacer la recherche");
  i.before(box);box.append(i,x);
  x.onclick=()=>{i.value="";i.dispatchEvent(new Event("input",{bubbles:true}));i.focus()};
});
$("#q").oninput=()=>{if(!$("#q").value){current=null;$("#results").replaceChildren()}};
$("#filter").oninput=$("#style").onchange=()=>data&&renderCellar();
document.querySelector("nav").onclick=e=>{const t=e.target.dataset.tab;if(!t)return;["search","racks","add","cellar"].forEach(i=>$("#"+i).hidden=i!==t);document.querySelectorAll("nav button").forEach(b=>b.classList.toggle("on",b===e.target));scrollTo(0,0)};
$("#find").oninput=()=>{
  if(!data)return; const l=layout(data.wines), found=[...l.slots].filter(([,w])=>matches(w,$("#find").value)).map(([k])=>+k.split("-")[0]);
  if(found.length&&!found.includes(casier))casier=Math.min(...found);
  renderRacks();
};
$("#close").onclick=()=>$("#sheet").close();
$("#sheet").onclick=e=>{if(e.target===e.currentTarget)e.target.close()};
$("#gear").onclick=()=>{renderSettings();$("#settings").showModal()};
$("#closeSettings").onclick=()=>$("#settings").close();
$("#connect").onclick=async()=>{
  const url=$("#linkUrl").value.trim(), code=$("#linkCode").value;
  if(!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)){$("#syncText").textContent="Le lien doit commencer par https://script.google.com/ et finir par /exec.";return}
  if(code.length<8){$("#syncText").textContent="Le code doit faire au moins 8 caractères.";return}
  if(link()?.url!==url)store.del("cellier-cache");
  const kept=write("cellier-lien",{url,code});syncState="";$("#syncText").textContent="Connexion à la feuille…";$("#connect").disabled=true;
  if(running)await running;
  await refresh();$("#connect").disabled=false;if(syncState==="ok")$("#linkCode").value="";
  render();renderSettings();if(!kept)$("#syncText").textContent+=" Ce navigateur ne conservera pas la liaison.";
};
$("#unlink").onclick=()=>{if(!confirm("Retirer la liaison sur cet appareil ? La feuille Google n'est pas effacée."))return;store.del("cellier-lien");store.del("cellier-cache");syncState="local";render();renderSettings()};
$("#copyScript").onclick=async e=>{
  const b=e.target;
  try{const t=await (await fetch("script-google.txt",{cache:"no-cache"})).text();await navigator.clipboard.writeText(t);b.textContent="Script copié"}
  catch{b.textContent="Copie impossible : ouvre le lien ci-dessous"}
};
$("#e_form").onsubmit=saveEdit;
$("#e_form").oninput=e=>{if(e.target.id==="e_qty")slotSelects()};
$("#e_cancel").onclick=()=>$("#edit").close();
$("#moreRecipes").onclick=()=>{recipePage++;showRecipes()};
$("#closeRecipes").onclick=()=>$("#recipes").close();
addEventListener("online",refresh);
// Recharge la cave au retour dans l'application.
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!$("#edit").open)load()});
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js");
addEventListener("DOMContentLoaded",()=>{load()});
