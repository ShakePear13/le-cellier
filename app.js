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
  [["Prix",w.price===null?"Non renseigné":euro(w.price)],["Ma note",w.rating===null?"":w.rating.toLocaleString("fr-FR")+" / 5"],["Couleur",w.color],["Région",w.region],["Cépage",w.grape],["Apogée",w.peak],["Remarques",w.notes],["Histoire",w.story]]
    .forEach(([k,v])=>{if(v){dl.append(el("dt",null,k),el("dd",null,v))}});
  const act=el("div","act"), drink=el("button","primary","Bouteille bue");drink.type="button";
  drink.onclick=e=>{e.stopPropagation();drinkOne(w,slot)};act.append(drink);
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
function renderStatus(){
  if(!data)return;
  const waiting=Object.values(localOps()).filter(o=>o.pending).length;
  let t=data.wines.reduce((n,w)=>n+w.qty,0)+" bouteilles"+(navigator.onLine?"":" · hors ligne");
  if(syncState==="refused")t+=" · jeton refusé (voir Réglages)";
  else if(waiting&&token())t+=` · ${waiting} à envoyer`;
  else if(waiting)t+=" · changements sur cet appareil seulement";
  $("#count").textContent=t;
}
function renderSettings(){
  $("#syncText").textContent=!token()?"Partage désactivé : les changements restent sur cet appareil.":
    syncState==="ok"?"Partage actif et à jour.":syncState==="refused"?"Jeton refusé : vérifie qu'il autorise l'écriture (Contents) sur le-cellier.":syncState==="offline"?"Pas de connexion : l'envoi reprendra plus tard.":syncState==="error"?"Envoi impossible pour le moment.":"Partage activé.";
  $("#forgetToken").hidden=!token();
  const all=Object.values(localOps()), cancelled=new Set(all.filter(o=>o.type==="cancel").map(o=>o.target)), batches=new Map();
  all.filter(o=>o.type!=="cancel").forEach(o=>batches.set(o.batch,o));
  const items=[...batches.values()].sort((a,b)=>b.at-a.at).slice(0,20).map(o=>{
    const li=el("li");li.append(el("span",null,`${new Date(o.at).toLocaleDateString("fr-FR")} · ${o.label}${cancelled.has(o.batch)?" (annulé)":""}`));
    if(!cancelled.has(o.batch)){const b=el("button","link","Annuler");b.type="button";b.onclick=()=>{undo(o.batch,o.label);renderSettings()};li.append(b)}
    return li;
  });
  $("#history").replaceChildren(...(items.length?items:[el("li","muted","Aucun mouvement récent.")]));
}
async function refresh(){syncState=(await sync()).state;render();if($("#settings").open)renderSettings()}

function show(dish){
  current=dish; const r=$("#results"); r.replaceChildren();
  if(!dish){r.append(el("p","msg","Je ne connais pas ce plat. Choisis la famille la plus proche ci-dessous."));return}
  r.append(el("h2",null,dish.name),el("p","reason",dish.why));
  const picks=suggest(data.wines,dish,year,occasion);
  if(!picks.length){r.append(el("p","msg","Aucune bouteille de la cave n'est conseillée pour ce plat."));return}
  const labels=["Le meilleur choix","Autre possibilité","Autre possibilité"];
  picks.forEach((x,i)=>{
    const why=(x.i===0?"Style idéal : ":"Style qui convient aussi : ")+x.w.style.toLowerCase()+".";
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
// Cave affichée = Excel + mouvements pas encore intégrés.
function render(){
  if(!base)return;
  forget(base.integrated);
  data={...base,wines:applyOps(base.wines,localOps())};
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
$("#saveToken").onclick=async()=>{const v=$("#token").value.trim();if(!v)return;const kept=store.set("cellier-token",v);$("#token").value="";$("#syncText").textContent="Vérification…";await refresh();renderSettings();if(!kept)$("#syncText").textContent+=" Ce navigateur ne conservera pas le jeton."};
$("#forgetToken").onclick=()=>{store.del("cellier-token");syncState="local";renderStatus();renderSettings()};
addEventListener("online",refresh);
// Recharge la cave au retour dans l'application.
document.addEventListener("visibilitychange",()=>{if(!document.hidden)load()});
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js");
load();
