// Rebuild only when changing the language service or upgrading CodeMirror.
import {build} from 'esbuild'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('./',import.meta.url)))
const result=await build({
  entryPoints:['editor.mjs'],format:'iife',globalName:'srCodeEditorBundle',bundle:true,
  write:false,metafile:true,minify:true,charset:'utf8',target:'es2022',legalComments:'none'
})
const licenses=new Map()
for(const path of Object.keys(result.metafile.inputs)){
  const dir=path.match(/^(node_modules\/(?:@[^/]+\/)?[^/]+)\//)?.[1]
  if(!dir)continue
  const {name,version}=JSON.parse(fs.readFileSync(dir+'/package.json','utf8'))
  const file=fs.readdirSync(dir).find(s=>/^license(?:[.][a-z]+)?$/i.test(s))
  if(!file)throw Error('Missing license for '+name)
  const text=fs.readFileSync(dir+'/'+file,'utf8').trim()
  if(!licenses.has(text))licenses.set(text,new Set())
  licenses.get(text).add(name+' '+version)
}
const legal=Array.from(licenses,([license,list])=>[...list].sort().join(', ')+'\n'+license).join('\n\n')
const output=';/*! Built from tools/code-editor/editor.mjs · npm ci && npm run build\n'+legal.replaceAll('*/','* /')+'\n*/\n'+result.outputFiles[0].text+'\nconst srCodeEditor=srCodeEditorBundle.mount;\n'
if(/<\/script|<!--/i.test(output))throw Error('Unsafe to embed in offline HTML')
fs.writeFileSync('../../web/code-editor.js',output)
console.log('CodeMirror 6 · '+Math.ceil(Buffer.byteLength(output)/1024)+' KiB · offline bundle with licenses')
