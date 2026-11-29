// Mouvements (bue, ajout, déplacement, modification) : gardés sur l'appareil puis envoyés à la feuille Google.
const store={
  mem:{},
  get(k){try{return localStorage.getItem(k)??this.mem[k]??null}catch{return this.mem[k]??null}},
  set(k,v){this.mem[k]=v;try{localStorage.setItem(k,v);return true}catch{return false}},
  del(k){delete this.mem[k];try{localStorage.removeItem(k)}catch{}}
};
const read=(k,d)=>{try{return JSON.parse(store.get(k))??d}catch{return d}};
const write=(k,v)=>store.set(k,JSON.stringify(v));
const localOps=()=>read("cellier-journal",{});
const saveOps=o=>write("cellier-journal",o);
const link=()=>read("cellier-lien",null);
const cache=()=>read("cellier-cache",null);
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const ordered=ops=>Object.values(ops).sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));

function history(){
  let h=read("cellier-history",null);
  if(h)return h;
  // Reprise des gestes enregistrés par la version précédente.
  h=[];const list=ordered(localOps()), off=new Set(list.filter(o=>o.type==="cancel").map(o=>o.target));
  for(const o of list){if(o.type==="cancel")continue;let b=h.find(x=>x.batch===o.batch);if(!b)h.push(b={batch:o.batch,label:o.label,at:o.at,ops:[],undone:off.has(o.batch)});b.ops.push(o)}
  write("cellier-history",h);return h;
}
// Enregistre un geste (plusieurs opérations liées partagent le même lot, annulable d'un coup).
function record(list,label){
  const h=history(), ops=localOps(), batch=newId(), now=Date.now();
  const made=list.map((o,i)=>({...o,id:batch+"-"+i,batch,label,at:now+i}));
  made.forEach(o=>ops[o.id]=o);saveOps(ops);
  if(made[0].type==="cancel"){const b=h.find(x=>x.batch===made[0].target);if(b)b.undone=true}
  else h.push({batch,label,at:now,ops:made,undone:false});
  write("cellier-history",h.slice(-40));return batch;
}

// Mêmes règles que le script Google.
function applyOne(map,op){
  if(op.type==="add"){if(map.has(op.wine.id))return false;map.set(op.wine.id,{...op.wine,qty:op.qty,slots:[...op.slots]});return true}
  const w=map.get(op.wine);if(!w)return false;
  if(op.type==="more"){w.qty+=op.qty;w.slots=w.slots.concat(op.slots);return true}
  if(op.type==="drink"){
    if(w.qty<=0)return false;
    if(op.slot){const i=w.slots.indexOf(op.slot);if(i<0)return false;w.slots.splice(i,1);op.freed=op.slot}
    else if(w.qty<=w.slots.length)op.freed=w.slots.pop();
    w.qty--;return true;
  }
  if(op.type==="move"){const i=w.slots.indexOf(op.from);if(i<0)return false;w.slots[i]=op.to;return true}
  if(op.type==="edit"){Object.assign(w,op.set,op.set.slots?{slots:[...op.set.slots]}:{});return true}
  return false;
}
function revertOne(map,op){
  if(op.type==="add"){map.delete(op.wine.id);return}
  const w=map.get(op.wine);if(!w)return;
  if(op.type==="more"){w.qty=Math.max(0,w.qty-op.qty);w.slots=w.slots.filter(s=>!op.slots.includes(s))}
  else if(op.type==="drink"){w.qty++;if(op.freed&&!w.slots.includes(op.freed))w.slots.push(op.freed)}
  else if(op.type==="move"){const i=w.slots.indexOf(op.to);if(i>=0)w.slots[i]=op.from}
  else if(op.type==="edit")Object.assign(w,op.prev,op.prev.slots?{slots:[...op.prev.slots]}:{});
}
// Cave de départ + gestes pas encore reçus par la feuille.
function applyOps(wines,ops){
  const map=new Map(wines.map(w=>[w.id,{...w,slots:[...w.slots]}])), done=new Map();
  for(const o of ordered(ops)){
    if(o.type==="cancel"){
      // Geste en attente : on annule ce qui a été appliqué ; déjà envoyé : on s'appuie sur l'historique.
      const list=done.get(o.target)||(history().find(b=>b.batch===o.target)?.ops||[]).filter(x=>!ops[x.id]);
      [...list].reverse().forEach(x=>revertOne(map,x));done.delete(o.target);continue;
    }
    const copy={...o};if(applyOne(map,copy)){if(!done.has(o.batch))done.set(o.batch,[]);done.get(o.batch).push(copy)}
  }
  return [...map.values()].filter(w=>w.qty>0).map(w=>({...w,place:describePlaces(w.slots).map(p=>p.text).join(" ; ")}));
}

async function call(l,body){
  const ctl=new AbortController(), t=setTimeout(()=>ctl.abort(),45000);
  try{
    const r=await fetch(l.url,{method:"POST",body:JSON.stringify({code:l.code,...body}),signal:ctl.signal,cache:"no-store"});
    if(!r.ok)return{ok:false,error:"adresse"};
    try{return await r.json()}catch{return{ok:false,error:"adresse"}}
  }finally{clearTimeout(t)}
}
let running=null;
function sync(initial){return running||(running=doSync(initial).finally(()=>running=null))}
async function doSync(initial){
  const l=link();if(!l)return{state:"local"};
  try{
    for(let pass=0;pass<5;pass++){
      const sent=ordered(localOps());
      let res=await call(l,{ops:sent});
      if(res.ok&&res.empty)res=await call(l,{ops:sent,init:initial});
      if(!res.ok)return{state:res.error||"script"};
      if(!res.wines)return{state:"script"};
      if(link()?.url!==l.url)return{state:"local"};
      write("cellier-cache",{wines:res.wines,url:res.url});
      const ops=localOps();sent.forEach(o=>delete ops[o.id]);saveOps(ops);
      if(!Object.keys(ops).length)break;
    }
    return{state:"ok"};
  }catch{return{state:"offline"}}
}
