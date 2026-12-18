/** Read the original numeric CSV. Frame and ID are mapped to dense indices. */
function parseCSV(text) {
  const lines=text.trim().split(/\r?\n/), keys=lines.shift().replace(/^\uFEFF/,'').split(',');
  const cols=['frame','id','x','y','speed'].map(k=>keys.indexOf(k));
  if(cols.some(i=>i<0)) throw Error('CSV deve conter frame,id,x,y,speed.');
  const rows=lines.filter(l=>l.trim()).map(l=>{const a=l.split(',');return cols.map(i=>Number(a[i]));});
  if(!rows.length||rows.some(a=>a.some(x=>!Number.isFinite(x)))) throw Error('CSV vazio ou com valores inválidos.');
  const frames=[...new Set(rows.map(a=>a[0]))].sort((a,b)=>a-b), ids=[...new Set(rows.map(a=>a[1]))].sort((a,b)=>a-b), N=ids.length,T=frames.length;
  if(N>256) throw Error('Esta versão suporta até 256 indivíduos.');
  if(frames.some((f,i)=>f!==i)) throw Error('Frames devem ser consecutivos e iniciar em zero.');
  const ii=new Map(ids.map((id,i)=>[id,i])), x=new Float64Array(N*T),y=new Float64Array(N*T),speed=new Float64Array(N*T), seen=new Uint8Array(N*T),cx=new Float64Array(T),cy=new Float64Array(T);
  let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity,vmin=Infinity,vmax=-Infinity;
  for(const [t,id,a,b,v] of rows){const p=t*N+ii.get(id);if(seen[p])throw Error('ID duplicado no frame '+t);seen[p]=1;x[p]=a;y[p]=b;speed[p]=v; xmin=Math.min(xmin,a);xmax=Math.max(xmax,a);ymin=Math.min(ymin,b);ymax=Math.max(ymax,b);vmin=Math.min(vmin,v);vmax=Math.max(vmax,v);}
  if(seen.some(v=>!v))throw Error('O protótipo requer os mesmos indivíduos em todos os frames.');
  for(let t=0;t<T;t++){for(let i=0;i<N;i++){cx[t]+=x[t*N+i];cy[t]+=y[t*N+i]}cx[t]/=N;cy[t]/=N;}
  return {N,T,ids,x,y,speed,cx,cy,fixed:[(xmin+xmax)/2,(ymin+ymax)/2],bounds:[xmin,xmax,ymin,ymax],vmin,vmax,fps:25};
}
async function loadData(){
  if(typeof window.CIRCULAR_RUG_CSV !== 'string') throw Error('Arquivo data/fishdata.js não carregado. Confira se o ZIP foi extraído por completo.');
  if(!Array.isArray(window.CIRCULAR_RUG_PALETTE)) throw Error('Paleta de cores não carregada.');
  const D=parseCSV(window.CIRCULAR_RUG_CSV); D.palette=window.CIRCULAR_RUG_PALETTE; return D;
}

/** Uniform temporal sampling; keep measured spatial coordinates and original IDs.
 * For computed speed, use distance between consecutive sampled positions divided
 * by their actual elapsed time in seconds. The final sample uses the prior
 * interval's speed (explicitly marked as retained in the interface).
 */
const SAMPLE_STEPS=[1,5,7,10,13,15,20];
function sampleFrames(raw,step=1,mode='computed',reference=null){
 if(!SAMPLE_STEPS.includes(step))throw Error('Intervalo de amostragem inválido');
 if(mode==='original'&&step!==1)throw Error('Velocidade original só disponível sem amostragem');
 const {N,T:rawT}=raw,sourceFrames=Uint16Array.from({length:Math.ceil(rawT/step)},(_,i)=>i*step),T=sourceFrames.length;
 const x=new Float64Array(N*T),y=new Float64Array(N*T),speed=new Float64Array(N*T),cx=new Float64Array(T),cy=new Float64Array(T);
 let vmin=Infinity,vmax=-Infinity;
 for(let t=0;t<T;t++){
   const f=sourceFrames[t];x.set(raw.x.subarray(f*N,(f+1)*N),t*N);y.set(raw.y.subarray(f*N,(f+1)*N),t*N);cx[t]=raw.cx[f];cy[t]=raw.cy[f];
   for(let i=0;i<N;i++){
     const p=t*N+i;let v;
     if(mode==='original')v=raw.speed[f*N+i];
     else if(t<T-1){const f2=sourceFrames[t+1],a=f*N+i,b=f2*N+i;v=Math.hypot(raw.x[b]-raw.x[a],raw.y[b]-raw.y[a])*raw.fps/(f2-f)}
     else v=t>0?speed[p-N]:0;
     speed[p]=v;vmin=Math.min(vmin,v);vmax=Math.max(vmax,v);
   }
 }
 return {...raw,N,T,x,y,speed,cx,cy,fps:raw.fps/step,sourceFPS:raw.fps,sourceFrames,step,mode,dataVmin:vmin,dataVmax:vmax,vmin:reference?reference.min:vmin,vmax:reference?reference.max:vmax};
}
