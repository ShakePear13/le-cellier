// Photo en grand : deux doigts, double appui ou boutons pour zoomer, un doigt pour se déplacer.
(()=>{
  const dialog=document.querySelector("#photo"), view=document.querySelector("#photoView"), img=view.querySelector("img");
  let zoom=1, base=0, tap=0, pinch=null;
  function setZoom(z,x=view.clientWidth/2,y=view.clientHeight/2){
    z=Math.min(6,Math.max(1,z));
    const px=(view.scrollLeft+x-img.offsetLeft)/zoom, py=(view.scrollTop+y-img.offsetTop)/zoom;
    zoom=z;img.style.width=base*z+"px";
    view.scrollLeft=px*z+img.offsetLeft-x;view.scrollTop=py*z+img.offsetTop-y;
  }
  function fit(){
    if(!img.naturalWidth||!dialog.open)return;
    base=Math.min(view.clientWidth/img.naturalWidth,view.clientHeight/img.naturalHeight)*img.naturalWidth;
    zoom=1;img.style.width=base+"px";view.scrollTo(0,0);
  }
  window.openPhoto=src=>{img.style.width="0";img.src=src;dialog.showModal();img.decode().then(fit,fit)};
  addEventListener("resize",fit);
  const point=(x,y)=>{const r=view.getBoundingClientRect();return[x-r.left,y-r.top]};
  const two=t=>({d:Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY),at:point((t[0].clientX+t[1].clientX)/2,(t[0].clientY+t[1].clientY)/2)});
  view.addEventListener("touchstart",e=>{if(e.touches.length===2){pinch={d:two(e.touches).d,z:zoom};tap=0}},{passive:true});
  view.addEventListener("touchmove",e=>{if(pinch&&e.touches.length===2){e.preventDefault();const t=two(e.touches);setZoom(pinch.z*t.d/pinch.d,...t.at)}},{passive:false});
  for(const n of ["touchend","touchcancel"])view.addEventListener(n,e=>{if(e.touches.length<2)pinch=null});
  view.addEventListener("click",e=>{const now=Date.now();if(now-tap<350){setZoom(zoom>1.01?1:3,...point(e.clientX,e.clientY));tap=0}else tap=now});
  document.querySelector("#zoomIn").onclick=()=>setZoom(zoom*1.5);
  document.querySelector("#zoomOut").onclick=()=>setZoom(zoom/1.5);
  document.querySelector("#closePhoto").onclick=()=>dialog.close();
})();
