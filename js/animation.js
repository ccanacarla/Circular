/** Frame-based playback clock, separate from rendering and spatial ordering. */
function playback({D,getData,$,getFrame,seek,onStart}){let playing=false,raf=0,last=0,acc=0;
function pause(){playing=false;cancelAnimationFrame(raf);$('play').textContent='▶ Reproduzir';last=0;acc=0;}
function animate(now){if(!playing)return;const data=getData?getData():D;if(last){acc+=Math.min(250,now-last)*data.fps*Number($('rate').value)/1000;const step=Math.floor(acc);if(step){acc-=step;const t=getFrame()+step;if(t>=data.T){if($('loop').checked)seek(t%data.T);else{seek(data.T-1);pause();return}}else seek(t)}}last=now;raf=requestAnimationFrame(animate)}
function play(){if(playing){pause();return}const data=getData?getData():D;if(getFrame()===data.T-1)seek(0);playing=true;onStart();$('play').textContent='⏸ Pausar';last=0;acc=0;raf=requestAnimationFrame(animate);}
return {play,pause,isPlaying:()=>playing};}
