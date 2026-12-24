import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {event} from '../src/config/event.ts';

// Exercise the actual browser interaction module with fake DOM nodes and
// timers, without requiring a browser installation. CSS rendering is tested
// separately by the Playwright suite.
const bundled=await build({entryPoints:['src/interactions/fishbowl.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const {initFishbowl,BOWL_DRAW_MS}=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64'));

class Element extends EventTarget {
  constructor(){
    super();
    const classes=new Set();
    this.classList={add:value=>classes.add(value),remove:value=>classes.delete(value),contains:value=>classes.has(value)};
    this.dataset={};this.attributes=new Map();this.textContent='';
    this.style={setProperty(){},removeProperty(){}};
  }
  setAttribute(key,value){this.attributes.set(key,value)}
  removeAttribute(key){this.attributes.delete(key)}
}
function fixture(reduced=false){
  const bowl=new Element(),brief=new Element(),paper=new Element(),action=new Element();
  brief.textContent='“'+event.briefs[0]+'”';
  const elements={'#fishbowl':bowl,'#brief-text':brief,'#brief-slip-text':paper,'#bowl-action':action};
  const timers=new Map();let sequence=0;
  const originals={};
  for(const [key,value] of Object.entries({
    document:{querySelector:selector=>elements[selector]??null},
    matchMedia:query=>({matches:query.includes('prefers-reduced-motion')&&reduced,addEventListener(){}}),
    window:{setTimeout(fn,ms){assert.equal(ms,BOWL_DRAW_MS);timers.set(++sequence,fn);return sequence}},
    clearTimeout:id=>timers.delete(id),
  })){originals[key]=globalThis[key];globalThis[key]=value;}
  initFishbowl();
  return {bowl,brief,paper,action,click:()=>bowl.dispatchEvent(new Event('click')),
    finish:()=>{for(const fn of [...timers.values()])fn();},
    restore:()=>{for(const [key,value] of Object.entries(originals)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}}};
}
test('each unfolded paper shows the actual choice and stays visible; all ten are unique',()=>{
  const f=fixture();
  try{
    const seen=new Set();
    for(let i=0;i<10;i++){
      f.click();
      const chosen=f.paper.textContent;
      assert(event.briefs.includes(chosen));
      assert(!seen.has(chosen));
      assert(f.bowl.classList.contains('drawing'));
      f.click();assert.equal(f.paper.textContent,chosen,'busy draw ignores extra click');
      f.finish();
      assert(!f.bowl.classList.contains('drawing'));
      assert('drawn' in f.bowl.dataset);
      assert.equal(f.paper.textContent,chosen);
      assert.equal(f.brief.textContent,'“'+chosen+'”');
      assert.equal(f.action.textContent,'Draw another brief');
      seen.add(chosen);
    }
    assert.equal(seen.size,10);
  }finally{f.restore();}
});
test('reduced motion displays the selected brief immediately, on both paper and accessible output',()=>{
  const f=fixture(true);
  try{
    f.click();
    assert(event.briefs.includes(f.paper.textContent));
    assert('drawn' in f.bowl.dataset);
    assert(!f.bowl.classList.contains('drawing'));
    assert.equal(f.brief.textContent,'“'+f.paper.textContent+'”');
  }finally{f.restore();}
});
