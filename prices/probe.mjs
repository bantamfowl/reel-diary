const j=async(u,o)=>{const r=await fetch(u,{headers:{'User-Agent':'JunkiesPersonalApp/0.1'},...o});const t=await r.text();console.log('\n==',u.slice(0,140),r.status,r.headers.get('access-control-allow-origin'));console.log(t.slice(0,700));};
await j('https://en.wikipedia.org/w/api.php?action=query&titles=Wingspan_(board_game)|Ticket_to_Ride_(board_game)|Gloomhaven&prop=pageimages&pithumbsize=300&pilicense=any&format=json&origin=*');
await j('https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=Ticket%20to%20Ride%20Legacy%20Legends%20of%20the%20West&format=json&origin=*&srlimit=3');
await j('https://boardgamegeek.com/xmlapi2/search?query=legends%20of%20the%20west&type=boardgame');
