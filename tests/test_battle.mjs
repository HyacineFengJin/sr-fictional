import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'

test('The extension guide example compiles, simulates and replays deterministically', t=>{
  const dir=mkdtempSync(join(tmpdir(),'littleica-echo-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const file=join(dir,'echo.axis.json')
  const run=(op,...args)=>JSON.parse(execFileSync(process.execPath,[
    'lab/sre/cli.mjs',op,'lab/sre/examples/回响.srz','lab/sre/examples/观测员.srz',...args,'--json'
  ],{cwd:new URL('../',import.meta.url),encoding:'utf8'}))
  const result=run('run','--out',file)
  assert.deepEqual([result.actions,result.av,result.damage],[22,250,132880])
  assert.deepEqual(run('replay','--input',file),{...result,verified:true})
})
