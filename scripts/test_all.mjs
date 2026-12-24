import {spawnSync} from 'node:child_process'
import {readdirSync} from 'node:fs'
const cwd=new URL('../',import.meta.url)
const files=readdirSync(new URL('tests/',cwd)).filter(f=>/^test_.*\.mjs$/.test(f)).sort()
const result=spawnSync(process.execPath,['--test',...files.map(f=>'tests/'+f)],{cwd,stdio:'inherit'})
if(result.error)throw result.error
process.exitCode=result.status??1
