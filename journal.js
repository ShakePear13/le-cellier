// Journal des mouvements (bue, ajout, déplacement) : appliqué par-dessus l'Excel, partagé via GitHub si un jeton est saisi.
const REPO="ShakePear13/le-cellier", API=`https://api.github.com/repos/${REPO}/contents/mouvements.json`;
const store={
  mem:{},
  get(k){try{return localStorage.getItem(k)??this.mem[k]??null}catch{return this.mem[k]??null}},
  set(k,v){this.mem[k]=v;try{localStorage.setItem(k,v);return true}catch{return false}},
  del(k){delete this.mem[k];try{localStorage.removeItem(k)}catch{}}
};
const localOps=()=>{try{return JSON.parse(store.get("cellier-journal"))||{}}catch{return{}}};
const saveOps=o=>store.set("cellier-journal",JSON.stringify(o));
const token=()=>store.get("cellier-token")||"";
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);

// Enregistre un geste (plusieurs opérations liées partagent le même lot, annulable d'un coup).
function record(list,label){
  const ops=localOps(), batch=newId(), now=Date.now();
  list.forEach((o,i)=>{const id=batch+"-"+i;ops[id]={...o,id,batch,label,at:now+i,pending:true}});
  saveOps(ops);return batch;
}
function mergeRemote(remote){
  const ops=localOps();
  for(const o of remote)if(o&&o.id)ops[o.id]={...o,pending:false};
  saveOps(ops);
}
function forget(integrated){const ops=localOps();let n=0;for(const id of Object.keys(ops))if(integrated.has(id)){delete ops[id];n++}if(n)saveOps(ops)}

function applyOps(wines,ops){
  const list=Object.values(ops).sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
  const cancelled=new Set(list.filter(o=>o.type==="cancel").map(o=>o.target));
  const all=wines.map(w=>({...w,slots:[...w.slots]})), find=id=>all.find(w=>w.id===id);
  for(const o of list){
    if(o.type==="cancel"||cancelled.has(o.batch))continue;
    if(o.type==="add"){if(!find(o.wine.id))all.push({...o.wine,qty:o.qty,slots:[...o.slots]});continue}
    const w=find(o.wine); if(!w)continue;
    if(o.type==="more"){w.qty+=o.qty;w.slots.push(...o.slots)}
    else if(o.type==="drink"&&w.qty>0){
      if(o.slot){const i=w.slots.indexOf(o.slot);if(i<0)continue;w.slots.splice(i,1)}
      else if(w.qty<=w.slots.length)w.slots.pop();
      w.qty--;
    }else if(o.type==="move"){const i=w.slots.indexOf(o.from);if(i>=0)w.slots[i]=o.to}
  }
  return all.filter(w=>w.qty>0).map(w=>({...w,place:describePlaces(w.slots).map(p=>p.text).join(" ; ")}));
}

const b64=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const unb64=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,"")),c=>c.charCodeAt(0)));
async function gh(url,opt={}){
  return fetch(url,{...opt,cache:"no-store",headers:{Accept:"application/vnd.github+json",Authorization:"Bearer "+token(),...(opt.headers||{})}});
}
let running=null;
function sync(){return running||(running=doSync().finally(()=>running=null))}
async function doSync(){
  if(!token()){
    try{const r=await fetch("mouvements.json",{cache:"no-cache"});if(r.ok)mergeRemote((await r.json()).ops||[])}catch{}
    return{state:"local"};
  }
  try{
    for(let essai=0;essai<3;essai++){
      const r=await gh(API+"?ref=main");
      if(r.status===401||r.status===403)return{state:"refused"};
      if(!r.ok&&r.status!==404)return{state:"error"};
      const file=r.ok?await r.json():null;
      const remote=file?JSON.parse(unb64(file.content)).ops||[]:[];
      const known=new Set(remote.map(o=>o.id));
      mergeRemote(remote);
      const waiting=Object.values(localOps()).filter(o=>o.pending&&!known.has(o.id));
      if(!waiting.length)return{state:"ok"};
      const ops=[...remote,...waiting.map(({pending,...o})=>o)];
      const put=await gh(API,{method:"PUT",body:JSON.stringify({message:"Mouvement de cave : "+waiting[waiting.length-1].label,branch:"main",sha:file?.sha,content:b64(JSON.stringify({ops},null,1))})});
      if(put.ok){mergeRemote(ops);return{state:"ok"}}
      if(put.status===401||put.status===403||put.status===404)return{state:"refused"};
      if(put.status!==409&&put.status!==422)return{state:"error"};
    }
    return{state:"error"};
  }catch{return{state:"offline"}}
}
