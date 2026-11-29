// Interprétation du texte lu sur une étiquette, et proposition de rangement. Règles simples, sans IA.
const APPELLATIONS=(()=>{
  const out=[], add=(region,color,style,grape,names,generic)=>names.split(";").forEach(n=>out.push({name:n,region,color,style,grape,generic:!!generic}));
  const BX="Assemblage bordelais (selon appellation)",R="Rouge",B="Blanc";
  add("Bordeaux",R,"Rouge puissant",BX,"Pauillac;Margaux;Saint-Julien;Saint-Estèphe;Pomerol;Saint-Émilion Grand Cru;Moulis-en-Médoc;Listrac-Médoc");
  add("Bordeaux",R,"Rouge moyen",BX,"Haut-Médoc;Médoc;Saint-Émilion;Lalande-de-Pomerol;Montagne Saint-Émilion;Lussac Saint-Émilion;Puisseguin Saint-Émilion;Fronsac;Canon-Fronsac;Côtes de Bourg;Blaye Côtes de Bordeaux;Castillon Côtes de Bordeaux;Sainte-Foy Côtes de Bordeaux;Graves de Vayres;Bordeaux Supérieur");
  add("Bordeaux","","","","Pessac-Léognan;Graves;Bordeaux",true);
  add("Bourgogne",R,"Rouge léger","Pinot noir (selon appellation)","Gevrey-Chambertin;Nuits-Saint-Georges;Volnay;Pommard;Vosne-Romanée;Chambolle-Musigny;Bourgogne Hautes-Côtes de Nuits;Bourgogne Hautes-Côtes de Beaune");
  add("Bourgogne",B,"Blanc sec","Chardonnay (selon appellation)","Chablis;Meursault;Puligny-Montrachet;Pouilly-Fuissé;Saint-Véran;Mâcon-Villages");
  add("Bourgogne","","","","Chassagne-Montrachet;Mercurey;Givry;Rully;Beaune;Santenay;Saint-Aubin;Marsannay;Mâcon;Bourgogne",true);
  add("Beaujolais",R,"Rouge léger","Gamay (selon appellation)","Brouilly;Côte de Brouilly;Chénas;Chiroubles;Fleurie;Juliénas;Morgon;Moulin-à-Vent;Régnié;Saint-Amour;Beaujolais-Villages;Beaujolais");
  add("Rhône",R,"Rouge puissant","Syrah principalement (selon appellation)","Côte-Rôtie;Cornas");
  add("Rhône",R,"Rouge puissant","Assemblage rhodanien (selon appellation)","Gigondas;Vacqueyras;Rasteau");
  add("Rhône","","","","Châteauneuf-du-Pape;Crozes-Hermitage;Hermitage;Saint-Joseph;Lirac;Côtes du Rhône Villages;Côtes du Rhône;Ventoux;Luberon",true);
  add("Loire",B,"Blanc sec","Sauvignon blanc (selon appellation)","Pouilly-Fumé;Quincy;Menetou-Salon");
  add("Loire",B,"Blanc sec","","Muscadet;Savennières;Vouvray;Montlouis");
  add("Loire",R,"Rouge moyen","Cabernet franc principalement (selon appellation)","Chinon;Bourgueil;Saint-Nicolas-de-Bourgueil;Saumur-Champigny;Anjou Villages Brissac");
  add("Loire","","","","Sancerre;Anjou;Saumur;Touraine",true);
  add("Languedoc",B,"Blanc sec","Piquepoul (selon appellation)","Picpoul de Pinet");
  add("Languedoc",R,"Rouge puissant","","Corbières;Minervois;Fitou;Saint-Chinian;Faugères;Pic Saint-Loup");
  add("Languedoc","","","","Languedoc;Pays d'Oc",true);
  add("Roussillon",R,"Rouge puissant","","Côtes du Roussillon Villages;Collioure");
  add("Roussillon","","","","Côtes du Roussillon",true);
  add("Sud-Ouest",R,"Rouge puissant","","Cahors;Madiran");
  add("Sud-Ouest","","","","Gaillac;Fronton;Bergerac;Comté Tolosan;Côtes de Gascogne",true);
  add("Champagne","Effervescent","Effervescent","","Champagne");
  add("Alsace",B,"Blanc sec","","Alsace Riesling;Alsace Pinot Gris;Alsace Gewurztraminer");
  add("Alsace","","","","Alsace",true);
  add("Provence","","","","Côtes de Provence;Bandol",true);
  add("Espagne",R,"Rouge moyen","Tempranillo principalement (selon appellation)","Rioja");
  return out;
})();

function distance(a,b){
  let p=Array.from({length:b.length+1},(_,j)=>j);
  for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}
  return p[b.length];
}
// Tolère une ou deux lettres mal lues dans les noms assez longs.
function findAppellation(text){
  const w=norm(text).split(" "); let best=null,score=0;
  for(const a of APPELLATIONS){
    const n=norm(a.name), size=n.split(" ").length, tol=n.length>=12?2:n.length>=7?1:0;
    for(let i=0;i+size<=w.length;i++){
      const d=distance(w.slice(i,i+size).join(" "),n); if(d>tol)continue;
      const s=n.length-d*2+(a.name==="Bordeaux"||a.name==="Bourgogne"?0:20);
      if(s>score){best=a;score=s}
    }
  }
  return best;
}

// Ne remplit que ce qui est reconnu : un champ douteux reste vide.
function parseLabel(text,year){
  const lines=String(text).split(/\n+/).map(l=>l.replace(/[|_~«»“”"*•<>=\[\]{}]+/g," ").replace(/\s+/g," ").trim()).filter(l=>(l.match(/[\p{L}\d]/gu)||[]).length>=3);
  const out={name:"",cuvee:"",appellation:"",region:"",color:"",year:"",style:"",grape:""};
  const a=findAppellation(lines.join(" "));
  if(a)Object.assign(out,{appellation:a.name,region:a.region,color:a.color,style:a.style,grape:a.grape});
  const years=new Map();
  for(const l of lines){
    if(/depuis|since|fond[ée]|établi|maison fond|©/i.test(l))continue;
    for(const m of l.match(/(?<!\d)(19[5-9]\d|20\d\d)(?!\d)/g)||[])if(+m<=year)years.set(m,(years.get(m)||false)||l===m);
  }
  const alone=[...years].filter(([,s])=>s);
  if(years.size===1)out.year=[...years.keys()][0];else if(alone.length===1)out.year=alone[0][0];
  const i=lines.findIndex(l=>/(^|\s)(ch[âa]teau|domaine|clos|mas|vignobles?|cave)(\s|$)/i.test(l));
  if(i>=0){
    let n=lines[i].slice(lines[i].search(/(ch[âa]teau|domaine|clos|mas|vignobles?|cave)(\s|$)/i));
    if(n.split(" ").length===1&&lines[i+1])n+=" "+lines[i+1];
    out.name=n===n.toUpperCase()?n.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu,(m,s,c)=>s+c.toUpperCase()):n;
  }
  out.cuvee=lines.find(l=>/cuv[ée]e|vieilles vignes/i.test(l))||"";
  const t=" "+norm(lines.join(" "))+" ";
  const said=/ (champagne|cremant|brut) /.test(t)?"Effervescent":/ vin blanc | blanc sec /.test(t)?"Blanc":/ vin rouge /.test(t)?"Rouge":/ rose /.test(t)&&/ vin /.test(t)?"Rosé":"";
  if(said&&said!==out.color){out.color=said;out.style=said==="Blanc"?"Blanc sec":said==="Effervescent"?"Effervescent":"";out.grape=""}
  return out;
}

// Zones reprises du plan de l'Excel.
const span=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
const ZONES={bxl:{c:1,rows:[1,2]},bxm:{c:1,rows:[3,4]},so:{c:1,rows:span(6,10)},rho:{c:2,rows:[1]},esp:{c:2,rows:[1]},bou:{c:2,rows:[2]},
  bea:{c:2,rows:[3,4]},loi:{c:2,rows:[4,5]},bla:{c:2,rows:[7,8]},aut:{c:2,rows:[9,10]},cha:{c:3,rows:span(1,10)}};
const garde=w=>w.from&&w.to?w.to-w.from:0;
const zoneOf=w=>{const f=family(w,3);return f==="bxm"&&garde(w)>=8?"bxl":f};
const group=f=>f==="bxl"||f==="bxm"?"bx":f;

// Retourne les places des nouvelles bouteilles et les déplacements nécessaires.
function planPlacement(wines,wine,qty){
  const occ=new Map(); for(const w of wines)for(const s of w.slots)occ.set(s,w);
  const z=zoneOf(wine), zone=ZONES[z], slots=[], moves=[], taken=new Set();
  const keys=(c,rows)=>rows.flatMap(r=>span(1,5).map(k=>`${c}-${r}-${k}`));
  const free=(c,rows)=>keys(c,rows).find(k=>!occ.has(k));
  const allowed=(c,r)=>Object.entries(ZONES).filter(([,v])=>v.c===c&&v.rows.includes(r)).map(([f])=>group(f));
  for(let n=0;n<qty;n++){
    let spot=free(zone.c,zone.rows), note="";
    if(!spot){
      // 1) une bouteille d'une autre famille occupe la zone ; 2) un Bordeaux de garde plus courte occupe les rangées de longue garde.
      const candidates=keys(zone.c,zone.rows).filter(k=>occ.has(k)&&!taken.has(k)).map(k=>({k,w:occ.get(k),r:+k.split("-")[1]}));
      let out=candidates.find(x=>!allowed(zone.c,x.r).includes(group(zoneOf(x.w))));
      if(!out&&z==="bxl")out=candidates.filter(x=>group(zoneOf(x.w))==="bx"&&garde(x.w)<garde(wine)).sort((a,b)=>garde(a.w)-garde(b.w))[0];
      if(out){
        const home=ZONES[zoneOf(out.w)]===ZONES.bxl?ZONES.bxm:ZONES[zoneOf(out.w)], to=free(home.c,home.rows);
        if(to){moves.push({wine:out.w,from:out.k,to});occ.set(to,out.w);occ.delete(out.k);spot=out.k}
      }
    }
    if(!spot&&z==="bxl")spot=free(1,ZONES.bxm.rows);
    if(!spot){
      const near=span(1,10).sort((a,b)=>Math.min(...zone.rows.map(r=>Math.abs(r-a)))-Math.min(...zone.rows.map(r=>Math.abs(r-b))));
      spot=free(zone.c,near)||free(1,span(1,10))||free(2,span(1,10))||free(3,span(1,10));
      if(spot)note="hors de sa zone habituelle (zone pleine)";
    }
    if(!spot){slots.push({key:null,note:"plus de place libre"});continue}
    occ.set(spot,wine);taken.add(spot);slots.push({key:spot,note});
  }
  return{slots,moves,free:keys(1,span(1,10)).concat(keys(2,span(1,10)),keys(3,span(1,10))).filter(k=>!wines.some(w=>w.slots.includes(k))&&!moves.some(m=>m.to===k))};
}
