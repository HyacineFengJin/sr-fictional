import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
fs.mkdirSync(path.join(root,'.wrangler'),{recursive:true});
const r=spawnSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','pages','functions','build','functions','--outdir=.wrangler/pages-build'],{
 cwd:root,stdio:'inherit',env:{...process.env,WRANGLER_LOG_PATH:path.join(root,'.wrangler/build.log'),WRANGLER_SEND_METRICS:'false'}
});
if(r.error)throw r.error;
process.exit(r.status??1);
