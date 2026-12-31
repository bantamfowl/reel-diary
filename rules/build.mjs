// Checks every rules summary in rules/src and writes rules/summaries.json, which the app reads.
// Run: node rules/build.mjs          (build)
//      node rules/build.mjs --check  (check only)
// One file per game: rules/src/<BoardGameGeek number>.md. See rules/README.md.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
const dir=path.dirname(new URL(import.meta.url).pathname),src=path.join(dir,'src');
const HEADS=['What is the game?','How to set up','Your turn','Scoring & winning','How the game ends'],EXTRA=['Quick reference','Worth checking'];
const games={},bad=[];
for(const f of fs.readdirSync(src).filter(f=>f.endsWith('.md')).sort((a,b)=>parseInt(a)-parseInt(b))){
  const id=f.slice(0,-3),err=m=>bad.push(`${f}: ${m}`),text=fs.readFileSync(path.join(src,f),'utf8').replace(/\r/g,'');
  if(!/^\d+$/.test(id)){err('the file name must be the BoardGameGeek number');continue}
  const cut=text.indexOf('\n---\n');if(cut<0){err('no --- line after the details at the top');continue}
  const g={title:'',edition:'',basis:'',src:[]};
  for(const l of text.slice(0,cut).split('\n')){const m=l.match(/^(\w+):\s*(.+)$/);if(!m){err('odd line at the top: '+l);continue}
    if(m[1]==='source'){const[n,u]=m[2].split(' | ');if(!/^https:\/\/\S+$/.test(u||''))err('a source needs "name | https link"');g.src.push([n,u])}
    else if(['title','edition','basis','warn'].includes(m[1]))g[m[1]]=m[2];else err('unknown detail '+m[1])}
  if(!g.title||!g.edition||!g.src.length)err('title, edition and source are all needed');
  if(!['official','copy'].includes(g.basis))err('basis must be official or copy');
  const parts=text.slice(cut+5).split(/^## /m),got=[],body={};if(parts.shift().trim())err('text before the first heading');
  for(const p of parts){const n=p.indexOf('\n'),h=p.slice(0,n).trim();got.push(h);body[h]=p.slice(n+1).trim();if(!body[h])err('nothing under '+h)}
  const want=[...HEADS,...EXTRA.filter(h=>got.includes(h))];if(got.join('|')!==want.join('|'))err('headings must be, in order: '+want.join(', '));
  g.s=HEADS.map(h=>body[h]||'');if(body[EXTRA[0]])g.quick=body[EXTRA[0]];if(body[EXTRA[1]])g.check=body[EXTRA[1]];
  if(/<\/?[a-z]|https?:|\]\(/i.test(text.slice(cut)))err('no HTML or links in the text');
  const w=g.s.join(' ').split(/\s+/).length;if(w<250||w>1500)err(`${w} words in the five sections (300 to 1,500 expected)`);
  g.h=crypto.createHash('sha1').update(text).digest('hex').slice(0,8);games[id]=g;console.log(String(w).padStart(5),id.padStart(7),g.title)}
// Ready-made answers: rules/answers/<number>.md -> rules/answers.json. Each is "? Question | another way to ask it | ..." with the answer on the lines under it.
const ans={},adir=path.join(dir,'answers');
for(const f of fs.existsSync(adir)?fs.readdirSync(adir).filter(f=>f.endsWith('.md')).sort((a,b)=>parseInt(a)-parseInt(b)):[]){
  const id=f.slice(0,-3),err=m=>bad.push(`answers/${f}: ${m}`),L=[],seen=new Set();let q=null;
  if(!games[id])err('there is no summary with that number');
  for(const l of fs.readFileSync(path.join(adir,f),'utf8').replace(/\r/g,'').split('\n')){
    if(l.startsWith('? ')){q={q:l.slice(2).split('|').map(x=>x.trim()).filter(Boolean),a:''};L.push(q);for(const x of q.q){const k=x.toLowerCase().replace(/\W+/g,' ').trim();if(seen.has(k))err('asked twice: '+x);seen.add(k)}}
    else if(l.trim()){if(!q)err('text before the first question');else q.a+=(q.a?' ':'')+l.trim()}}
  for(const x of L){if(!x.a)err('no answer to: '+x.q[0]);if(x.a.length>600)err('too long: '+x.q[0]);if(/<\/?[a-z]|https?:|\]\(|\*\*/i.test(x.a))err('no HTML, links or bold: '+x.q[0])}
  if(L.length<8||L.length>40)err(`${L.length} answers (8 to 40 expected)`);ans[id]=L.map(x=>[x.q,x.a]);console.log(String(L.length).padStart(5),id.padStart(7),'answers')}
if(bad.length){console.error('\nNot built:\n'+bad.join('\n'));process.exit(1)}
if(!process.argv.includes('--check'))fs.writeFileSync(path.join(dir,'summaries.json'),JSON.stringify({v:1,games},null,1)+'\n');
if(!process.argv.includes('--check'))fs.writeFileSync(path.join(dir,'answers.json'),JSON.stringify({v:1,games:ans},null,0).replace(/\]\],"/g,']],\n"')+'\n');
console.log(Object.keys(games).length+' summaries OK');
