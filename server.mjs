import http from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, 'public');
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data');
const DATA_FILE = path.join(DATA_DIR, 'handovers.json');
const PORT = Number(process.env.PORT || 3000);
const STATUSES = ['open', 'in_progress', 'done'];
const URGENCIES = ['low', 'normal', 'high', 'urgent'];
const MIME = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml' };

async function loadItems() {
  try { return JSON.parse(await readFile(DATA_FILE, 'utf8')); }
  catch (e) {
    if (e.code !== 'ENOENT') throw e;
    const initial = [
      { id: randomUUID(), title: 'Room 204: bathroom tap still dripping', area: 'Guest rooms', details: 'Guest mentioned a slow drip at checkout. Please check the washer before the 3 pm arrival.', owner: 'Maintenance', urgency: 'normal', status: 'open', due: 'Today', createdAt: new Date(Date.now()-3600000).toISOString(), updatedAt: new Date(Date.now()-3600000).toISOString(), source: 'Opening shift', tag: 'plumbing' },
      { id: randomUUID(), title: 'Restock oat milk before breakfast service', area: 'Kitchen', details: 'Two cartons left in the fridge. Supplier delivery expected around 10 am; confirm count when it arrives.', owner: 'Morning lead', urgency: 'high', status: 'in_progress', due: '10:00', createdAt: new Date(Date.now()-7200000).toISOString(), updatedAt: new Date(Date.now()-1800000).toISOString(), source: 'Yesterday close', tag: 'stock' },
      { id: randomUUID(), title: 'Return the lost blue scarf to its owner', area: 'Front desk', details: 'Guest in room 108 called. Labelled bag is in the locked drawer; call back after 9 am.', owner: 'Front desk', urgency: 'low', status: 'done', due: 'Tomorrow', createdAt: new Date(Date.now()-86400000).toISOString(), updatedAt: new Date(Date.now()-30000000).toISOString(), source: 'Night audit', tag: 'guest' }
    ];
    await saveItems(initial); return initial;
  }
}
let items = await loadItems();
async function saveItems(next=items) { await mkdir(DATA_DIR, { recursive: true }); await writeFile(DATA_FILE, JSON.stringify(next, null, 2)); }
function json(res, code, data, extra={}) { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', ...extra }); res.end(JSON.stringify(data)); }
function cors(req,res) { res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*'); res.setHeader('Access-Control-Allow-Methods','GET, POST, PATCH, OPTIONS'); res.setHeader('Access-Control-Allow-Headers','Content-Type, Mcp-Session-Id, Last-Event-ID'); res.setHeader('Access-Control-Expose-Headers','Mcp-Session-Id'); }
async function body(req) { let s=''; for await (const c of req) { s+=c; if (s.length>1_000_000) throw new Error('Request too large'); } return s ? JSON.parse(s) : {}; }
function normalize(input) {
  const title = String(input.title || '').trim();
  if (!title) throw new Error('A short handover title is required.');
  return { id: randomUUID(), title: title.slice(0,140), area: String(input.area || 'General').trim().slice(0,60), details: String(input.details || '').trim().slice(0,1200), owner: String(input.owner || 'Unassigned').trim().slice(0,80), urgency: URGENCIES.includes(input.urgency) ? input.urgency : 'normal', status: 'open', due: String(input.due || '').trim().slice(0,60), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), source: String(input.source || 'Claude via MCP').trim().slice(0,80), tag: String(input.tag || '').trim().slice(0,40) };
}
function rpc(id,result) { return { jsonrpc:'2.0', id, result }; }
function err(id,code,message) { return { jsonrpc:'2.0', id, error:{code,message} }; }
const tools = [
  { name:'create_handover', description:'Save one actionable shift handover to the live NextShift board. Claude should interpret the request, write a concise title and useful details, and assign an area, owner, urgency, and due time when known. The team can edit every field in the app.', inputSchema:{ type:'object', properties:{ title:{type:'string',description:'Clear action in 140 characters or fewer'}, area:{type:'string',description:'Kitchen, guest rooms, front desk, maintenance, or other work area'}, details:{type:'string',description:'Context the next shift needs'}, owner:{type:'string',description:'Role or teammate responsible'}, urgency:{type:'string',enum:URGENCIES}, due:{type:'string',description:'Due time or date as a short label'}, source:{type:'string',description:'Shift or person handing this over'}, tag:{type:'string',description:'Optional topic, such as guest or stock'}}, required:['title'] } },
  { name:'list_handovers', description:'Read shift handovers from the live NextShift board. Use this when a team member asks what is open, overdue, or assigned to someone.', inputSchema:{type:'object',properties:{status:{type:'string',enum:STATUSES},area:{type:'string'},owner:{type:'string'} }} },
  { name:'update_handover', description:'Update the status or assignment of an existing handover after the team confirms the change. Pass its id from list_handovers.', inputSchema:{type:'object',properties:{id:{type:'string'},status:{type:'string',enum:STATUSES},owner:{type:'string'},urgency:{type:'string',enum:URGENCIES},details:{type:'string'}},required:['id']} }
];
async function handleMcp(req,res) {
  cors(req,res); if (req.method==='OPTIONS') { res.writeHead(204); return res.end(); }
  let msg; try { msg=await body(req); } catch(e) { return json(res,400,err(null,-32700,'Invalid JSON')); }
  const { id, method, params={} }=msg; let result;
  try {
    if (method==='initialize') result={protocolVersion:params.protocolVersion || '2025-03-26', capabilities:{tools:{listChanged:false}}, serverInfo:{name:'nextshift',version:'1.0.0'}, instructions:'NextShift keeps human-editable shift handovers for small hospitality teams. Use create_handover for a confirmed handoff, list_handovers to check the live board, and update_handover only when the user requests a change.'};
    else if (method==='notifications/initialized' || method==='notifications/cancelled') { res.writeHead(202); return res.end(); }
    else if (method==='ping') result={};
    else if (method==='tools/list') result={tools};
    else if (method==='tools/call') {
      const a=params.arguments || {};
      if (params.name==='create_handover') { const item=normalize(a); items.unshift(item); await saveItems(); result={content:[{type:'text',text:`Added to the live board: “${item.title}” (id ${item.id}). The team can review and edit it in NextShift.`}],structuredContent:item}; }
      else if (params.name==='list_handovers') { const found=items.filter(x=>(!a.status||x.status===a.status)&&(!a.area||x.area.toLowerCase().includes(String(a.area).toLowerCase()))&&(!a.owner||x.owner.toLowerCase().includes(String(a.owner).toLowerCase()))); result={content:[{type:'text',text:found.length?found.map(x=>`${x.status.toUpperCase()} · ${x.title} [${x.area}] — ${x.owner}; due ${x.due||'unspecified'}; id ${x.id}\n${x.details}`).join('\n\n'):'No matching handovers.'}],structuredContent:{items:found}}; }
      else if (params.name==='update_handover') { const item=items.find(x=>x.id===a.id); if (!item) throw new Error('No handover found with that id.'); for (const k of ['status','owner','urgency','details']) if (a[k]!==undefined) { if(k==='status'&&!STATUSES.includes(a[k])) throw new Error('Invalid status.'); if(k==='urgency'&&!URGENCIES.includes(a[k])) throw new Error('Invalid urgency.'); item[k]=String(a[k]).slice(0,k==='details'?1200:80); } item.updatedAt=new Date().toISOString(); await saveItems(); result={content:[{type:'text',text:`Updated “${item.title}” on the live board.`}],structuredContent:item}; }
      else throw new Error(`Unknown tool: ${params.name}`);
    } else if (id===undefined) { res.writeHead(202); return res.end(); }
    else return json(res,200,err(id,-32601,`Method not found: ${method}`));
    return json(res,200,rpc(id,result));
  } catch(e) { return json(res,200,{jsonrpc:'2.0',id,result:{isError:true,content:[{type:'text',text:e.message || 'Request failed.'}]}}); }
}
const server=http.createServer(async (req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if (url.pathname==='/mcp') return handleMcp(req,res);
  if (url.pathname.startsWith('/api/')) {
    cors(req,res); if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
    if(url.pathname==='/api/health') return json(res,200,{ok:true,service:'NextShift',aiCalls:0});
    if(url.pathname==='/api/handovers' && req.method==='GET') return json(res,200,{items});
    if(url.pathname==='/api/handovers' && req.method==='POST') {
      try { const item=normalize(await body(req)); items.unshift(item); await saveItems(); return json(res,201,item); }
      catch(e) { return json(res,400,{error:e.message}); }
    }
    if(url.pathname.startsWith('/api/handovers/') && req.method==='PATCH') {
      try { const item=items.find(x=>x.id===decodeURIComponent(url.pathname.split('/').pop())); if(!item) return json(res,404,{error:'Handover not found.'}); const a=await body(req); for(const k of ['title','area','details','owner','urgency','status','due','tag']) if(a[k]!==undefined) { if(k==='status'&&!STATUSES.includes(a[k])) return json(res,400,{error:'Invalid status.'}); if(k==='urgency'&&!URGENCIES.includes(a[k])) return json(res,400,{error:'Invalid urgency.'}); item[k]=String(a[k]).trim().slice(0,k==='details'?1200:140); } item.updatedAt=new Date().toISOString(); await saveItems(); return json(res,200,item); } catch(e){ return json(res,400,{error:e.message}); }
    }
    return json(res,404,{error:'Not found.'});
  }
  let file=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)); file=path.resolve(PUBLIC,file);
  if(!file.startsWith(PUBLIC+path.sep)&&file!==path.join(PUBLIC,'index.html')) return json(res,403,{error:'Forbidden'});
  try { const data=await readFile(file); res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}); res.end(data); } catch { res.writeHead(404); res.end('Not found'); }
});
server.listen(PORT,'0.0.0.0',()=>console.log(`NextShift listening on http://localhost:${PORT}; MCP endpoint /mcp; data ${DATA_FILE}`));
