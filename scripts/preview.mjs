// Zero-install local preview. FastAPI provides the production-oriented Python adapter.
import http from 'node:http';
import {readFile, mkdir} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {orchestrate,planUpgrades,armyCheck} from '../shared/engine.js';
const root = fileURLToPath(new URL('../', import.meta.url)).replace(/[\\/]$/,'');
export const SCHEMA='CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY CHECK(id=1), body TEXT NOT NULL); CREATE TABLE IF NOT EXISTS history (id TEXT PRIMARY KEY, created TEXT NOT NULL, body TEXT NOT NULL)';
const json = (res, value, status=200) => {res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
const body = async req => {let text='';for await(const chunk of req){text+=chunk;if(text.length>4_000_000)throw Error('Request too large.');}return JSON.parse(text||'{}');};
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.md':'text/plain'};
export function createHandler(db){return async(req,res)=>{
  try {
    const origin=req.headers?.origin;
    if(origin&&!['http://localhost:8787','http://127.0.0.1:8787'].includes(origin))return json(res,{detail:'Untrusted origin'},403);
    const url = new URL(req.url,'http://localhost'); const path=url.pathname;
    if(req.method==='GET'&&path==='/api/health')return json(res,{ok:true,backend:'Node local preview',ai:false,vision:false,websocket:false,frameTransport:'HTTP',message:'Deterministic agent rules; manually confirm structures. Python adapter enables optional model integrations.'});
    if(req.method==='GET'&&path==='/api/state'){const row=db.prepare('SELECT body FROM state WHERE id=1').get();return json(res,row?JSON.parse(row.body):null);}
    if(req.method==='PUT'&&path==='/api/state'){const value=await body(req);if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid state.');db.prepare('INSERT INTO state(id,body) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body').run(JSON.stringify(value));return json(res,{saved:true});}
    if(req.method==='GET'&&path==='/api/history')return json(res,db.prepare('SELECT body FROM history ORDER BY created DESC LIMIT 30').all().map(r=>JSON.parse(r.body)));
    if(req.method==='DELETE'&&path==='/api/history'){db.exec('DELETE FROM history');return json(res,{deleted:true});}
    if(req.method==='POST'&&path==='/api/analyze'){const result=orchestrate(await body(req));db.prepare('INSERT INTO history(id,created,body) VALUES(?,?,?)').run(result.id,result.createdAt,JSON.stringify(result));return json(res,result);}
    if(req.method==='POST'&&path==='/api/schedule')return json(res,planUpgrades(await body(req)));
    if(req.method==='POST'&&path==='/api/army/check')return json(res,armyCheck(await body(req)));
    if(req.method==='POST'&&path==='/api/frame'){await body(req);return json(res,{objects:[],status:'manual_required',summary:'No vision model configured. Click visible defenses to annotate them.',provenance:'none',receivedAt:new Date().toISOString()});}
    if(path.startsWith('/api/'))return json(res,{detail:'Endpoint not found'},404);
    const allowed=['/frontend/public/','/shared/','/assets/'];
    const relative=path==='/'?'/frontend/public/index.html':path;
    if(!allowed.some(prefix=>relative.startsWith(prefix)))return json(res,{detail:'Not found'},404);
    const file=resolve(root,'.'+decodeURIComponent(relative));
    if(!file.startsWith(root+sep)&&file!==root)return json(res,{detail:'Not found'},404);
    const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff'});res.end(data);
  }catch(e){json(res,{detail:e.code==='ENOENT'?'Not found':e.message},e.code==='ENOENT'?404:400);}
};}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  await mkdir(resolve(root,'data'),{recursive:true});
  const db=new DatabaseSync(resolve(root,'data/preview.db'));db.exec(SCHEMA);
  const server=http.createServer(createHandler(db));
  server.listen(Number(process.env.PORT||8787),'127.0.0.1',()=>console.log('ClashMind running at http://localhost:'+server.address().port));
  process.on('SIGINT',()=>server.close(()=>{db.close();process.exit(0);}));
}
