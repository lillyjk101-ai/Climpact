// Minimal static server for local testing: node tools/serve.mjs . 8787
import http from 'http';import fs from 'fs';import path from 'path';
const root=path.resolve(process.argv[2]||'.'), port=+process.argv[3]||8787;
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.csv':'text/csv; charset=utf-8'};
http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(root,p);
if(!f.startsWith(path.resolve(root))||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end('nf');return}
const st=fs.statSync(f);r.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Content-Length':st.size,'Cache-Control':'no-store'});fs.createReadStream(f).pipe(r)}).listen(port,()=>console.log('serving '+root+' on '+port));
