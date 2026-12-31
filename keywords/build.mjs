// Checks the keyword explanations in keywords/src and writes keywords/<game>.json, which the app's crib sheet reads.
// Run: node keywords/build.mjs          (build)
//      node keywords/build.mjs --check  (check only)
// See keywords/README.md for the format and the rules.
import fs from 'node:fs';import path from 'node:path';
const dir=path.dirname(new URL(import.meta.url).pathname),bad=[],DATE='2026-12-31';
const read=f=>fs.readFileSync(path.join(dir,'src',f),'utf8').split('\n').map(l=>l.trimEnd()).filter(l=>l&&!l.startsWith('#'));
const base=n=>n.replace(/ \+?X$/,'').toLowerCase();
const GAMES={mtg:'cards',pkm:'cards',ygo:'cards',lor:'cards',leg:'legion',mcp:'mcp'};
for(const[k,kind]of Object.entries(GAMES)){
  const f=(k==='leg'?'legion':k)+'.txt',seen=new Set(),kw=[];
  for(const l of read(f)){const m=l.match(/^(.+?) \| (\w+) \| (.+?)(?: \| (.+))?$/);if(!m){bad.push(`${f}: odd line: ${l}`);continue}
    const[,n,g,t,re]=m;if(seen.has(base(n)))bad.push(`${f}: ${n} is there twice`);seen.add(base(n));
    if(t.length>330)bad.push(`${f}: ${n} is too long (${t.length})`);if(/[—–]/.test(t))bad.push(`${f}: ${n} has a dash`);
    if(re)try{new RegExp(re,'m')}catch(e){bad.push(`${f}: ${n}: ${e.message}`)}
    kw.push(re?[n,g,t,re]:[n,g,t])}
  const out={date:DATE,kw};
  if(kind!=='cards'){const u={},up={},file=JSON.parse(fs.readFileSync(path.join(dir,'../armies',kind+'.json'),'utf8')),ids=new Set(file.units.map(x=>x.id)),ups=new Set((file.ups||[]).map(x=>x.n));
    for(const l of read(kind+'-units.txt')){const[id,w='']=l.split(/ \|(?: |$)/),L=w.split('; ').filter(Boolean),plus=id.startsWith('+ '),n=plus?id.slice(2):id;
      if(!(plus?ups:ids).has(n))bad.push(`${kind}: no such ${plus?'upgrade':'unit'}: ${n}`);
      for(const x of L)if(!seen.has(x.toLowerCase())&&!seen.has(base(x.replace(/[:\[].*$/,'').trim().replace(/ \d+$/,''))))bad.push(`${kind}: ${n} has an unexplained keyword: ${x}`);
      (plus?up:u)[n]=L}
    out.u=u;if(kind==='legion')out.up=up;
    const no=[...ids].filter(i=>!u[i]);if(no.length)console.log(`${kind}: no keywords known for ${no.length} units: ${no.join(', ')}`)}
  if(!process.argv.includes('--check'))fs.writeFileSync(path.join(dir,k+'.json'),JSON.stringify(out));
  console.log(`${k}: ${kw.length} keywords`)}
if(bad.length){console.error(bad.join('\n'));process.exit(1)}
