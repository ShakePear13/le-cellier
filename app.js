const $=s=>document.querySelector(s);
const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
const euro=n=>n.toLocaleString("fr-FR",{style:"currency",currency:"EUR"});
const year=new Date().getFullYear();
let data=null,occasion="",current=null;

function card(w,why,rankLabel){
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
  d.append(sum,dl);return d;
}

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

async function load(){
  try{
    const res=await fetch("cellier.xlsx",{cache:"no-cache"}); if(!res.ok)throw new Error("Fichier de la cave introuvable.");
    data=parseCellar(readXlsx(await res.arrayBuffer()));
    $("#count").textContent=data.wines.reduce((n,w)=>n+w.qty,0)+" bouteilles"+(navigator.onLine?"":" · hors ligne");
    $("#chips").replaceChildren(...data.dishes.map(d=>{const b=el("button","chip",d.name);b.type="button";b.onclick=()=>{$("#q").value=d.name;show(d);scrollTo({top:0,behavior:"smooth"})};return b}));
    const sel=$("#style"), keep=sel.value;
    sel.replaceChildren(new Option("Tous les styles",""),...[...new Set(data.wines.map(w=>w.style))].sort().map(s=>new Option(s,s)));sel.value=keep;
    renderCellar(); if(current)show(data.dishes.find(d=>d.name===current.name));
  }catch(e){ $("#count").textContent="Cave illisible"; $("#results").replaceChildren(el("p","msg",e.message||"Erreur de lecture.")) }
}

$("#form").onsubmit=e=>{e.preventDefault();if(!data||!$("#q").value.trim())return;$("#q").blur();show(findDish(data.dishes,$("#q").value))};
$("#occ").onclick=e=>{const v=e.target.dataset.v;if(v===undefined)return;occasion=v;[...$("#occ").children].forEach(b=>b.classList.toggle("on",b===e.target));if(current)show(current)};
$("#filter").oninput=$("#style").onchange=()=>data&&renderCellar();
document.querySelector("nav").onclick=e=>{const t=e.target.dataset.tab;if(!t)return;["search","cellar"].forEach(i=>$("#"+i).hidden=i!==t);document.querySelectorAll("nav button").forEach(b=>b.classList.toggle("on",b===e.target));scrollTo(0,0)};
// Recharge la cave au retour dans l'application.
document.addEventListener("visibilitychange",()=>{if(!document.hidden)load()});
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js");
load();
