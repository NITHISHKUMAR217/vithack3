import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {mountWarRoom} from '../frontend/public/app.js';
import {orchestrate} from '../shared/engine.js';

// Controller-level smoke test, not a substitute for real browser/capture testing.
class Element {
  constructor(tag='div'){this.tagName=tag;this.innerHTML='';this.listeners={};this.style={};this.dataset={};this.classList={toggle(){}};}
  addEventListener(name,fn){this.listeners[name]=fn;}
  removeEventListener(name){delete this.listeners[name];}
  setAttribute(){} removeAttribute(){} append(){} prepend(){} remove(){} pause(){} load(){} close(){} showModal(){}
  play(){return Promise.resolve();}getContext(){return {};}
  querySelector(selector){return this.innerHTML.includes(selector.replace('#','')+'"')?new Element():null;}
  querySelectorAll(){return [];}
}
test('all eleven controller routes render, then sample analysis produces a conditional plan',async()=>{
  const scenario=JSON.parse(await readFile(new URL('../assets/samples/scenario.json',import.meta.url),'utf8'));
  const store=new Map();const previous={document:globalThis.document,window:globalThis.window,location:globalThis.location,localStorage:globalThis.localStorage,fetch:globalThis.fetch};
  globalThis.document={createElement:tag=>new Element(tag)};
  globalThis.window={scrollTo(){}};globalThis.location={search:'',host:'localhost:8787',protocol:'http:'};
  globalThis.localStorage={getItem:key=>store.get(key)||null,setItem:(key,value)=>store.set(key,value)};
  globalThis.fetch=async(url,options={})=>({ok:true,json:async()=>{
    if(String(url).includes('scenario.json'))return scenario;
    if(url==='/api/health')return {ok:true,backend:'test',ai:false,vision:false,websocket:false};
    if(url==='/api/state')return null;if(url==='/api/history')return [];
    if(url==='/api/analyze')return orchestrate(JSON.parse(options.body));
    throw Error('Unexpected test request '+url);
  }});
  const root=new Element();const dispose=mountWarRoom(root);await new Promise(r=>setTimeout(r,10));
  try{
    for(const route of ['command','live','agents','attack','defense','upgrade','army','war','replay','analytics','settings']){
      await root.listeners.click({target:{closest:()=>({dataset:{action:'navigate',route}})}});
      assert(root.innerHTML.includes('class="shell"'),`route ${route} rendered`);
      assert(!root.innerHTML.includes('[object Object]'),`route ${route} has no broken interpolation`);
    }
    await root.listeners.click({target:{closest:()=>({dataset:{action:'sample'}})}});
    await root.listeners.click({target:{closest:()=>({dataset:{action:'navigate',route:'attack'}})}});
    assert(root.innerHTML.includes('Dragon / Balloon air push'));
    assert(root.innerHTML.includes('BOTH sides'));
    assert(root.innerHTML.includes('Sample scenario'));
  }finally{dispose();Object.assign(globalThis,previous);}
});
