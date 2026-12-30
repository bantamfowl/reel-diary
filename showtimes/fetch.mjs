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
        for(const pf of s.performances||[]){if(!pf.ts)continue;if(!globalThis.pfLogged){globalThis.pfLogged=1;console.log('Data Thistle performance fields:',Object.keys(pf).join(','),'| schedule fields:',Object.keys(s).join(','))}const book=(pf.links||[]).find(l=>l.type==='booking')||(s.links||[]).find(l=>l.type==='booking');times.push({ts:pf.ts,url:book?.url||'',dur:pf.duration||null})}}
      times.sort((a,b)=>a.ts.localeCompare(b.ts));const dur=times.map(t=>t.dur).find(Boolean)||null;if(times.length)films.push({name:e.name,id:e.event_id,dur,tags:e.tags||[],times:times.map(({ts,url})=>({ts,url}))})}
    films.sort((a,b)=>b.times.length-a.times.length);
    out.cinemas[k]={name:p.name,place_id:pid,address:[p.address,p.town,p.postal_code].filter(x=>typeof x==='string').join(', '),films};console.log(p.name,'→',films.length,'films,',films.reduce((n,f)=>n+f.times.length,0),'showings')}
  catch(e){console.log('Failed for',c.name,e.message);out.cinemas[k]={name:c.name,error:e.message.slice(0,200)}}}
// Backup: Showtimes API (showtimes-api.com, free personal plan: 200 requests a week, 1 a second).
// Only used for a cinema when Data Thistle is missing it or has times for fewer than BACKUP_DAYS days,
// and only asks for the days Data Thistle lacks, to keep within the weekly quota.
const SAPI_TOK=process.env.SHOWTIMES_API_TOKEN,SAPI='https://api.showtimes-api.com/v5',BACKUP_DAYS=6;
let prev={};try{prev=JSON.parse(fs.readFileSync('showtimes/data.json','utf8'))}catch{}
const iso=t=>new Date(t).toISOString().replace('.000Z','Z');
const dayOf=ts=>new Date(ts).toLocaleDateString('en-CA',{timeZone:'Europe/London'});
let sapiN=0;async function sapi(path){const r=await fetch(SAPI+path,{headers:{Authorization:'Bearer '+SAPI_TOK,Accept:'application/json'}});sapiN++;await sleep(1100);
  if(!r.ok)throw new Error('Showtimes API said '+r.status+' for '+path+': '+(await r.text()).slice(0,200));return r.json()}
async function sapiAll(path,max=12){let out=[],cur=null,n=0;do{const j=await sapi(path+(cur?'&cursor='+encodeURIComponent(cur):''));out=out.concat(j.data||[]);cur=j.meta?.next_cursor;n++}while(cur&&n<max);return out}
const wk=Date.now()-7*864e5,log=(prev.sapi?.log||[]).filter(([t])=>new Date(t)>wk),spent=log.reduce((n,[,c])=>n+c,0);
if(SAPI_TOK){out.sapi={ok:true,used:[]};if(spent>170){console.log('Showtimes API: weekly budget used ('+spent+' requests); skipping');want.clear()}
  for(const[k,c]of want){try{const have=out.cinemas[k]||{name:c.name};const films=have.films||[];
      // days Data Thistle covers properly (at least a quarter of its busiest day)
      const per={};for(const f of films)for(const t of f.times)if(new Date(t.ts)>now){const d=dayOf(t.ts);per[d]=(per[d]||0)+1}
      const big=Math.max(0,...Object.values(per));const full=Object.keys(per).filter(d=>per[d]>=big/4).sort();
      const lastFull=full.length?full[full.length-1]:null;const fullDays=full.length;
      // once a day (morning run), ask for every day so we get screen numbers too; other runs only fill gaps
      const fullRun=process.env.FULL==='true'||now.getUTCHours()<9||!JSON.stringify(prev.cinemas?.[k]||{}).includes('"scr"');
      if(!fullRun&&fullDays>=BACKUP_DAYS&&!have.missing&&!have.error){console.log(c.name,': Data Thistle has',fullDays,'days, backup not needed');continue}
      let sid=prev.cinemas?.[k]?.sapi_id;
      if(!sid){const q=[c.name,c.town].filter(Boolean).join(' ');const cs=(await sapi('/cinemas?country=GB&per_page=10&search_query='+encodeURIComponent(q))).data||[];
        const brand=norm(c.name).split(' ')[0],n=norm(c.name);const open=cs.filter(x=>!x.closed);
        const pick=open.find(x=>norm(x.chain+' '+x.name)===n)||open.find(x=>norm(x.chain)===brand&&n.includes(norm(x.name)))||open.find(x=>norm(x.chain)===brand)||open[0];
        if(!pick){console.log('Showtimes API: no cinema for',q);continue}sid=pick.id;console.log('Showtimes API cinema for',c.name,'→',pick.chain,pick.name,'#'+sid)}
      // ask only for the days after Data Thistle's last full day
      const from=!fullRun&&lastFull&&!have.missing&&!have.error?new Date(new Date(lastFull+'T12:00:00Z').getTime()+12*36e5):now;
      if(from>=max){continue}
      const st=await sapiAll(`/showtimes?country=GB&cinema_id=${sid}&from=${iso(from)}&to=${iso(max)}&per_page=50`);
      const fl=await sapiAll(`/films?country=GB&cinema_id=${sid}&per_page=50`,4);const fm=new Map(fl.map(f=>[String(f.id),f]));
      let added=0;const merged=films.slice();
      for(const s of st){if(!s.starts_at)continue;const fid=String((s.film_ids||[])[0]||'');const f=fm.get(fid);const name=f?.title||'Unknown film';
        let e=merged.find(x=>(f?.tmdb_id&&x.tmdb===f.tmdb_id)||norm(x.name)===norm(name));
        if(!e){e={name,id:'s'+fid,dur:f?.runtime||null,tags:[],times:[]};merged.push(e)}
        if(f?.tmdb_id&&!e.tmdb)e.tmdb=f.tmdb_id;if(!e.dur&&f?.runtime)e.dur=f.runtime;
        const ts=iso(s.starts_at);const a=s.auditorium;const scr=String((a&&typeof a==='object'?(a.name??a.number??''):(a??''))).replace(/^\s*screen\s*/i,'').trim();
        if(!globalThis.auLogged&&a!=null){globalThis.auLogged=1;console.log('Showtimes API auditorium sample:',JSON.stringify(a))}
        const ex=e.times.find(t=>iso(t.ts)===ts);if(ex){if(scr&&!ex.scr)ex.scr=scr;if(s.attribute_codes?.length&&!ex.fmt)ex.fmt=s.attribute_codes;if(!ex.url&&s.booking_link)ex.url=s.booking_link;continue}
        e.times.push({ts,url:s.booking_link||s.listing_page_link||'',src:'sapi',...(scr?{scr}:{}),...(s.attribute_codes?.length?{fmt:s.attribute_codes}:{})});added++}
      console.log('Showtimes API attribute codes seen:',[...new Set(st.flatMap(s=>s.attribute_codes||[]))].join(', '),'| premium:',st.filter(s=>s.premium).length)
      for(const e of merged)e.times.sort((a,b)=>iso(a.ts).localeCompare(iso(b.ts)));merged.sort((a,b)=>b.times.length-a.times.length);
      const base=have.missing||have.error?{name:c.name}:have;out.cinemas[k]={...base,films:merged,sapi_id:sid};
      out.sapi.used.push({cinema:c.name,from:iso(from),added});console.log('Showtimes API added',added,'showings for',c.name,'from',iso(from))}
    catch(e){console.log('Showtimes API failed for',c.name,e.message)}}
  out.sapi.requests=sapiN;out.sapi.log=sapiN?[...log,[now.toISOString(),sapiN]]:log;console.log('Showtimes API requests this run:',sapiN)}
else console.log('No SHOWTIMES_API_TOKEN secret; backup off.');
for(const c of Object.values(out.cinemas))for(const f of c.films||[])for(const t of f.times)t.ts=iso(t.ts);
// keep screen numbers from earlier runs for showings that this run only got from Data Thistle
for(const[k,c]of Object.entries(out.cinemas)){const pm=new Map();for(const f of prev.cinemas?.[k]?.films||[])for(const t of f.times)if(t.scr)pm.set(norm(f.name)+'|'+iso(t.ts),t);
  let kept=0;for(const f of c.films||[])for(const t of f.times)if(!t.scr){const o=pm.get(norm(f.name)+'|'+t.ts);if(o){t.scr=o.scr;if(o.fmt)t.fmt=o.fmt;kept++}}if(kept)console.log('Kept',kept,'screen numbers from the last run for',c.name)}
fs.writeFileSync('showtimes/data.json',JSON.stringify(out));
