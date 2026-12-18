/* Adapted from HilbertCurveStrategy.java, MotionRugs, Juri Buchmüller and Eren Cakmak (2018).
 * Apache License 2.0; see reference/LICENSE and original source in reference/java.
 * Preserve Java int shifts, signed 32-bit arithmetic and GUI order=100 deliberately.
 */
const ORIGINAL_HILBERT_ORDER=100;
function hilbertIndex(x,y,r=ORIGINAL_HILBERT_ORDER){
  x=Math.trunc(x)|0; y=Math.trunc(y)|0;
  const mask=(1<<r)-1, heven=x^y, notx=~x&mask, noty=~y&mask, temp=notx^y;
  let v0=0,v1=0;
  for(let k=1;k<r;k++){
    v1=((v1&heven)|((v0^noty)&temp))>>1;
    v0=((v0&(v1^notx))|(~v0&(v1^noty)))>>1;
  }
  const hodd=(~v0&(v1^x))|(v0&(v1^noty));
  let max=Math.max(hodd,heven),n=0,val=0;
  while(max>0){n++;max>>=1;}
  for(let i=0;i<n;i++){
    const bitMask=1<<i,a=(heven&bitMask)>0?1<<(2*i):0,b=(hodd&bitMask)>0?1<<(2*i+1):0;
    val=(val+a+b)|0;
  }
  return val;
}
function motionOrder(D){
  const {N,T,x,y}=D,out=new Uint8Array(N*T),idx=Array.from({length:N},(_,i)=>i),keys=new Int32Array(N);
  for(let t=0;t<T;t++){
    for(let i=0;i<N;i++){const p=t*N+i;keys[i]=hilbertIndex(x[p],y[p]);}
    // Original Java stable sort starts from ascending ID in each frame.
    idx.sort((a,b)=>keys[a]-keys[b]||a-b);out.set(idx,t*N);
  }
  return out;
}
