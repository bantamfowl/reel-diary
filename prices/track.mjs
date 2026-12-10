// Daily price check for the video games on everyone's wishlists.
// Reads the wishlists from the Supabase database (needs the SUPABASE_SECRET repo secret; falls back to prices/watch.json), asks each store's own price service for UK prices,
// and keeps a history in prices/data.json, which the app reads.
import fs from 'node:fs';
const UA={'User-Agent':'JunkiesPersonalApp/1.0 (personal price tracker)'};
const get=async u=>{const r=await fetch(u,{headers:UA});if(!r.ok)throw new Error(r.status+' '+u);return r.json()};
const norm=t=>String(t||'').toLowerCase().replace(/[™®©]/g,'').replace(/[^a-z0-9]+/g,' ').replace(/\b(the|edition|standard|digital)\b/g,' ').replace(/\s+/g,' ').trim();
const best=(name,list,key)=>{const n=norm(name);return list.find(x=>norm(key(x))===n)||list.find(x=>norm(key(x)).startsWith(n+' ')&&!/dlc|soundtrack|pack|bundle|season pass/i.test(key(x)))||null};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function nintendo(name){const s=await get(`https://searching.nintendo-europe.com/en/select?q=${encodeURIComponent(name)}&fq=type:GAME&rows=10&wt=json&fl=title,nsuid_txt,url`);
  const d=best(name,s.response?.docs||[],x=>x.title);const id=d?.nsuid_txt?.[0];if(!id)return null;
  const p=(await get(`https://api.ec.nintendo.com/v1/price?country=GB&lang=en&ids=${id}`)).prices?.[0];if(!p||!p.regular_price)return null;
  const now=Number((p.discount_price||p.regular_price).raw_value);return {store:'Nintendo eShop',price:now,regular:Number(p.regular_price.raw_value),url:'https://www.nintendo.com'+(d.url||'/en-gb/')}}
async function steam(name){const s=await get(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(name)}&cc=gb&l=en`);
  const d=best(name,s.items||[],x=>x.name);if(!d)return null;const a=(await get(`https://store.steampowered.com/api/appdetails?appids=${d.id}&cc=gb&filters=price_overview`))[d.id]?.data?.price_overview;
  if(!a)return null;return {store:'Steam',price:a.final/100,regular:a.initial/100,url:`https://store.steampowered.com/app/${d.id}/`}}
async function xbox(name){const s=await get(`https://displaycatalog.mp.microsoft.com/v7.0/productFamilies/autosuggest?market=GB&languages=en-GB&query=${encodeURIComponent(name)}&productFamilyNames=Games`);
  const list=(s.Results||[]).flatMap(r=>r.Products||[]);const d=best(name,list,x=>x.Title);if(!d)return null;
  const p=await get(`https://displaycatalog.mp.microsoft.com/v7.0/products?bigIds=${d.ProductId}&market=GB&languages=en-GB`);
  const pr=p.Products?.[0]?.DisplaySkuAvailabilities?.flatMap(s=>s.Availabilities||[]).map(a=>a.OrderManagementData?.Price).find(x=>x&&x.ListPrice>0);
  if(!pr)return null;return {store:'Xbox Store',price:pr.ListPrice,regular:pr.MSRP||pr.ListPrice,url:`https://www.xbox.com/en-GB/games/store/x/${d.ProductId}`}}
const today=new Date().toISOString().slice(0,10);
async function fromSupabase(){const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SECRET;if(!url||!key)return null;
  const r=await fetch(url+'/rest/v1/user_data?k=eq.rd.games&select=v',{headers:{apikey:key}});if(!r.ok)throw new Error('Supabase said '+r.status+' '+(await r.text()).slice(0,200));
  const m=new Map();for(const row of await r.json()){try{for(const e of JSON.parse(row.v))if(e&&e.status==='want'&&e.id&&e.name)m.set(String(e.id),{id:e.id,name:e.name,kind:'vg'})}catch{}}
  console.log('Wishlisted games from Supabase:',m.size);return[...m.values()]}
const fromDb=await fromSupabase();const watch=fromDb??(fs.existsSync('prices/watch.json')?JSON.parse(fs.readFileSync('prices/watch.json','utf8')):[]);
const data=fs.existsSync('prices/data.json')?JSON.parse(fs.readFileSync('prices/data.json','utf8')):{items:{}};
for(const w of watch.filter(x=>x.kind==='vg').slice(0,150)){
  const stores={};for(const [k,fn] of [['switch',nintendo],['steam',steam],['xbox',xbox]]){try{const r=await fn(w.name);if(r)stores[k]=r}catch(e){console.log('skip',k,w.name,e.message)}await sleep(700)}
  const it=data.items[w.id]||{name:w.name,history:[]};it.name=w.name;it.stores=stores;it.checked=today;
  const prices=Object.values(stores).map(s=>s.price).filter(n=>n>0);const min=prices.length?Math.min(...prices):null;
  if(min!=null){it.history=(it.history||[]).filter(h=>h.d!==today);it.history.push({d:today,p:min});it.history=it.history.slice(-400);it.low=Math.min(it.low??Infinity,min);it.now=min}
  data.items[w.id]=it;console.log(w.name,JSON.stringify(stores))}
for(const id of Object.keys(data.items))if(!watch.some(w=>String(w.id)===id))delete data.items[id];
data.updated=new Date().toISOString();data.db=!!fromDb;fs.writeFileSync('prices/data.json',JSON.stringify(data));
