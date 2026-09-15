import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),python=process.env.PYTHON||(process.platform==='win32'?'python':'python3');
for(const file of fs.readdirSync(new URL('../tests/',import.meta.url)).filter(f=>f.startsWith('test_')&&f.endsWith('.mjs')).sort()){
 const r=spawnSync(process.execPath,['tests/'+file],{cwd:root,stdio:'inherit'});if(r.error)throw r.error;if(r.status!==0)process.exit(r.status||1);
}
const r=spawnSync(python,['-m','unittest','discover','-s','tests'],{cwd:root,stdio:'inherit'});if(r.error)throw r.error;process.exit(r.status||0);
