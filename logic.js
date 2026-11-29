// Lecture de l'Excel et choix des bouteilles (aucune dépendance au navigateur hormis DOMParser).
const norm=s=>String(s??"").toLowerCase().replace(/œ/g,"oe").normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g," ").trim();
// « pâtes » ne doit pas se confondre avec « pâté » une fois les accents retirés.
const words=s=>norm(String(s??"").replace(/p[aâ]tes(?![\p{L}])/giu,"pasta")).split(" ").filter(Boolean).map(w=>w.length>3?w.replace(/[sx]$/,""):w);

function readXlsx(buf){
  const z=fflate.unzipSync(new Uint8Array(buf));
  const xml=p=>new DOMParser().parseFromString(fflate.strFromU8(z[p]),"application/xml");
  const all=(n,t)=>Array.from(n.getElementsByTagNameNS("*",t));
  const text=n=>all(n,"t").filter(t=>t.parentNode.localName!=="rPh").map(t=>t.textContent).join("");
  const shared=z["xl/sharedStrings.xml"]?all(xml("xl/sharedStrings.xml"),"si").map(text):[];
  const rels={};all(xml("xl/_rels/workbook.xml.rels"),"Relationship").forEach(r=>rels[r.getAttribute("Id")]=r.getAttribute("Target"));
  const sheets={};
  for(const s of all(xml("xl/workbook.xml"),"sheet")){
    const id=s.getAttribute("r:id"), t=rels[id].replace(/^\//,"").replace(/^(?!xl\/)/,"xl/");
    const rows=all(xml(t),"row").map(row=>{const o=[];for(const c of all(row,"c")){
      let col=0;for(const ch of c.getAttribute("r").match(/^[A-Z]+/)[0])col=col*26+ch.charCodeAt(0)-64;
      const ty=c.getAttribute("t"), v=all(c,"v")[0]?.textContent;
      let val=ty==="inlineStr"?text(c):v===undefined?"":ty==="s"?shared[+v]:ty==="str"?v:+v;
      o[col-1]=val}return o});
    const head=(rows.shift()||[]);
    sheets[s.getAttribute("name")]=rows.map(r=>Object.fromEntries(head.map((h,i)=>[norm(h),r[i]??""])));
  }
  return sheets;
}

const num=v=>v===""||v==null?null:(n=>Number.isFinite(n)?n:null)(+String(v).replace(",","."));
function parseCellar(sheets){
  const inv=sheets["Inventaire"], acc=sheets["Accords"];
  if(!inv||!acc)throw new Error("Onglet « Inventaire » ou « Accords » introuvable.");
  if(!inv.length||!("style" in inv[0])||!("quantite" in inv[0]))throw new Error("Colonne « Style » ou « Quantité » introuvable.");
  const wines=inv.map((r,index)=>{
    const g=k=>String(r[k]??"").trim(), q=num(r["quantite"]), garde=g("potentiel de garde").match(/(\d{4})\s*>\s*(\d{4})/);
    const name=[g("nom chateau domaine"),g("cuvee")].filter(Boolean);
    const qty=q===null?1:q;
    return{id:g("id")||"r"+index,slots:parsePlace(g("emplacement")).slice(0,Math.max(0,qty)).map(p=>`${p.c}-${p.r}-${p.k}`),name:name[0]||g("appellation")||"Vin sans nom",cuvee:name[1]||"",appellation:g("appellation"),region:g("region"),color:g("couleur"),
      year:g("millesime"),qty,price:num(r["prix"]),from:garde?+garde[1]:null,to:garde?+garde[2]:null,peak:g("annee d apogee"),
      style:g("style")||"À confirmer",grape:g("cepage"),place:g("emplacement"),rating:num(r["ma note 5"]),short:g("nom court plan"),notes:g("notes"),pairings:g("accords"),story:g("anecdote histoire du domaine")};
  }).filter(w=>w.qty>0&&(w.appellation||w.name!=="Vin sans nom"));
  const dishes=acc.filter(r=>r["plat"]).map(r=>({name:String(r["plat"]),keys:[r["plat"],...String(r["mots cles separes par"]||"").split(";")].filter(k=>norm(k)),
    styles:[r["1er choix"],r["2e choix"]].map(s=>String(s||"").trim()).filter(Boolean),why:String(r["raison affichee"]||"")}));
  return{wines,dishes};
}

// Emplacements : « Casier 1, rangée 6, col. 1 à 5 ; Casier 2, rangée 3, col. 4 » ou « Casier 3, rangées 1 à 4 ».
function parsePlace(text){
  const out=[];
  for(const part of String(text||"").split(";")){
    const m=norm(part).match(/casier (\d+) rangees? (\d+)(?: a (\d+))?(?: col (\d+)(?: a (\d+))?)?/); if(!m)continue;
    const [c,r1,r2,k1,k2]=m.slice(1).map(v=>v===undefined?null:+v);
    for(let r=r1;r<=(r2??r1)&&r<=50;r++)for(let k=k1??1;k<=(k1===null?5:k2??k1)&&k<=5;k++)out.push({c,r,k});
  }
  return out;
}

// Plan des casiers : la quantité fait foi, une bouteille bue libère le dernier emplacement de sa ligne.
function layout(wines){
  const slots=new Map(), unplaced=[], clashes=[]; let casiers=3, rows=10;
  for(const w of wines){
    const all=w.slots.map(s=>{const [c,r,k]=s.split("-").map(Number);return{c,r,k}}).filter(p=>p.c>=1&&p.c<=20&&p.r>=1); let n=0;
    for(const p of all){
      if(n>=w.qty)break; const key=`${p.c}-${p.r}-${p.k}`;
      if(slots.has(key)){clashes.push({key,w});continue}
      slots.set(key,w);n++;casiers=Math.max(casiers,p.c);rows=Math.max(rows,p.r);
    }
    if(n<w.qty)unplaced.push({w,n:w.qty-n});
  }
  return{slots,unplaced,clashes,casiers,rows};
}

// Recherche : tous les mots saisis (même incomplets) doivent figurer dans la fiche.
function matches(w,query){
  const q=norm(query).split(" ").filter(Boolean), t=norm([w.name,w.cuvee,w.short,w.appellation,w.region,w.grape,w.color,w.year].join(" "));
  return q.length>0&&q.every(x=>(" "+t).includes(" "+x));
}
// « rangée 6, col. 1 à 3 » pour des places voisines d'une même rangée.
function describePlaces(keys){
  const g=new Map();
  for(const key of keys){const [c,r,k]=key.split("-").map(Number);const id=c+"-"+r;if(!g.has(id))g.set(id,{c,r,k:[]});g.get(id).k.push(k)}
  return [...g.values()].sort((a,b)=>a.c-b.c||a.r-b.r).map(({c,r,k})=>{
    k.sort((a,b)=>a-b);const suite=k.length>2&&k[k.length-1]-k[0]===k.length-1;
    return{casier:c,text:`Casier ${c} · rangée ${r} · col. ${suite?k[0]+" à "+k[k.length-1]:k.join(", ")}`};
  });
}

// Familles et couleurs reprises de l'onglet Rangement de l'Excel.
const FAMILIES={bxl:["Bordeaux, rangées 1 et 2 (garde longue)","#8ea9db"],bxm:["Bordeaux, autres rangées","#b4c7e7"],so:["Sud-Ouest / Languedoc-Roussillon","#f4b183"],
  rho:["Rhône","#c9c9c9"],esp:["Espagne","#ffd966"],bou:["Bourgogne","#d9a9a9"],bea:["Beaujolais","#e6b8b7"],loi:["Loire rouge","#a9d18e"],
  bla:["Blancs","#fff2cc"],cha:["Champagne","#d9d2e9"],aut:["Autre / à confirmer","#ffffff"]};
function family(w,row){
  const r=norm(w.region), c=norm(w.color);
  if(r.startsWith("champagne"))return"cha";
  if(c==="blanc")return"bla";
  if(r.startsWith("bordeaux"))return row<=2?"bxl":"bxm";
  if(/^(sud ouest|languedoc|roussillon|gaillac)/.test(r))return"so";
  for(const [k,p] of [["rho","rhone"],["esp","espagne"],["bou","bourgogne"],["bea","beaujolais"],["loi","loire"]])if(r.startsWith(p))return k;
  return"aut";
}

// Le plat reconnu est celui dont le mot-clé le plus long figure dans la saisie ; les épices priment.
function findDish(dishes,query){
  const q=" "+words(query).join(" ")+" "; let best=null,score=0;
  for(const d of dishes)for(const k of d.keys){
    const w=words(k).join(" "); if(!w||!q.includes(" "+w+" "))continue;
    const s=w.length+(norm(d.name)==="plat epice"?100:0);
    if(s>score){best=d;score=s}
  }
  return best;
}

// État de garde : 0 à boire en priorité, 1 prêt, 2 inconnu, 3 trop jeune, 4 peut-être passé, 5 très ancien.
function state(w,year){
  if(w.to===null)return{rank:2,label:"Garde non renseignée",tone:"gray"};
  if(w.to<year-10)return{rank:5,label:"Très ancien : à vérifier avant tout",tone:"red"};
  if(w.to<year)return{rank:4,label:`Peut-être passé (conseillé avant fin ${w.to}) : goûte avant de servir`,tone:"red"};
  if(w.from>year)return{rank:3,label:`Encore jeune : attendre ${w.from}`,tone:"blue"};
  if(w.to<=year+1)return{rank:0,label:`À boire vite (avant fin ${w.to})`,tone:"orange"};
  return{rank:1,label:`Prêt à boire (jusqu'en ${w.to})`,tone:"green"};
}

function suggest(wines,dish,year,occasion){
  const keys=[dish.name,...dish.keys].map(k=>words(k).join(" "));
  const noted=w=>String(w.pairings||"").split(";").some(p=>{const t=words(p).join(" ");return t&&keys.includes(t)});
  const list=wines.map(w=>{const n=noted(w);return{w,s:state(w,year),noted:n,i:n?0:dish.styles.indexOf(w.style)}}).filter(x=>x.i>=0&&x.s.rank<5);
  const price=x=>x.w.price;
  const occ=x=>{const p=price(x); if(!occasion)return 0; if(p===null)return 1;
    return occasion==="simple"?(p<=20?0:2):(p>=25?0:2)};
  const bad=x=>x.s.rank>=3?1:0; // jeune ou peut-être passé : seulement après les bouteilles prêtes
  list.sort((a,b)=>bad(a)-bad(b)||a.i-b.i||b.noted-a.noted||occ(a)-occ(b)||a.s.rank-b.s.rank||(b.w.rating??-1)-(a.w.rating??-1)||
    (occasion==="grande"?(price(b)??0)-(price(a)??0):0)||(b.w.to??0)-(a.w.to??0));
  const picks=list.slice(0,3);
  const alt=list.find(x=>x.i===1&&!bad(x));
  if(alt&&picks.length===3&&!picks.some(x=>x.i===1))picks[2]=alt;
  return picks;
}
