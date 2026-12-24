import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import {runInNewContext} from 'node:vm'
const text=fs.readFileSync(new URL('../webui/dist/studio/card.js',import.meta.url),'utf8')
const cards=runInNewContext(text+'\nLittleicaPNG',{TextEncoder,TextDecoder,atob,btoa,Blob})
const cover=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')
test('PNG metadata round-trips all project files and Unicode',async()=>{
 const files={'星.srz':'角色 星 "star" {}','track.sre':'// ✦'}
 const png=cards.write(cover,'星',{format:'littleica.project/1',files})
 assert.equal(png.type,'image/png')
 assert.equal(JSON.stringify((await cards.read(png)).files),JSON.stringify(files))
 const bytes=Buffer.from(await png.arrayBuffer()),at=bytes.indexOf('tEXtchara\0')
 assert.ok(at>0)
 const payload=bytes.subarray(at+10,at+4+bytes.readUInt32BE(at-4))
 assert.equal(JSON.parse(Buffer.from(payload.toString(),'base64')).spec,'chara_card_v2')
 bytes[at+16]^=1
 await assert.rejects(cards.read(new Blob([bytes])),/损坏/)
})
test('Unrelated or truncated images cannot become packs',async()=>{
 await assert.rejects(cards.read(new Blob([cover])),/没有找到/)
 await assert.rejects(cards.read(new Blob([cover.subarray(0,-3)])))
 await assert.rejects(cards.read(new Blob(['not a PNG'])))
})
