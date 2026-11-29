// Fiche modifiable, propositions automatiques et recettes.
const FIELD_LIST=[["name","Nom, château ou domaine"],["cuvee","Cuvée"],["appellation","Appellation","list"],
  ["region","Région",["Bordeaux","Bourgogne","Beaujolais","Rhône","Loire","Languedoc","Roussillon","Sud-Ouest","Champagne","Alsace","Provence","Espagne","Autre"]],
  ["color","Couleur",["Rouge","Blanc","Rosé","Effervescent","À confirmer"]],["year","Millésime","numeric"],
  ["style","Style (sert aux accords et aux recettes)",["Rouge léger","Rouge moyen","Rouge puissant","Blanc sec","Effervescent","À confirmer"]],
  ["grape","Cépage"],["pairings","Accords (plats séparés par ;)"],["qty","Quantité","numeric"],["price","Prix (€)","decimal"],["rating","Ma note (/5)","decimal"],
  ["from","Garde : à partir de","numeric"],["to","Garde : jusqu'à","numeric"],["peak","Année d'apogée","numeric"],["short","Nom court (plan des casiers)"],["notes","Remarques","area"],["story","Histoire du domaine","area"],["link","Lien internet","url"]];
const where=k=>{const [c,r,n]=k.split("-");return `Casier ${c}, rangée ${r}, col. ${n}`};

// Repères généraux de garde, en années après le millésime.
function gardeFor(w){
  const a=findAppellation(w.appellation||""), y=+w.year; if(!a||!(y>1900))return null;
  const n=a.name, white=w.color==="Blanc", is=s=>s.split(";").includes(n);
  let r=null;
  if(a.region==="Bordeaux")r=white?[0,2]:is("Pauillac;Margaux;Saint-Julien;Saint-Estèphe;Pomerol;Saint-Émilion Grand Cru;Moulis-en-Médoc;Listrac-Médoc;Pessac-Léognan")?[5,15]:is("Bordeaux;Bordeaux Supérieur")?[1,3]:[3,12];
  else if(a.region==="Bourgogne")r=white?(is("Chablis;Meursault;Pouilly-Fuissé")?[3,7]:[1,4]):[3,8];
  else if(a.region==="Beaujolais")r=[1,4];
  else if(a.region==="Rhône")r=is("Côte-Rôtie;Cornas;Hermitage;Châteauneuf-du-Pape")?[5,20]:is("Côtes du Rhône;Côtes du Rhône Villages;Ventoux;Luberon")?[1,5]:[3,10];
  else if(a.region==="Loire")r=n==="Savennières"?[5,15]:white?[0,2]:[1,5];
  else if(a.region==="Sud-Ouest")r=is("Cahors;Madiran")?[4,12]:[1,5];
  else if(a.region==="Languedoc"||a.region==="Roussillon")r=white?[0,3]:[2,8];
  else if(a.region==="Champagne")r=[5,15];
  else if(a.region==="Alsace")r=[1,5];
  return r&&[y+r[0],y+r[1]];
}
function pairingsFor(style){
  if(!data)return"";
  const first=data.dishes.filter(d=>d.styles[0]===style), second=data.dishes.filter(d=>d.styles[1]===style);
  return [...first,...second].slice(0,4).map(d=>d.name).join(" ; ");
}
// « CHÂTEAU HAUT VEYRAC » → « Château Haut Veyrac ». Un nom déjà écrit avec majuscules et minuscules n'est pas touché.
function tidyName(text){
  const t=String(text);
  if(t!==t.toLocaleUpperCase("fr")&&t!==t.toLocaleLowerCase("fr"))return t;
  return t.toLocaleLowerCase("fr").replace(/(?<!\p{L})chateau(?!\p{L})/gu,"château").replace(/(^|[\s\-'’(\/.&])(\p{L})/gu,(m,a,b)=>a+b.toLocaleUpperCase("fr"))
    .replace(/(?<![\p{L}'’])(Ii|Iii|Iv|Vi|Vii|Viii|Ix|Xi|Xii|Xiii|Xiv|Xv|Xvi)(?!\p{L})/gu,r=>r.toUpperCase()); // chiffres romains
}
// Adresse web saisie ou collée (même au milieu d'un texte partagé). Vide si ce n'est pas une adresse http(s).
function webAddress(text){
  const t=String(text||"").trim(), found=t.match(/https?:\/\/\S+/i), s=found?found[0]:/^[^\s\/:@]+\.[a-z]{2,}(\/\S*)?$/i.test(t)?"https://"+t:"";
  try{const u=new URL(s);return u.hostname.includes(".")?u.href:""}catch{return""}
}
// Champs remplis par la recherche : surbrillance jusqu'à ce qu'on les modifie.
function propose(prefix,name,value,source){
  const e=$("#"+prefix+name), v=e.value.trim();
  if(value===null||value===undefined||value===""||value==="À confirmer"||(v&&v!=="À confirmer"))return false;
  if(e.tagName==="SELECT"&&![...e.options].some(o=>o.value===String(value)))e.add(new Option(value,value));
  e.value=value;const l=e.closest("label");l.classList.add("proposed");l.dataset.source="Proposé · "+source+" · modifiable";return true;
}
const unmark=l=>{l.classList.remove("proposed");delete l.dataset.source};
function resetSearch(prefix){
  const box=$("#"+prefix+"found");box.dataset.run=newId();box.replaceChildren();
  box.closest(".finder").querySelector("button.second").disabled=false;
  box.closest("form").querySelectorAll("label.proposed").forEach(unmark);
}
// Page Wikipédia retenue seulement si son titre reprend tout le nom du domaine et parle de vin.
async function wikiStory(name){
  const small=new Set("de du des la le les l d et".split(" ")), generic=new Set("chateau domaine clos mas cave caves vignoble vignobles maison".split(" "));
  const words=norm(name).split(" ").filter(w=>w&&!small.has(w));
  if(!words.some(w=>!generic.has(w)))return null;
  const ctl=new AbortController(), t=setTimeout(()=>ctl.abort(),8000);
  try{
    const r=await fetch("https://fr.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=5&prop=extracts|pageprops&ppprop=disambiguation&exintro=1&explaintext=1&exlimit=5&gsrsearch="+encodeURIComponent(name),{signal:ctl.signal});
    if(!r.ok)throw new Error("wikipedia");
    const pages=Object.values((await r.json()).query?.pages||{}).sort((a,b)=>a.index-b.index);
    for(const p of pages){
      const title=norm(p.title.replace(/\(.*?\)/g,"")).split(" ").filter(w=>!small.has(w)), text=String(p.extract||"").replace(/\s+/g," ").trim();
      if(p.pageprops&&"disambiguation" in p.pageprops)continue; // page d'homonymes
      if(/peut désigner|peut faire référence|porté par/i.test(text.slice(0,200))||!words.every(w=>title.includes(w))||title.length>words.length+1||!/(^|[^\p{L}])(vins?|vignobles?|viticoles?|vigneronn?e?s?)(?!\p{L})/iu.test(text))continue;
      let short="";for(const sentence of text.split(/(?<=\.) (?=\p{Lu})/u)){if(short&&(short+sentence).length>450)break;short+=(short?" ":"")+sentence}
      return short.slice(0,600)+" (Source : Wikipédia, "+p.title+")";
    }
    return null;
  }finally{clearTimeout(t)}
}
function webLinks(q){
  const e=encodeURIComponent;
  return [["Prix sur Wine-Searcher","https://www.wine-searcher.com/find/"+e(q).replace(/%20/g,"+")],["Prix sur Vivino","https://www.vivino.com/search/wines?q="+e(q)],
    ["Prix sur Google","https://www.google.com/search?q="+e("prix vin "+q)],["Accords sur Google","https://www.google.com/search?q="+e("accords mets vin "+q)]]
    .map(([text,href])=>{const a=el("a","chip",text);a.href=href;a.target="_blank";a.rel="noopener noreferrer";return a});
}
async function complete(prefix){
  const box=$("#"+prefix+"found"), v=n=>$("#"+prefix+n).value.trim();
  if(!v("name")&&!v("appellation")){box.replaceChildren(el("p","msg","Indique d'abord le nom ou l'appellation."));return}
  const run=box.dataset.run=newId(), button=box.closest(".finder").querySelector("button.second");
  let n=0;const add=(name,value,source)=>{if(propose(prefix,name,value,source))n++};
  // 1) Le même vin déjà en cave.
  const others=data.wines.filter(w=>!(prefix==="e_"&&w.id===editing?.id)&&v("name")&&norm(w.name)===norm(v("name"))&&(!v("appellation")||norm(w.appellation)===norm(v("appellation"))));
  const twin=others.find(w=>w.year===v("year")&&norm(w.cuvee)===norm(v("cuvee")));
  if(twin){add("link",twin.link,"repris de ta cave");add("price",twin.price,"repris de ta cave");add("pairings",twin.pairings,"repris de ta cave")}
  const near=twin||others.find(w=>norm(w.cuvee)===norm(v("cuvee")));
  if(near)for(const k of ["appellation","region","color","style","grape"])add(k,near[k],"repris de ta cave");
  if(others[0])add("story",others.find(w=>w.story)?.story,"repris de ta cave");
  // 2) Repères de l'appellation, garde et accords.
  const a=findAppellation(v("appellation"));
  if(a)for(const k of ["region","color","style","grape"])add(k,a[k],"repère de l'appellation");
  const g=gardeFor({appellation:v("appellation"),color:v("color"),year:v("year")});
  if(g&&!v("from")&&!v("to")){add("from",g[0],"garde indicative");add("to",g[1],"garde indicative")}
  add("pairings",pairingsFor(v("style")),"accords du style");
  // 3) Histoire du domaine sur internet.
  let web="";
  if(v("name")&&!v("story")){
    button.disabled=true;box.replaceChildren(el("p","muted","Recherche en cours…"));
    try{const s=await wikiStory(v("name"));if(box.dataset.run!==run)return;if(s)add("story",s,"Wikipédia, à vérifier");else web=" Aucune page Wikipédia sur ce domaine."}
    catch{web=" Recherche internet impossible pour le moment."}
    if(box.dataset.run!==run)return;button.disabled=false;
  }
  const missing=[["price","prix"],["year","millésime"],["pairings","accords"],["from","garde"],["grape","cépage"]].filter(([k])=>!v(k)).map(x=>x[1]);
  box.replaceChildren(el("p","msg",(n?`${n} champ${n>1?"s":""} complété${n>1?"s":""}, en surbrillance bleue : vérifie et corrige si besoin.`:"Rien de nouveau à compléter.")+web+(missing.length?` Encore vide : ${missing.join(", ")}.`:"")),
    el("p","muted","Le prix et d'autres détails : ouvre une recherche, puis recopie la valeur."),...webLinks([v("name")||v("appellation"),v("cuvee"),v("year")].filter(Boolean).join(" ")));
  box.closest("form").dispatchEvent(new Event("proposed"));
}
function buildFields(container,prefix){
  for(const [n,label,type] of FIELD_LIST){
    const l=el("label",null,label);let e;
    if(Array.isArray(type)){e=el("select");e.add(new Option("À compléter",""));type.forEach(o=>e.add(new Option(o,o)))}
    else if(type==="area"){e=el("textarea");e.rows=3}
    else{e=el("input");e.autocomplete="off";if(type==="list")e.setAttribute("list","appList");else if(type)e.inputMode=type;if(type==="url")e.placeholder="https://… (colle l'adresse)"}
    e.id=prefix+n;l.append(e);container.append(l);
    if(n==="year"){
      const f=el("div","finder"), b=el("button","second","🔎 Rechercher et compléter"), found=el("div");b.type="button";b.onclick=()=>complete(prefix);found.id=prefix+"found";found.setAttribute("aria-live","polite");f.append(b,found);container.append(f);
    }
  }
  const name=container.querySelector("#"+prefix+"name");name.addEventListener("change",()=>{name.value=tidyName(name.value)});
  for(const t of ["input","change"])container.addEventListener(t,e=>{if(e.isTrusted){const l=e.target.closest("label.proposed");if(l)unmark(l)}});
}

let editing=null;
function slotSelects(){
  const box=$("#e_slots"), q=Math.min(60,Math.max(0,Math.round(+$("#e_qty").value)||0));
  const before=[...box.querySelectorAll("select")].map(s=>s.value), start=before.length?before:editing.slots;
  const busy=new Set(data.wines.filter(w=>w.id!==editing.id).flatMap(w=>w.slots)), l=layout(data.wines);
  const free=[];for(let c=1;c<=l.casiers;c++)for(let r=1;r<=l.rows;r++)for(let k=1;k<=5;k++){const key=`${c}-${r}-${k}`;if(!busy.has(key))free.push(key)}
  box.replaceChildren(...Array.from({length:q},(_,i)=>{
    const lab=el("label",null,"Place de la bouteille "+(i+1)), s=el("select");s.add(new Option("Sans emplacement",""));
    const cur=start[i]||"";[...new Set([cur,...free].filter(Boolean))].forEach(k=>s.add(new Option(where(k),k)));s.value=cur;lab.append(s);return lab;
  }));
}
function openEdit(w){
  const now=data.wines.find(x=>x.id===w.id);if(!now)return;
  editing=now;if($("#sheet").open)$("#sheet").close();
  for(const [n,,type] of FIELD_LIST){const e=$("#e_"+n), v=now[n]??"";if(Array.isArray(type)&&v&&![...e.options].some(o=>o.value===v))e.add(new Option(v,v));e.value=v}
  $("#e_slots").replaceChildren();slotSelects();$("#e_msg").textContent="";resetSearch("e_");$("#edit").showModal();$("#edit").scrollTop=0;
}
// Valeurs d'un formulaire converties ; renvoie un message si une saisie est incohérente.
function readValues(prefix){
  const out={};let problem="";
  for(const [n,label,type] of FIELD_LIST){
    const s=$("#"+prefix+n).value.trim();
    if(["price","rating","from","to","qty"].includes(n)){const x=s===""?null:+s.replace(",",".");if(x!==null&&!(Number.isFinite(x)&&x>=0))problem=`« ${label} » doit être un nombre.`;out[n]=x}
    else if(n==="link"){out[n]=webAddress(s);if(s&&!out[n])problem=`« ${label} » doit être une adresse internet (https://…).`}
    else out[n]=n==="name"?tidyName(s):s;
  }
  if(!problem&&(out.from===null)!==(out.to===null))problem="Pour la garde, remplis les deux années (ou aucune).";
  else if(!problem&&out.from>out.to)problem="La garde doit commencer avant de finir.";
  return{values:out,problem};
}
function saveEdit(e){
  e.preventDefault();
  const {values,problem}=readValues("e_"), qty=values.qty;
  const slots=[...$("#e_slots").querySelectorAll("select")].map(s=>s.value).filter(Boolean);
  const bad=problem||(!values.name?"Le nom est obligatoire.":qty===null||!Number.isInteger(qty)||qty>60?"Indique une quantité entre 0 et 60.":new Set(slots).size!==slots.length?"Deux bouteilles ont la même place.":"");
  if(bad){$("#e_msg").textContent=bad;return}
  values.style=values.style||"À confirmer";values.color=values.color||"À confirmer";values.slots=slots;
  const set={},prev={};
  for(const [n,v] of Object.entries(values)){const old=editing[n]??(["price","rating","from","to"].includes(n)?null:"");if(JSON.stringify(old)!==JSON.stringify(v)){set[n]=v;prev[n]=old}}
  $("#edit").close();
  if(!Object.keys(set).length)return;
  const batch=record([{type:"edit",wine:editing.id,set,prev}],`Modification : ${values.name} ${values.year}`.trim());
  changed(`Fiche enregistrée : ${values.name}.`,batch);
}

let recipeWine=null,recipePage=0;
function openRecipes(w){recipeWine=w;recipePage=0;if($("#sheet").open)$("#sheet").close();showRecipes();$("#recipes").showModal();$("#recipes").scrollTop=0}
function showRecipes(){
  const w=recipeWine, box=$("#recipeBody");box.replaceChildren(el("h2",null,"3 idées avec "+[w.name,w.year].filter(Boolean).join(" ")));
  const r=pickRecipes(w,recipePage);
  box.append(el("p","muted",r.note));
  for(const x of r.list){
    const d=el("details","card"), s=el("summary");s.append(el("strong",null,x.t),el("span","sub",`${x.m} min · ${x.fine?"un peu plus soigné":"simple"}`));
    const body=el("div","recipe");body.append(el("p","muted","Pour 4 personnes"),el("p",null,x.i));
    const ol=el("ol");x.p.forEach(t=>ol.append(el("li",null,t)));body.append(ol);
    const a=el("a",null,"Voir des variantes sur Marmiton (internet)");a.href="https://www.marmiton.org/recettes/recherche.aspx?aqt="+encodeURIComponent(x.t);a.target="_blank";a.rel="noopener noreferrer";body.append(a);
    d.append(s,body);box.append(d);
  }
  $("#moreRecipes").hidden=!r.more;
}
