'use strict';
const D=window.RUG_DATA,N=D.n,T=D.t,H=760;
const $=id=>document.getElementById(id);
function decode(s,Type){const a=Uint8Array.from(atob(s),v=>v.charCodeAt(0));return new Type(a.buffer)}
const p=decode(D.positions,Float64Array),speed=decode(D.speed,Float64Array),centroid=decode(D.centroid,Float64Array),az=decode(D.azimuth,Float64Array),radius=decode(D.radius,Float64Array),heading=decode(D.heading,Float64Array),group=decode(D.category,Uint8Array),diam=decode(D.diameter,Float64Array),pairs=decode(D.pairs,Uint16Array),baseOrder=decode(D.order,Uint16Array),lut=decode(D.lut,Uint8Array),levels=decode(D.levels,Uint8Array),contrastLevels=decode(D.contrastLevels,Uint8Array);
const names=['Norte','Leste','Sul','Oeste','Indefinida'];
const mod=(a,b)=>((a%b)+b)%b;
const rgbWords=new Uint32Array(5*256);
for(let q=0;q<rgbWords.length;q++){let k=q*3;rgbWords[q]=(255<<24)|(lut[k+2]<<16)|(lut[k+1]<<8)|lut[k]}
function hex(q,l){let k=(q*256+l)*3;return 'rgb('+lut[k]+','+lut[k+1]+','+lut[k+2]+')'}
let cut=0,t=0,selected=-1,playing=false,last=0,useContrast=false,deformed=true,wrapped=false;
let ringOrder=new Uint16Array(N*T),inverse=new Uint16Array(N*T),heights=new Uint16Array(T),tops=new Uint16Array(T);
let colors=new Uint32Array(N*T),scenePoints=[];
function level(a){return (useContrast?contrastLevels:levels)[a]}
function fishColor(a){return hex(group[a],level(a))}
function orderAll(){
  for(let f=0;f<T;f++){const base=f*N;let k=0;while(k<N&&az[base+baseOrder[base+k]]<cut)k++;for(let r=0;r<N;r++){let i=baseOrder[base+(k+r)%N];ringOrder[base+r]=i;inverse[base+i]=r}}
}
function renderRug(){
  const cv=$('rug'),ov=$('overlay'),hCanvas=wrapped?H*2:H;
  if(cv.height!==hCanvas){cv.height=hCanvas;ov.height=hCanvas}
  const ctx=cv.getContext('2d'),im=ctx.createImageData(T,hCanvas),words=new Uint32Array(im.data.buffer);
  words.fill(0xffffffff);
  for(let f=0;f<T;f++){
    const h=deformed?Math.max(N,Math.round(H*diam[f]/D.diameterMax)):H,top=Math.floor((hCanvas-h)/2);
    heights[f]=h;tops[f]=top;
    const base=f*N;
    for(let r=0;r<N;r++){let a=base+ringOrder[base+r];colors[base+r]=rgbWords[group[a]*256+level(a)]}
    let lo=wrapped?top-Math.floor(h/2):top,hi=wrapped?top+h+Math.ceil(h/2):top+h;
    for(let y=lo;y<hi;y++){const rank=mod(Math.floor((y-top)*N/h),N);words[y*T+f]=colors[base+rank]}
  }
  ctx.putImageData(im,0,0);draw();
}
function drawOverlay(){
  const cv=$('overlay'),ctx=cv.getContext('2d'),hc=cv.height;ctx.clearRect(0,0,T,hc);
  if(wrapped){
    for(let edge=0;edge<2;edge++){
      ctx.beginPath();
      for(let f=0;f<T;f++){let y=tops[f]+(edge?heights[f]:0);if(f===0)ctx.moveTo(f+.5,y);else ctx.lineTo(f+.5,y)}
      ctx.lineWidth=3;ctx.strokeStyle='rgba(255,255,255,.80)';ctx.stroke();ctx.lineWidth=1.1;ctx.strokeStyle='#253143';ctx.stroke();
    }
  }
  ctx.fillStyle='#101827aa';ctx.fillRect(t-1,tops[t],3,heights[t]);ctx.fillStyle='#ffffff';ctx.fillRect(t,tops[t],1,heights[t]);
  if(selected>=0){
    const h=heights[t],y=tops[t]+(inverse[t*N+selected]+.5)*h/N;ctx.strokeStyle='#172033';ctx.lineWidth=4;ctx.strokeRect(t-5,y-4,11,8);ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.strokeRect(t-5,y-4,11,8);
  }
}
function drawScene(){
  const cv=$('scene'),ctx=cv.getContext('2d'),w=cv.width,h=cv.height;ctx.clearRect(0,0,w,h);
  const margin=18,s=Math.min((w-margin*2)/1800,(h-margin*2)/1100),ox=(w-1800*s)/2,oy=(h-1100*s)/2;
  const pts=i=>{let k=(t*N+i)*2;return [ox+p[k]*s,oy+p[k+1]*s]};
  scenePoints=[];
  ctx.fillStyle='#f6f8fa';ctx.fillRect(ox,oy,1800*s,1100*s);ctx.strokeStyle='#e3e8ee';ctx.strokeRect(ox,oy,1800*s,1100*s);
  let a=pts(pairs[2*t]),b=pts(pairs[2*t+1]);
  ctx.strokeStyle='#4c627c';ctx.lineWidth=2;ctx.setLineDash([8,5]);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();ctx.setLineDash([]);
  for(let i=0;i<N;i++){
    const [x,y]=pts(i),k=t*N+i;scenePoints.push([x,y]);ctx.save();ctx.translate(x,y);ctx.fillStyle=fishColor(k);
    if(group[k]===4){ctx.rotate(Math.PI/4);ctx.fillRect(-4,-4,8,8)}
    else{ctx.rotate((heading[k]-90)*Math.PI/180);ctx.beginPath();ctx.moveTo(11,0);ctx.lineTo(-6,-4.5);ctx.lineTo(-3,0);ctx.lineTo(-6,4.5);ctx.closePath();ctx.fill()}
    ctx.restore();
    if(i===selected){ctx.strokeStyle='#111827';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,13,0,Math.PI*2);ctx.stroke()}
  }
  const cx=ox+centroid[2*t]*s,cy=oy+centroid[2*t+1]*s;ctx.strokeStyle='#101827';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(cx-9,cy);ctx.lineTo(cx+9,cy);ctx.moveTo(cx,cy-9);ctx.lineTo(cx,cy+9);ctx.stroke();
  if(selected>=0){const [x,y]=pts(selected);ctx.strokeStyle='#64748b';ctx.lineWidth=1;ctx.setLineDash([5,5]);ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(x,y);ctx.stroke();ctx.setLineDash([])}
}
function drawRing(){
 const cv=$('ring'),ctx=cv.getContext('2d'),cx=cv.width/2,cy=cv.height/2,R=128,ri=91;ctx.clearRect(0,0,cv.width,cv.height);
 for(let r=0;r<N;r++){const a=-Math.PI/2+r*2*Math.PI/N,b=-Math.PI/2+(r+1)*2*Math.PI/N,k=t*N+ringOrder[t*N+r];ctx.beginPath();ctx.arc(cx,cy,R,a,b+.001);ctx.arc(cx,cy,ri,b+.001,a,true);ctx.closePath();ctx.fillStyle=fishColor(k);ctx.fill();if(ringOrder[t*N+r]===selected){ctx.strokeStyle='#111827';ctx.lineWidth=2;ctx.stroke()}}
 ctx.strokeStyle='#111827';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(cx,cy-R-6);ctx.lineTo(cx,cy-ri+5);ctx.stroke();
 ctx.fillStyle='#263746';ctx.font='600 18px system-ui';ctx.textAlign='center';ctx.fillText('Corte '+cut+'°',cx,cy-4);
 ctx.fillStyle='#64748b';ctx.font='12px system-ui';ctx.fillText('ordem circular',cx,cy+15);
}
function draw(){
 $('time').value=t;$('frame').textContent=t+' → '+(t+1);$('diameter').textContent=diam[t].toFixed(1);$('centroid').textContent=centroid[2*t].toFixed(1)+', '+centroid[2*t+1].toFixed(1);
 if(selected>=0){let k=t*N+selected;$('fish').textContent=D.ids[selected];$('az').textContent=az[k].toFixed(1)+'°';$('heading').textContent=group[k]===4?'Indefinida':names[group[k]]+' · '+heading[k].toFixed(1)+'°';$('speed').textContent=speed[k].toFixed(2);$('radius').textContent=radius[k].toFixed(1)}
 drawScene();drawRing();drawOverlay();
}
function drawLegend(){
 const grid=$('legend');grid.innerHTML='';
 for(let g=0;g<5;g++){let label=document.createElement('span');label.textContent=names[g];let cells=document.createElement('div');cells.className='swatches';for(let l=0;l<=10;l++){let el=document.createElement('i');el.style.background=hex(g,Math.round(l*25.5));const s=useContrast?D.deciles[l]:D.speedMin+(D.speedMax-D.speedMin)*l/10;el.title=s.toFixed(2);cells.appendChild(el)}let range=document.createElement('span');range.textContent=g===0?D.speedMin.toFixed(2)+' – '+D.speedMax.toFixed(2):'';grid.append(label,cells,range)}
 $('speedRange').textContent=useContrast?'Decis globais':'L* linear';
}
let pending=false;
function queueRender(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;orderAll();renderRug()})}
$('time').oninput=e=>{t=Number(e.target.value);draw()};
$('seam').oninput=e=>{cut=Number(e.target.value);$('cutLabel').textContent=cut+'°';queueRender()};
$('scale').onchange=e=>{useContrast=e.target.value==='contrast';drawLegend();renderRug()};
$('deform').onchange=e=>{deformed=e.target.checked;renderRug()};
$('wrap').onchange=e=>{wrapped=e.target.checked;$('wrapNote').textContent=wrapped?'Faixa central entre linhas; as bordas são repetidas acima e abaixo.':'';renderRug()};
$('play').onclick=()=>{playing=!playing;$('play').textContent=playing?'⏸ Pausar':'▶ Reproduzir';last=0;if(playing)requestAnimationFrame(animate)};
function animate(now){if(!playing)return;if(!last||now-last>=40){t=(t+1)%T;draw();last=now}requestAnimationFrame(animate)}
$('rug').onclick=e=>{
 let r=e.target.getBoundingClientRect();let f=Math.max(0,Math.min(T-1,Math.floor((e.clientX-r.left)*T/r.width))),y=Math.floor((e.clientY-r.top)*$('rug').height/r.height),h=heights[f],top=tops[f];
 let lo=wrapped?top-Math.floor(h/2):top,hi=wrapped?top+h+Math.ceil(h/2):top+h;
 t=f;if(y>=lo&&y<hi){let rank=mod(Math.floor((y-top)*N/h),N);selected=ringOrder[f*N+rank]}draw()
};
function canvasPoint(e){let cv=e.target,r=cv.getBoundingClientRect(),ratio=Math.min(r.width/cv.width,r.height/cv.height);return [(e.clientX-r.left-(r.width-cv.width*ratio)/2)/ratio,(e.clientY-r.top-(r.height-cv.height*ratio)/2)/ratio]}
$('scene').onclick=e=>{let [x,y]=canvasPoint(e),best=Infinity;for(let i=0;i<N;i++){let d=Math.hypot(scenePoints[i][0]-x,scenePoints[i][1]-y);if(d<best){best=d;selected=i}}draw()};
$('ring').onclick=e=>{let [x,y]=canvasPoint(e),a=mod(Math.atan2(y-165,x-165)+Math.PI/2,2*Math.PI);selected=ringOrder[t*N+Math.floor(a*N/(2*Math.PI))];draw()};
$('status').textContent=N+' peixes · '+T.toLocaleString('pt-BR')+' intervalos';
drawLegend();orderAll();renderRug();
window.rugDiagnostics=()=>({frame:t,cut,ordered:[...ringOrder.slice(t*N,(t+1)*N)],diameter:diam[t],height:heights[t],top:tops[t],n:N,t:T,selected,wrapped,deformed,useContrast});
