import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const python=process.env.PYTHON||(process.platform==='win32'?'python':'python3');
for(const [command,args] of [
 [python,['scripts/build_all.py','--version','4.5.54']],
 [python,['scripts/build_webui.py','--version','4.5.54']],
 [process.execPath,['scripts/build_ai_reference.mjs']],
 [process.execPath,['scripts/build_studio.mjs']]
]){
 const result=spawnSync(command,args,{cwd:root,stdio:'inherit'});
 if(result.error)throw result.error;
 if(result.status!==0)process.exit(result.status||1);
}
// Cloudflare Pages publishes this directory only. Keep its individual assets below 25 MiB.
const dist=path.join(root,'webui/dist');let files=0;
function inspect(directory){for(const name of fs.readdirSync(directory)){
 const file=path.join(directory,name),stat=fs.lstatSync(file);
 if(stat.isSymbolicLink())throw Error('Static output cannot contain symlinks: '+file);
 if(stat.isDirectory())inspect(file);else{files++;if(stat.size>25*1024*1024)throw Error('Pages asset exceeds 25 MiB: '+file);}
}}
inspect(dist);
for(const name of ['index.html','battle.html','studio/generated/studio.js','studio/generated/battle.js','studio/packs.js','studio/trusted.js','studio/card.js','studio/runtime.js','studio/packs.css','app.js','catalog.json','catalog.en.json','roster.json','roster.en.json','ai-reference.json','trace-patterns.json','_routes.json','_headers'])if(!fs.existsSync(path.join(dist,name)))throw Error('Missing static asset: '+name);
console.log(`Pages build ready: ${files} static assets; no network crawl performed.`);
