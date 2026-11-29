// Fiche modifiable, propositions automatiques et recettes.
const FIELD_LIST=[["name","Nom, château ou domaine"],["cuvee","Cuvée"],["appellation","Appellation","list"],
  ["region","Région",["Bordeaux","Bourgogne","Beaujolais","Rhône","Loire","Languedoc","Roussillon","Sud-Ouest","Champagne","Alsace","Provence","Espagne","Autre"]],
  ["color","Couleur",["Rouge","Blanc","Rosé","Effervescent","À confirmer"]],["year","Millésime","numeric"],
  ["style","Style (sert aux accords et aux recettes)",["Rouge léger","Rouge moyen","Rouge puissant","Blanc sec","Effervescent","À confirmer"]],
  ["grape","Cépage"],["pairings","Accords (plats séparés par ;)"],["qty","Quantité","numeric"],["price","Prix (€)","decimal"],["rating","Ma note (/5)","decimal"],
  ["from","Garde : à partir de","numeric"],["to","Garde : jusqu'à","numeric"],["peak","Année d'apogée","numeric"],["short","Nom court (plan des casiers)"],["notes","Remarques"],["story","Histoire du domaine"]];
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
// Boutons « Utiliser » : rien n'est rempli sans un toucher.
function suggestions(prefix,box){
  const v=n=>$("#"+prefix+n)?.value.trim()||"", set=o=>{for(const [n,x] of Object.entries(o)){const e=$("#"+prefix+n);if(e.tagName==="SELECT"&&![...e.options].some(p=>p.value===String(x)))e.add(new Option(x,x));e.value=x}suggestions(prefix,box);$("#"+prefix+"name").dispatchEvent(new Event("input",{bubbles:true}))};
  const list=[], a=findAppellation(v("appellation"));
  if(a)for(const [n,label,x] of [["region","Région",a.region],["color","Couleur",a.color],["style","Style",a.style],["grape","Cépage",a.grape]])if(x&&v(n)!==x)list.push([`${label} : ${x}`,{[n]:x}]);
  const g=gardeFor({appellation:v("appellation"),color:v("color")||a?.color,year:v("year")});
  if(g&&(v("from")!==String(g[0])||v("to")!==String(g[1])))list.push([`Garde indicative : ${g[0]} à ${g[1]}`,{from:g[0],to:g[1]}]);
  const p=pairingsFor(v("style")||a?.style);
  if(p&&v("pairings")!==p)list.push([`Accords : ${p}`,{pairings:p}]);
  box.replaceChildren();
  if(!list.length)return;
  box.append(el("p","muted","Propositions (repères généraux, à corriger si besoin) — touche pour utiliser :"));
  for(const [text,values] of list){const b=el("button","chip",text);b.type="button";b.onclick=()=>set(values);box.append(b)}
}
function buildFields(container,prefix){
  for(const [n,label,type] of FIELD_LIST){
    const l=el("label",null,label);let e;
    if(Array.isArray(type)){e=el("select");e.add(new Option("À compléter",""));type.forEach(o=>e.add(new Option(o,o)))}
    else{e=el("input");e.autocomplete="off";if(type==="list")e.setAttribute("list","appList");else if(type)e.inputMode=type}
    e.id=prefix+n;l.append(e);container.append(l);
  }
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
  $("#e_slots").replaceChildren();slotSelects();$("#e_msg").textContent="";suggestions("e_",$("#e_sugg"));$("#edit").showModal();$("#edit").scrollTop=0;
}
// Valeurs d'un formulaire converties ; renvoie un message si une saisie est incohérente.
function readValues(prefix){
  const out={};let problem="";
  for(const [n,label,type] of FIELD_LIST){
    const s=$("#"+prefix+n).value.trim();
    if(["price","rating","from","to","qty"].includes(n)){const x=s===""?null:+s.replace(",",".");if(x!==null&&!(Number.isFinite(x)&&x>=0))problem=`« ${label} » doit être un nombre.`;out[n]=x}
    else out[n]=s;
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
