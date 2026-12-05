import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {DatabaseSync} from 'node:sqlite';
import {createHandler,SCHEMA} from '../scripts/preview.mjs';
const db=new DatabaseSync(':memory:');db.exec(SCHEMA);const handle=createHandler(db);
// Exercise the real HTTP handler with an in-memory database; no network needed.
async function request(url,method='GET',data,headers={}){
  const req=Readable.from(data===undefined?[]:[Buffer.from(JSON.stringify(data))]);req.url=url;req.method=method;req.headers=headers;
  let status,content;const res={writeHead(s){status=s;},end(body){content=body;}};
  await handle(req,res);let body;try{body=JSON.parse(String(content));}catch{body=content;}
  return {status,body};
}
test('preview reports actual capability state',async()=>{const r=await request('/api/health');assert.equal(r.status,200);assert.equal(r.body.ai,false);assert.equal(r.body.vision,false);});
test('malformed analysis returns an error without fake detections',async()=>{const r=await request('/api/analyze','POST',{objects:[{label:'Town Hall',x:5,y:0}]});assert.equal(r.status,400);assert.match(r.body.detail,/coordinates/);});
test('database files and credentials are not served',async()=>{for(const p of ['/data/preview.db','/.env','/backend/api/main.py','/frontend/public/../../.env'])assert.equal((await request(p)).status,404);});
test('frame endpoint clearly reports missing vision configuration',async()=>{const r=await request('/api/frame','POST',{});assert.equal(r.body.status,'manual_required');assert.deepEqual(r.body.objects,[]);});
test('state persists across requests without silently changing confirmations',async()=>{const state={army:{confirmed:true},village:{townHall:13}};assert.equal((await request('/api/state','PUT',state)).status,200);assert.deepEqual((await request('/api/state')).body,state);});
test('foreign-origin requests cannot read or change local state',async()=>{const r=await request('/api/state','PUT',{}, {origin:'https://untrusted.example'});assert.equal(r.status,403);});
test('unknown endpoints fail clearly',async()=>{assert.equal((await request('/api/unknown')).status,404);});
test('the actual client, shared engine and sample assets are served',async()=>{for(const p of ['/','/frontend/public/app.js','/frontend/public/styles.css','/shared/engine.js','/shared/playbooks.js','/assets/samples/scenario.json']){const r=await request(p);assert.equal(r.status,200,p);assert(r.body,p+' has content');}});
