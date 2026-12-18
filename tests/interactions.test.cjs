const fs=require('fs'),vm=require('vm'),assert=require('assert');
const els={},queue=[],winEvents={};
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
const tags=new Map([...html.matchAll(/<[^>]+\bid="([^"]+)"[^>]*>/g)].map(m=>[m[1],m[0]]));
class Element{
 constructor(id){this.id=id;this.clientWidth=['tank','disk'].includes(id)?480:900;this.clientHeight=id==='tank'?260:id==='disk'?220:200;this.width=300;this.height=150;this.value=id==='rate'?'1':'0';this.checked=tags.has(id)&&/\bchecked\b/.test(tags.get(id));this.style={};this.events={};this.textContent='';this.tagName='CANVAS';this.classList={add(){}};this.attrs={};this.hidden=tags.has(id)&&/\bhidden\b/.test(tags.get(id));}
 setAttribute(name,v){this.attrs[name]=v} addEventListener(name,fn){this.events[name]=fn} append(){} click(){this.clicked=true} setPointerCapture(){} hasPointerCapture(){return true} releasePointerCapture(){} getBoundingClientRect(){return {left:0,top:0,width:this.clientWidth,height:this.clientHeight}} toDataURL(){return 'data:image/png;base64,'}
 getContext(){const o={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}};return new Proxy(o,{get:(a,k)=>a[k]??(()=>{}),set:(a,k,v)=>(a[k]=v,true)})}
}
const get=id=>tags.has(id)?(els[id]??=(new Element(id))):null;
const c=vm.createContext({window:{devicePixelRatio:1,addEventListener:(n,f)=>winEvents[n]=f},document:{getElementById:get,createElement:id=>new Element(id),querySelectorAll:()=>[new Element('ticks'),new Element('ticks')],addEventListener(){}},console,setTimeout,clearTimeout,requestAnimationFrame:fn=>(queue.push(fn),queue.length),cancelAnimationFrame(){},Uint8ClampedArray,Uint8Array,Uint32Array,Float64Array,Math,Map,Set,Array,Number});
for(const f of ['data/fishdata.js','js/data.js','js/motionrug.js','js/colors.js','js/deformablerug.js','js/animation.js','js/main.js'])vm.runInContext(fs.readFileSync(require('path').join(__dirname,'..',f),'utf8'),c);
function flush(){while(queue.length)queue.shift()(0)}
(async()=>{
 for(let i=0;i<200&&!c.window.rugDiagnostics;i++)await new Promise(r=>setTimeout(r,20));
 assert.ok(c.window.rugDiagnostics,'init');flush();
 const d0=c.window.rugDiagnostics();assert.equal(d0.wrap,0);assert.equal(d0.step,1);assert.equal(d0.T,2000);assert.equal(d0.mode,'original');assert.equal(d0.sceneMode,'proposal');assert.equal(d0.contrast,true);assert.equal(d0.variable,true);
 for(const id of ['circle','showOrder','trail'])assert.equal(get(id).checked,false);
 for(const id of ['sampling','sampleLabel','velocityMode','ringPanel','disk'])assert.equal(get(id),null);
 assert.equal(get('circleKey').hidden,true);assert.equal(get('cutKey').hidden,true);
 get('showOrder').checked=true;get('showOrder').onchange();flush();assert.equal(get('cutKey').hidden,false);get('showOrder').checked=false;get('showOrder').onchange();flush();
 get('circle').checked=true;get('circle').onchange();flush();assert.equal(get('circleKey').hidden,false);get('circle').checked=false;get('circle').onchange();flush();
 let prevented=false;get('proposal').events.wheel({deltaMode:0,deltaY:120,preventDefault(){prevented=true}});flush();
 let d1=c.window.rugDiagnostics();assert.equal(d1.wrap,5);assert(prevented);assert.equal(d1.geometry.height,d0.geometry.height);assert.equal(d1.ordered[0],d0.ordered[5]);
 get('proposal').events.wheel({deltaMode:0,deltaY:-240,preventDefault(){}});flush();assert.equal(c.window.rugDiagnostics().wrap,146);
 get('reset').onclick();flush();assert.equal(c.window.rugDiagnostics().wrap,0);
 get('frame').oninput({target:{value:615}});flush();assert.equal(c.window.rugDiagnostics().geometry.height,340);
 get('variable').onchange({target:{checked:false}});flush();assert.equal(c.window.rugDiagnostics().geometry.height,760);
 get('proposal').events.pointerdown({button:0,clientX:400,clientY:100,pointerId:1});get('proposal').events.pointermove({clientX:400,clientY:110,pointerId:1});get('proposal').events.pointerup({clientX:400,clientY:110,pointerId:1});flush();assert.notEqual(c.window.rugDiagnostics().wrap,0);
 get('proposal').events.pointerdown({button:0,clientX:400,clientY:100,pointerId:2});get('proposal').events.pointerup({clientX:400,clientY:100,pointerId:2});flush();assert.ok(c.window.rugDiagnostics().selected>=0);
 get('sceneMotion').onclick();flush();assert.equal(c.window.rugDiagnostics().sceneMode,'motion');assert.equal(get('circleControl').hidden,true);
 get('cameraMode').onchange({target:{value:'global'}});flush();assert.equal(c.window.rugDiagnostics().cameraMode,'global');
 get('expandAnimation').onclick();flush();assert.equal(c.window.rugDiagnostics().expanded,true);get('expandAnimation').onclick();flush();assert.equal(c.window.rugDiagnostics().expanded,false);
 get('sceneProposal').onclick();flush();assert.equal(c.window.rugDiagnostics().sceneMode,'proposal');assert.equal(get('circleControl').hidden,false);
 console.log('OK: switching spatial approaches, camera mode and expanded animation.');
 console.log('OK: full dataset, original velocity, decile luminosity, clean default state, circle and order toggles, removed controls.');
 console.log('OK: initialization, wheel, cyclic rollover, reset, frame slider, thickness toggle, drag, click selection.');
})().catch(e=>{console.error(e);process.exit(1)});
