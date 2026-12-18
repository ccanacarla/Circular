import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const c=vm.createContext({window:{}});
for(const f of ['data/fishdata.js','js/data.js','js/motionrug.js','js/colors.js','js/deformablerug.js'])vm.runInContext(fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'),c,{filename:f});
const {parseCSV,sampleFrames,motionOrder,speedDeciles,rugPixels,deformableData,bivariateLUT,frameOrder,displayedRank,columnGeometry,proposalPixels,cutAzimuth}=vm.runInContext('({parseCSV,sampleFrames,motionOrder,speedDeciles,rugPixels,deformableData,bivariateLUT,frameOrder,displayedRank,columnGeometry,proposalPixels,cutAzimuth})',c);
const D=await vm.runInContext('loadData()',c),orig=parseCSV(fs.readFileSync(new URL('../data/fishdatashort.csv',import.meta.url),'utf8'));
for(const k of ['x','y','speed'])assert.deepEqual(D[k],orig[k]);assert.equal(D.N,151);assert.equal(D.T,2000);
const m=motionOrder(D),ref=fs.readFileSync(new URL('../reference/java_ranks.bin',import.meta.url));assert.deepEqual(Buffer.from(m),ref);
const dec=speedDeciles(D.speed),rgba=Buffer.from(rugPixels(D,m,dec)),hash=createHash('sha256').update(rgba).digest('hex');
assert.equal(hash,fs.readFileSync(new URL('../reference/java_rgba.sha256',import.meta.url),'utf8').trim());
const A=deformableData(D,dec),lut=bivariateLUT(),N=D.N,T=D.T;
assert.equal(A.direction.filter(x=>x===4).length,0);
assert.equal(A.directionStatus.filter(x=>x!==0).length,561); // 410 stationary + 151 final
assert.equal(A.diameter.indexOf(A.maxDiameter),1162);assert.equal(A.diameter.indexOf(A.minDiameter),634);
for(let t=0;t<T;t++){
 const ord=A.order.subarray(t*N,(t+1)*N);assert.equal(new Set(ord).size,N);
 const radii=Array.from({length:N},(_,i)=>Math.hypot(D.x[t*N+i]-D.cx[t],D.y[t*N+i]-D.cy[t]));assert.ok(radii.every(r=>r<=A.diameter[t]/2+1e-9));assert.ok(Math.abs(2*Math.max(...radii)-A.diameter[t])<1e-9);
 for(let r=1;r<N;r++)assert.ok(A.azimuth[t*N+ord[r-1]]<=A.azimuth[t*N+ord[r]]);
 for(const wrap of [0,1,37,150]){const shifted=Array.from({length:N},(_,r)=>frameOrder(A,D,t,wrap,r));assert.equal(new Set(shifted).size,N);for(let r=0;r<N;r++)assert.equal(displayedRank(A,D,t,shifted[r],wrap),r)}
}
for(const t of [0,325,615,1200,1999]){
 const base=t*N;let max=0;for(let i=0;i<N;i++)max=Math.max(max,Math.hypot(D.x[base+i]-D.cx[t],D.y[base+i]-D.cy[t]));assert.ok(Math.abs(2*max-A.diameter[t])<1e-9);
 assert.ok(cutAzimuth(A,D,t,0)>=0&&cutAzimuth(A,D,t,0)<360);
}
const base=proposalPixels(D,A,lut,0,true,true),shifted=proposalPixels(D,A,lut,37,true,true),fixed=proposalPixels(D,A,lut,37,false,true),H=760;
function pixel(bytes,t,y){return [...bytes.subarray((y*T+t)*4,(y*T+t)*4+4)]}
for(let t=0;t<T;t++){
 const q=columnGeometry(A,t,true),qf=columnGeometry(A,t,false);assert.ok(q.height>=N);assert.equal(qf.height,H);
 for(let y=0;y<H;y++){
  const inside=y>=q.top&&y<q.top+q.height;if(!inside){assert.deepEqual(pixel(base,t,y),[255,255,255,255]);assert.deepEqual(pixel(shifted,t,y),[255,255,255,255]);}
  else{const rank=Math.floor((y-q.top)*N/q.height),i=frameOrder(A,D,t,37,rank),p=t*N+i,k=(A.direction[p]*256+A.contrast[p])*3;assert.deepEqual(pixel(shifted,t,y),[lut[k],lut[k+1],lut[k+2],255])}
 }
}
console.log('MotionRug: 302.000 ranks e pixels idênticos ao Java; SHA256 '+hash);
console.log('DeformableRug: inclusão de todas as posições no círculo, todas as permutações, espessuras, cores e deslocamentos circulares verificados; 561 direções imputadas (410 nulos + 151 no último frame).');
const r1=sampleFrames(D,1,'computed'),refSpeed={min:r1.vmin,max:r1.vmax,deciles:speedDeciles(r1.speed)};
for(const step of [1,5,7,10,13,15,20]){
  const ds=sampleFrames(D,step,'computed',refSpeed),a=deformableData(ds,refSpeed.deciles);
  assert.equal(ds.T,Math.ceil(D.T/step));
  for(let t=0;t<ds.T;t++)for(let i=0;i<N;i++)assert.ok(Math.hypot(ds.x[t*N+i]-ds.cx[t],ds.y[t*N+i]-ds.cy[t])<=a.diameter[t]/2+1e-9);assert.equal(ds.fps,25/step);assert.equal(ds.sourceFrames[ds.T-1],(ds.T-1)*step);
  assert.equal(a.direction.filter(x=>x===4).length,0,'Directions should all have a valid heading in this dataset');
  for(let t=0;t<ds.T;t++)for(let i=0;i<N;i++){
    const p=t*N+i,src=ds.sourceFrames[t]*N+i;assert.equal(ds.x[p],D.x[src]);assert.equal(ds.y[p],D.y[src]);
    if(t<ds.T-1){const q=p+N,dx=ds.x[q]-ds.x[p],dy=ds.y[q]-ds.y[p],v=Math.hypot(dx,dy)*25/step;
      assert.ok(Math.abs(ds.speed[p]-v)<1e-10);
      if(dx!==0||dy!==0){const hd=((Math.atan2(dx,-dy)*180/Math.PI)%360+360)%360;assert.ok(Math.abs(a.heading[p]-hd)<1e-8);assert.equal(a.directionStatus[p],0)}
    }else{assert.equal(ds.speed[p],ds.speed[p-N]);assert.equal(a.direction[p],a.direction[p-N])}
    if(a.directionStatus[p]===1&&t>0){assert.equal(a.heading[p],a.heading[p-N]);assert.equal(a.direction[p],a.direction[p-N])}
  }
  console.log('Amostragem',step,'→',ds.T,'amostras; direções mantidas',a.directionStatus.filter(x=>x===1).length,'iniciais inferidas',a.directionStatus.filter(x=>x===2).length);
}

