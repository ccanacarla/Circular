/* Palette and bin boundaries from PNGWriter.java and BinnedPercentileColorMapper.java,
 * MotionRugs (2018), Apache-2.0; see reference/LICENSE.
 * Apache Commons Math 3.6.1 LEGACY percentiles (p*(n+1), linear interpolation).
 */
const ORIGINAL_PALETTE=[[49,54,149],[69,117,180],[116,173,209],[171,217,233],[224,243,248],[254,224,144],[253,174,97],[244,109,67],[215,48,39],[165,0,38]];
function speedDeciles(values){const sorted=Float64Array.from(values).sort(),n=sorted.length;return Array.from({length:9},(_,i)=>{const pos=((i+1)*10/100)*(n+1);if(pos<1)return sorted[0];if(pos>=n)return sorted[n-1];const lo=Math.floor(pos);return sorted[lo-1]+(pos-lo)*(sorted[lo]-sorted[lo-1]);});}
function speedBin(v,deciles){for(let i=0;i<deciles.length;i++)if(v<=deciles[i])return i;return deciles.length;}
function rugPixels(D,order,deciles){const {T,N,speed}=D,rgba=new Uint8ClampedArray(T*N*4);for(let t=0;t<T;t++)for(let r=0;r<N;r++){const c=ORIGINAL_PALETTE[speedBin(speed[t*N+order[t*N+r]],deciles)],p=(r*T+t)*4;rgba.set(c,p);rgba[p+3]=255;}return rgba;}
