// Daily cinema showtimes from the Data Thistle API (needs the DATATHISTLE_TOKEN repo secret).
// Cinemas = each user's "My local cinema" + town from Supabase (needs SUPABASE_SECRET), plus Odeon Guildford.
// Writes showtimes/data.json, which the app reads.
import fs from 'node:fs';
const TOK=process.env.DATATHISTLE_TOKEN;if(!TOK){console.log('No DATATHISTLE_TOKEN secret yet; nothing to do.');process.exit(0)}
const API='https://api.datathistle.com/v1';
const norm=t=>String(t||'').toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim();
const keyOf=(name,town)=>norm(name)+'|'+norm(town);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function dt(url){const u=url.startsWith('http')?url:API+url;const r=await fetch(u,{headers:{Authorization:'Bearer '+TOK,Accept:'application/json'}});
  if(!r.ok)throw new Error('Data Thistle said '+r.status+' for '+u.replace(API,'')+': '+(await r.text()).slice(0,200));await sleep(300);return{j:await r.json(),next:r.headers.get('x-next')}}
const arr=j=>Array.isArray(j)?j:(j?.data||j?.results||j?.events||j?.places||[]);
async function all(path,max=10){let out=[],url=path,n=0;while(url&&n<max){const{j,next}=await dt(url);const a=arr(j);out=out.concat(a);n++;
  if(next)url=next;else if(a.length>=20)url=path+(path.includes('?')?'&':'?')+'page='+(n+1);else url=null}return out}
// which cinemas to fetch
const want=new Map([[keyOf('Odeon Guildford','Guildford'),{name:'Odeon Guildford',town:'Guildford'}]]);
if(process.env.SUPABASE_SECRET){try{const r=await fetch(process.env.SUPABASE_URL+'/rest/v1/user_data?k=eq.rd.settings&select=v',{headers:{apikey:process.env.SUPABASE_SECRET}});
  if(!r.ok)throw new Error('Supabase said '+r.status);for(const row of await r.json()){try{const s=JSON.parse(row.v);if(s.myName)want.set(keyOf(s.myName,s.town),{name:s.myName,town:s.town||''})}catch{}}}catch(e){console.log('Couldn’t read users’ cinemas:',e.message)}}
console.log('Cinemas to fetch:',[...want.values()].map(c=>c.name+' / '+c.town).join('; '));
// find each cinema's Data Thistle place
async function findPlace({name,town}){const brand=norm(name).split(' ')[0];const tries=[`/places?name=${encodeURIComponent(name)}`+(town?`&town=${encodeURIComponent(town)}`:''),town?`/places?name=${encodeURIComponent(brand)}&town=${encodeURIComponent(town)}`:null].filter(Boolean);
  for(const t of tries){const ps=arr((await dt(t)).j);if(!ps.length)continue;const n=norm(name);
    const p=ps.find(p=>norm(p.name)===n)||ps.find(p=>norm(p.name+' '+(p.town||p.address?.town||'')).includes(n))||ps.find(p=>norm(p.name).includes(brand))||ps[0];if(p)return p}return null}
const now=new Date(),max=new Date(Date.now()+8*864e5);
const out={updated:now.toISOString(),source:'Data Thistle',cinemas:{}};
for(const[k,c]of want){try{const p=await findPlace(c);if(!p){console.log('No Data Thistle place for',c.name);out.cinemas[k]={name:c.name,missing:true};continue}
    const pid=p.place_id||p.id;const evs=await all(`/events?place_id=${encodeURIComponent(pid)}&min_date=${now.toISOString()}&max_date=${max.toISOString()}&limit=20`);
    const films=[];for(const e of evs){const times=[];for(const s of e.schedules||[]){if((s.place_id||s.place?.place_id)&&String(s.place_id||s.place?.place_id)!==String(pid))continue;
        for(const pf of s.performances||[]){if(!pf.ts)continue;const book=(pf.links||[]).find(l=>l.type==='booking')||(s.links||[]).find(l=>l.type==='booking');times.push({ts:pf.ts,url:book?.url||'',dur:pf.duration||null})}}
      times.sort((a,b)=>a.ts.localeCompare(b.ts));const dur=times.map(t=>t.dur).find(Boolean)||null;if(times.length)films.push({name:e.name,id:e.event_id,dur,tags:e.tags||[],times:times.map(({ts,url})=>({ts,url}))})}
    films.sort((a,b)=>b.times.length-a.times.length);
    out.cinemas[k]={name:p.name,place_id:pid,address:[p.address,p.town,p.postal_code].filter(x=>typeof x==='string').join(', '),films};console.log(p.name,'→',films.length,'films,',films.reduce((n,f)=>n+f.times.length,0),'showings')}
  catch(e){console.log('Failed for',c.name,e.message);out.cinemas[k]={name:c.name,error:e.message.slice(0,200)}}}
fs.writeFileSync('showtimes/data.json',JSON.stringify(out));
