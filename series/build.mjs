// Turns src.txt into data.json, looking up each book's Open Library id and cover. Keeps ids already found; `node series/build.mjs all` looks everything up again.
import fs from 'node:fs';
const dir=new URL('.',import.meta.url),read=f=>fs.readFileSync(new URL(f,dir),'utf8');
const fold=t=>String(t).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/ø/g,'o').replace(/^(the|a|an)\s+/,'').replace(/['’]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const all=process.argv[2]==='all';let old={};if(!all)try{for(const s of JSON.parse(read('data.json')).series)for(const b of s.books)if(b.key)old[s.id+'|'+b.title]=b}catch(e){}
const other=a=>{const L=(a||'').split(';').map(x=>x.trim()).filter(Boolean),t=L.filter(x=>x[0]!=='#'),k=L.filter(x=>x[0]==='#').map(x=>'/works/'+x.slice(1));return{...(t.length?{aka:t}:{}),...(k.length?{key:k[0]}:{}),...(k.length>1?{ids:k.slice(1)}:{})}};
const series=[];let cur;
for(const raw of read('src.txt').split('\n')){const l=raw.trim();if(!l||l[0]==='#')continue;
  if(l[0]==='='){const[id,name,au]=l.slice(1).split(' | ').map(x=>x.trim());series.push(cur={id,name,authors:au.split(',').map(x=>x.trim()),books:[]});continue}
  const m=/^([\d.]+) : (.*)$/.exec(l),[title,year,aka]=(m?m[2]:l).split(' | ').map(x=>x.trim());cur.books.push({title,year:+year,pos:m?+m[1]:cur.books.length+1,...other(aka)})}
const jobs=series.flatMap(s=>s.books.map(b=>({s,b}))),miss=[];
async function ask(q){for(let t=0;t<3;t++){try{const r=await fetch('https://openlibrary.org/search.json?limit=20&fields=key,title,author_name,cover_i,first_publish_year,edition_count,editions,editions.cover_i&q='+encodeURIComponent(q),{headers:{'user-agent':'book-series-check/1.0 AI-Scraper (84ade25)'},signal:AbortSignal.timeout(15000)});if(r.ok)return(await r.json()).docs}catch(e){}await new Promise(r=>setTimeout(r,1500))}FAIL.push(q);return[]}
const FAIL=[];
async function find({s,b}){if(b.key){const o=old[s.id+'|'+b.title];if(o?.key===b.key&&o.cover){b.cover=o.cover;return}const d=(await ask('key:'+b.key))[0],c=d&&(d.cover_i||d.editions?.docs?.find(e=>e.cover_i)?.cover_i);if(c)b.cover=c;return}const o=old[s.id+'|'+b.title];if(o){b.key=o.key;if(o.cover)b.cover=o.cover;return}
  const names=[b.title,...(b.aka||[])],lasts=s.authors.map(a=>fold(a).split(' ').pop());let best=null;
  for(const t of names.slice(0,2)){const ds=await ask(`title:"${t.replace(/"/g,'').replace(/^(The|A|An) /,'')}"`+(s.authors.length<4?` author:(${[...new Set(s.authors.map(a=>a.split(' ').pop()))].join(' OR ')})`:''));
    const ok=ds.filter(d=>(d.author_name||[]).some(a=>lasts.some(x=>fold(a).split(' ').includes(x)))&&!/box|set|omnibus|summary|collection/i.test(d.title)).map(d=>({d,x:names.some(n=>fold(n)===fold(d.title))?2:names.some(n=>fold(d.title).includes(fold(n)))?1:0})).filter(o=>o.x).sort((p,q)=>q.x-p.x||(q.d.edition_count||0)-(p.d.edition_count||0));
    if(ok[0]&&(!best||ok[0].x>best.x))best=ok[0];if(best?.x===2)break}
  if(!best){miss.push(s.name+': '+b.title);return}
  b.key=best.d.key;const c=best.d.cover_i||best.d.editions?.docs?.find(e=>e.cover_i)?.cover_i;if(c)b.cover=c;if(Math.abs((best.d.first_publish_year||b.year)-b.year)>3)console.log('year?',s.name,b.title,b.year,'OL',best.d.first_publish_year,best.d.title)}
let i=0;await Promise.all(Array.from({length:3},async()=>{while(i<jobs.length)await find(jobs[i++])}));
fs.writeFileSync(new URL('data.json',dir),'{"series":[\n'+series.map(s=>JSON.stringify(s)).join(',\n')+'\n]}\n');
console.log('No answer (run again):',FAIL.length);console.log(series.length,'series',jobs.length,'books; not found on Open Library:',miss.length,'\n'+miss.join('\n'));
