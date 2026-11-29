// Onglet « Ajouter » : photos, lecture sur l'appareil, formulaire, rangement.
let worker=null, workerReady=null, photos=0;
const status=t=>$("#ocrStatus").textContent=t;
function loadScript(src){return new Promise((ok,ko)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=()=>{s.remove();ko(new Error("chargement"))};document.head.append(s)})}
function reader(){
  return workerReady||(workerReady=(async()=>{
    if(!window.Tesseract)await loadScript("ocr/tesseract.min.js");
    const base=new URL("ocr/",location.href).href;
    worker=await Tesseract.createWorker("fra",1,{workerPath:base+"worker.min.js",corePath:base,langPath:base,workerBlobURL:false,cacheMethod:"none",
      logger:m=>{if(m.status==="recognizing text")status(`Lecture en cours… ${Math.round(m.progress*100)} %`)}});
    await worker.setParameters({tessedit_pageseg_mode:"11"});
    return worker;
  })().catch(e=>{workerReady=null;throw e}));
}
async function prepare(file){
  const url=URL.createObjectURL(file), img=new Image(); img.src=url;
  try{await img.decode()}finally{URL.revokeObjectURL(url)}
  const f=Math.min(1,1800/Math.max(img.width,img.height)), c=document.createElement("canvas");
  c.width=Math.round(img.width*f);c.height=Math.round(img.height*f);
  const x=c.getContext("2d");x.drawImage(img,0,0,c.width,c.height);
  const d=x.getImageData(0,0,c.width,c.height), p=d.data; let sum=0;
  for(let i=0;i<p.length;i+=4){const g=.3*p[i]+.59*p[i+1]+.11*p[i+2];p[i]=g;sum+=g}
  const dark=sum/(p.length/4)<100; // texte clair sur fond sombre : on inverse
  for(let i=0;i<p.length;i+=4){const g=Math.max(0,Math.min(255,((dark?255-p[i]:p[i])-128)*1.25+128));p[i]=p[i+1]=p[i+2]=g}
  x.putImageData(d,0,0);return c;
}

const FIELDS=["name","cuvee","appellation","region","color","year","style","grape","qty","price","rating","from","to","notes"];
const field=n=>$("#f_"+n);
let restock=null;
function resetForm(){
  FIELDS.forEach(n=>field(n).value=n==="qty"?"1":"");restock=null;$("#plan").replaceChildren();$("#same").replaceChildren();
}
function fill(v){for(const n of FIELDS)if(v[n]!==undefined&&v[n]!==null&&v[n]!==""){const e=field(n);if(e.tagName==="SELECT"&&![...e.options].some(o=>o.value===String(v[n])))e.add(new Option(v[n],v[n]));e.value=v[n]}markEmpty()}
function markEmpty(){FIELDS.forEach(n=>field(n).classList.toggle("todo",!field(n).value&&["name","appellation","region","color","year","style"].includes(n)))}
// Bouteilles de la cave qui ressemblent à ce qui a été lu.
function suggestSame(text){
  const t=" "+norm(text)+" ", skip=new Set("chateau domaine cuvee grand vin vins les des cave vignoble vignobles famille maison appellation controlee bordeaux bourgogne".split(" "));
  const found=data.wines.map(w=>{const k=norm(w.name+" "+w.cuvee).split(" ").filter(x=>x.length>3&&!skip.has(x));const n=k.filter(x=>t.includes(" "+x+" ")).length;return{w,n,s:n+(w.year&&t.includes(" "+w.year+" ")?.5:0)}})
    .filter(x=>x.n).sort((a,b)=>b.s-a.s).slice(0,3);
  const box=$("#same");box.replaceChildren();
  if(!found.length)return;
  box.append(el("p","muted","Déjà dans ta cave ? Touche la bouteille si c'est la même."));
  for(const {w} of found){
    const b=el("button","chip",[w.name,w.cuvee,w.year].filter(Boolean).join(" · "));b.type="button";
    b.onclick=()=>{resetForm();fill({...w,qty:1});restock=w.id;FIELDS.forEach(n=>field(n).disabled=n!=="qty");box.replaceChildren(el("p","msg",`Ajout d'exemplaires de ${w.name} ${w.year}. Indique la quantité.`));
      const c=el("button","link","Non, c'est une autre bouteille");c.type="button";c.onclick=()=>{lock(false);resetForm();markEmpty()};box.append(c)};
    box.append(b);
  }
}
const lock=v=>FIELDS.forEach(n=>field(n).disabled=v);
function openForm(){$("#addForm").hidden=false}

async function readPhotos(files){
  if(!files.length||!data)return;
  lock(false);resetForm();openForm();$("#thumbs").replaceChildren();$("#raw").textContent="";$("#rawBox").hidden=true;
  for(const f of files){const i=new Image();i.src=URL.createObjectURL(f);i.onload=()=>URL.revokeObjectURL(i.src);i.alt="Photo de l'étiquette";$("#thumbs").append(i)}
  const run=++photos; $("#addForm").classList.add("busy");
  try{
    status("Préparation de la lecture (plus long la première fois)…");
    const w=await reader(); let text="";
    for(const f of files)text+=(await w.recognize(await prepare(f))).data.text+"\n";
    if(run!==photos)return;
    const found=parseLabel(text,year);fill(found);suggestSame(text);
    $("#raw").textContent=text.trim()||"(aucun texte)";$("#rawBox").hidden=false;
    const n=["name","appellation","year"].filter(k=>found[k]).length;
    status(n?"Lecture terminée. Vérifie les champs et complète ceux encadrés.":"Étiquette peu lisible : complète les champs, ou reprends la photo de face et bien éclairée.");
  }catch{status("La lecture a échoué (internet est nécessaire la première fois). Tu peux saisir les champs à la main.")}
  finally{$("#addForm").classList.remove("busy");markEmpty()}
}

function formWine(){
  const v=Object.fromEntries(FIELDS.map(n=>[n,field(n).value.trim()]));
  const num=s=>s===""?null:(n=>Number.isFinite(n)&&n>=0?n:null)(+s.replace(",","."));
  return{qty:Math.round(num(v.qty)||0),wine:{id:"n"+newId(),name:v.name,cuvee:v.cuvee,appellation:v.appellation,region:v.region,color:v.color||"À confirmer",year:v.year,
    style:v.style||"À confirmer",grape:v.grape,price:num(v.price),rating:num(v.rating),from:num(v.from),to:num(v.to),peak:"",notes:v.notes,story:"",short:""}};
}
const where=k=>{const [c,r,n]=k.split("-");return `Casier ${c}, rangée ${r}, col. ${n}`};
function showPlan(){
  const {qty,wine}=formWine(), box=$("#plan");box.replaceChildren();
  const problem=!restock&&!wine.name&&!wine.appellation?"Indique au moins le nom ou l'appellation.":qty<1||qty>60?"Indique une quantité entre 1 et 60.":
    (wine.from===null)!==(wine.to===null)||wine.from>wine.to?"Pour la garde, remplis les deux années, dans l'ordre (ou aucune).":"";
  if(problem){box.append(el("p","msg",problem));return}
  if(!wine.name)wine.name=wine.appellation;
  const target=restock?data.wines.find(w=>w.id===restock):wine, plan=planPlacement(data.wines,target,qty);
  box.append(el("h2",null,"Rangement proposé"));
  if(plan.moves.length){box.append(el("p","reason","À déplacer d'abord :"));const ul=el("ul","moves");plan.moves.forEach(m=>ul.append(el("li",null,`${m.wine.name} ${m.wine.year} : ${where(m.from)} → ${where(m.to)}`)));box.append(ul)}
  else box.append(el("p",null,"Aucune bouteille à déplacer."));
  const selects=plan.slots.map((s,i)=>{
    const l=el("label",null,`Bouteille ${i+1}${s.note?" : "+s.note:""}`), sel=el("select");
    const options=[...new Set([s.key,...plan.free].filter(Boolean))];
    options.forEach(k=>sel.add(new Option(where(k),k)));sel.add(new Option("Sans emplacement",""));sel.value=s.key||"";l.append(sel);box.append(l);return sel;
  });
  const ok=el("button","primary","Valider et ajouter à la cave");ok.type="button";
  ok.onclick=()=>{
    const chosen=selects.map(s=>s.value).filter(Boolean);
    if(new Set(chosen).size!==chosen.length){status("Deux bouteilles ont la même place : change l'une des deux.");$("#ocrStatus").scrollIntoView();return}
    ok.disabled=true;
    // Un déplacement n'est conservé que si la place libérée est réellement utilisée.
    const moves=plan.moves.filter(m=>chosen.includes(m.from)).map(m=>({type:"move",wine:m.wine.id,from:m.from,to:m.to}));
    const add=restock?{type:"more",wine:restock,qty,slots:chosen}:{type:"add",wine,qty,slots:chosen};
    const batch=record([...moves,add],`Ajout de ${qty} × ${target.name} ${target.year}`.trim());
    lock(false);resetForm();$("#addForm").hidden=true;$("#thumbs").replaceChildren();status("");
    changed(`Ajouté : ${target.name}. ${chosen.length?where(chosen[0])+(chosen.length>1?" et suivantes":""):"Sans emplacement"}.`,batch);
  };
  box.append(ok);ok.scrollIntoView({behavior:"smooth",block:"nearest"});
}
$("#camera").onchange=$("#gallery").onchange=e=>{readPhotos([...e.target.files]);e.target.value=""};
$("#manual").onclick=()=>{photos++;lock(false);resetForm();openForm();$("#thumbs").replaceChildren();$("#rawBox").hidden=true;status("");markEmpty()};
$("#addForm").onsubmit=e=>{e.preventDefault();showPlan()};
$("#addForm").oninput=e=>{if(!e.target.closest("#plan")){$("#plan").replaceChildren();markEmpty()}};
field("appellation").onchange=()=>{const a=APPELLATIONS.find(x=>norm(x.name)===norm(field("appellation").value));if(a){const empty=Object.fromEntries(Object.entries({region:a.region,color:a.color,style:a.style,grape:a.grape}).filter(([k])=>!field(k).value));fill(empty)}};
APPELLATIONS.forEach(a=>$("#appList").append(new Option(a.name)));
