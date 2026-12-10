const j=async(u,o)=>{const r=await fetch(u,o);const t=await r.text();console.log('\n==',u.slice(0,110),r.status);console.log(t.slice(0,500));try{return JSON.parse(t)}catch(e){return null}};
const ns=await j('https://searching.nintendo-europe.com/en/select?q=hades&fq=type:GAME&rows=3&wt=json&fl=title,nsuid_txt,price_regular_f,price_lowest_f');
const id=ns?.response?.docs?.[0]?.nsuid_txt?.[0];
if(id)await j(`https://api.ec.nintendo.com/v1/price?country=GB&lang=en&ids=${id}`);
const st=await j('https://store.steampowered.com/api/storesearch/?term=hades&cc=gb&l=en');
if(st?.items?.[0])await j(`https://store.steampowered.com/api/appdetails?appids=${st.items[0].id}&cc=gb&filters=price_overview`);
await j('https://displaycatalog.mp.microsoft.com/v7.0/productFamilies/autosuggest?market=GB&languages=en-GB&query=hades&productFamilyNames=Games');
await j('https://web.np.playstation.com/api/graphql/v1/op?operationName=getSearchResults&variables=%7B%22searchTerm%22%3A%22hades%22%2C%22countryCode%22%3A%22GB%22%2C%22languageCode%22%3A%22en%22%2C%22pageOffset%22%3A0%2C%22pageSize%22%3A3%7D&extensions=%7B%7D');
