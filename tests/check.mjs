import fs from 'node:fs'
import assert from 'node:assert/strict'
import {event,pages} from '../src/config/event.ts'
const docs=pages.map(([p])=>fs.readFileSync('dist/'+(p?p+'/':'')+'index.html','utf8'))
for(const [i,s] of docs.entries()){
assert.equal((s.match(/<h1\b/g)||[]).length,1,pages[i][0])
assert(s.includes('social-'+i+'.jpg'))
for(const [,path] of s.matchAll(/(?:href|src)="([^"]+)"/g)){
if(!/^[#/]/.test(path))continue
const [route,id]=path.split('#'),j=route?pages.findIndex(([p])=>'/'+p===route):i
if(j<0)assert(fs.existsSync('dist'+route),route)
if(id)assert(docs[j].includes('id="'+id+'"'),path)
}
console.log('PASS',pages[i][1])}
assert.equal(event.briefs.length,10)
