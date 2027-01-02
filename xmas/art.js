/* Art for the fridge leaderboard: one theme per season, plus Christmas in December. Loaded by index.html before its own script.
   Old JavaScript only (var, no arrow functions): fridge browsers can be many years old.
   Every theme draws the same scene (three characters on a podium, friends behind, meeples in hats, trees, a string across the top),
   so a new theme is an entry in THEMES plus any hats or characters it needs. Preview one with #demo and its name, e.g. #demospring. */
var RED='#c8281e',GREEN='#1f7a4d',GOLD='#f2b230',BLUE='#2b6f9e',PINK='#c9407a',ORANGE='#d9661f',INK='#23302c',CREAM='#fdf5e4';
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function fit(n,max,size){var w=n.length*size*.6;return w>max?Math.max(11,size*max/w):size}
function dot(x,y,r,c,more){return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"'+(more||'')+'/>'}
function flower(x,y,r,c,mid){var s='',i,a;for(i=0;i<5;i++){a=i*72*Math.PI/180;s+=dot((x+Math.sin(a)*r).toFixed(1),(y-Math.cos(a)*r).toFixed(1),r*.72,c)}return s+dot(x,y,r*.6,mid||GOLD)}
function leaf(x,y,r,turn,c){return '<path transform="translate('+x+','+y+') rotate('+turn+') scale('+r/10+')" d="M0-11C8-7 8 4 0 11-8 4-8-7 0-11z" fill="'+c+'"/>'}

/* ---------- hats: drawn for a head centred on 0,-160 with radius 28 ---------- */
var HATS={
  top:function(c){return '<path d="M-34-184h68v9h-68z" fill="'+INK+'"/><path d="M-22-228h44l2 46h-48z" fill="'+INK+'"/><path d="M-23.500-196h47v12h-47z" fill="'+c+'"/>'},
  santa:function(c){return '<path d="M-28-180C-24-222 6-232 38-206 26-206 24-196 28-180z" fill="'+(c||RED)+'"/><rect x="-33" y="-188" width="66" height="15" rx="7.500" fill="#fff"/>'+dot(38,-203,9,'#fff')},
  bobble:function(c){return '<path d="M-28-178C-28-222 28-222 28-178z" fill="'+c+'"/><path d="M-26-192l7 8 7-8 6 8 6-8 6 8 6-8 7 8 7-8" fill="none" stroke="#fff" stroke-width="3"/><rect x="-31" y="-184" width="62" height="12" rx="6" fill="'+CREAM+'"/>'+dot(0,-216,10,CREAM)},
  elf:function(){return '<path d="M-28-178C-24-212-4-222 26-232 18-212 26-196 28-178z" fill="'+GREEN+'"/><path d="M-32-182l8 14 8-12 8 12 8-12 8 12 8-12 8 12 8-14z" fill="'+RED+'"/>'+dot(26,-232,6,GOLD)},
  muffs:function(c){return '<path d="M-28-164C-30-202 30-202 28-164" fill="none" stroke="'+INK+'" stroke-width="5"/>'+dot(-29,-162,10,c)+dot(29,-162,10,c)},
  trapper:function(c){return '<path d="M-27-178C-27-218 27-218 27-178z" fill="'+c+'"/><path d="M-36-182h16v34c-10 4-18-2-17-10zM36-182h-16v34c10 4 18-2 17-10z" fill="#8a5a3a"/><rect x="-32" y="-196" width="64" height="20" rx="9" fill="#a9744c"/>'},
  flat:function(c){return '<path d="M-30-178C-34-206 4-212 24-200 40-192 42-182 42-176z" fill="'+c+'"/><path d="M-28-181c20-7 46-6 70 5" fill="none" stroke="#fff" stroke-width="3" opacity=".5"/>'+dot(-2,-206,4,c)},
  straw:function(c){return '<ellipse cx="0" cy="-181" rx="46" ry="9" fill="#e3bf68"/><path d="M-24-183c0-34 48-34 48 0z" fill="#efd088"/><path d="M-24-190c14 5 34 5 48 0v8c-14 5-34 5-48 0z" fill="'+c+'"/>'},
  cap:function(c){return '<path d="M-28-177C-28-216 28-216 28-177z" fill="'+c+'"/><path d="M8-184c22-4 42 0 46 10-16 1-30 0-46-3z" fill="'+c+'"/><path d="M-28-180h56" stroke="#fff" stroke-width="3" opacity=".6"/>'+dot(0,-207,4,'#fff')},
  rain:function(c){return '<path d="M-24-180c0-38 48-38 48 0z" fill="'+GOLD+'"/><path d="M-50-170c16-16 84-16 92-6-26-4-62-2-92 6z" fill="#dc9a1a"/><path d="M0-208v26" stroke="#dc9a1a" stroke-width="3"/>'},
  crown:function(c){return flower(-24,-180,6,c)+flower(-9,-189,6.500,'#fff')+flower(8,-189,6.500,c)+flower(24,-180,6,'#fff')},
  daisy:function(c){return '<path d="M-28-172C-26-200 26-200 28-172" fill="none" stroke="'+GREEN+'" stroke-width="5"/>'+flower(20,-192,9,c)},
  shades:function(c){return '<path d="M-30-172h60" stroke="'+INK+'" stroke-width="4"/><path d="M-22-175h20v8c0 12-20 12-20 0zM3-175h20v8c0 12-20 12-20 0z" fill="'+INK+'"/><path d="M-18-171l7 0M7-171l7 0" stroke="#fff" stroke-width="2.500"/><path d="M-26-184C-22-206 22-206 26-184z" fill="'+c+'"/>'},
  bucket:function(c){return '<path d="M-20-210h40l7 28h-54z" fill="'+c+'"/><path d="M-27-186h54l12 14c-24-7-54-7-78 0z" fill="'+c+'"/><path d="M-27-186h54" stroke="#fff" stroke-width="3" opacity=".6"/>'},
  leaves:function(c){return leaf(-26,-178,11,-60,c)+leaf(-13,-189,12,-25,GOLD)+leaf(2,-193,12,5,ORANGE)+leaf(16,-188,12,35,c)+leaf(27,-177,11,65,GOLD)},
  wizard:function(c){return '<path d="M-22-182C-12-206-6-226 14-240 10-222 20-200 24-182z" fill="'+c+'"/><ellipse cx="0" cy="-181" rx="42" ry="8" fill="'+c+'"/><path d="M-22-190c14 5 32 5 45 0l2 8c-16 5-34 5-49 0z" fill="'+GOLD+'"/>'}
};
/* ---------- characters: feet at 0,0, hands at -74,-146 and 70,-134, head as above ---------- */
function eyes(){return dot(-9,-167,3.600,INK)+dot(10,-167,3.600,INK)}
function smile(c){return '<path d="M-13-150c6 8 17 8 23 1" fill="none" stroke="'+(c||INK)+'" stroke-width="3" stroke-linecap="round"/>'}
function scarf(c){return '<path d="M-26-142c14 12 38 12 52 0l3 11c-16 13-42 13-58 0z" fill="'+c+'"/><path d="M-20-134l16 5-6 40-17-4z" fill="'+c+'"/><path d="M-25-103l16 4M-23-112l16 4" stroke="#fff" stroke-width="3.500"/>'}
function kerchief(c){return '<path d="M-27-141c16 10 38 10 54 0l2 8-28 30-30-30z" fill="'+c+'"/>'+dot(-10,-127,2.500,'#fff')+dot(8,-129,2.500,'#fff')+dot(-1,-117,2.500,'#fff')}
function ring(c){return '<ellipse cx="0" cy="-60" rx="62" ry="17" fill="none" stroke="#fff" stroke-width="22"/><ellipse cx="0" cy="-60" rx="62" ry="17" fill="none" stroke="'+c+'" stroke-width="22" stroke-dasharray="34 26"/>'}
/* parts several characters share */
function arms(c){return '<path d="M-26-112L-70-144M26-112L66-134" stroke="'+c+'" stroke-width="16" stroke-linecap="round"/>'}
function torso(c,belly,rx,ry){return '<path d="M0-142C34-142 48-84 46-48 44-12 24-4 0-4S-44-12-46-48C-48-84-34-142 0-142z" fill="'+c+'"/><ellipse cx="0" cy="-62" rx="'+rx+'" ry="'+ry+'" fill="'+belly+'"/>'}
function paws(c){return '<ellipse cx="-22" cy="-8" rx="23" ry="10" fill="'+c+'"/><ellipse cx="22" cy="-8" rx="23" ry="10" fill="'+c+'"/>'}
/* an oval with a shaggy edge, and one with a woolly edge */
function shag(x,y,rx,ry,n,out,c){var d='',i,a,k;for(i=0;i<n*2;i++){a=i*Math.PI/n;k=i%2?out:0;d+=(i?'L':'M')+(x+Math.sin(a)*(rx+k)).toFixed(1)+' '+(y-Math.cos(a)*(ry+k)).toFixed(1)}return '<path d="'+d+'z" fill="'+c+'" stroke="'+c+'" stroke-width="3" stroke-linejoin="round"/>'}
function fluff(x,y,rx,ry,n,r,c){var s='<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+c+'"/>',i,a;for(i=0;i<n;i++){a=i*2*Math.PI/n;s+=dot((x+Math.sin(a)*rx).toFixed(1),(y-Math.cos(a)*ry).toFixed(1),r,c)}return s}
function bearHead(c,inner,muzzle){return dot(-21,-182,11,c)+dot(21,-182,11,c)+dot(-21,-182,5.500,inner)+dot(21,-182,5.500,inner)+dot(0,-160,28,c)+'<path d="M8-133C28-140 32-160 22-176 24-156 16-142-2-134z" fill="'+inner+'" opacity=".6"/><ellipse cx="0" cy="-150" rx="15" ry="12" fill="'+muzzle+'" stroke="'+inner+'" stroke-width="2"/>'+eyes()+'<ellipse cx="0" cy="-156" rx="6" ry="4.500" fill="'+INK+'"/><path d="M0-152v4M-7-147c3 4 11 4 14 0" fill="none" stroke="'+INK+'" stroke-width="2.500" stroke-linecap="round"/>'}
function owlHead(c,dark,disc){return '<path d="M-28-168l-3-26 22 9zM28-168l3-26-22 9z" fill="'+dark+'"/>'+dot(0,-160,28,c)+dot(-12,-163,13,disc,' stroke="'+dark+'" stroke-width="2"')+dot(12,-163,13,disc,' stroke="'+dark+'" stroke-width="2"')+dot(-11,-163,7.500,GOLD)+dot(11,-163,7.500,GOLD)+dot(-11,-163,4,INK)+dot(11,-163,4,INK)+'<path d="M-5-154h10l-5 11z" fill="#e0812a"/>'}
function owlBody(c,wing,mark){return '<path d="M-24-118C-48-118-64-130-76-150-52-150-30-142-18-130zM24-118C46-116 60-124 72-140 52-142 34-140 18-130z" fill="'+wing+'" stroke="'+wing+'" stroke-width="8" stroke-linejoin="round"/>'+torso(c,c,1,1)+'<path d="M-20-98l6 7 6-7M8-98l6 7 6-7M-6-84l6 7 6-7M-26-72l6 7 6-7M14-72l6 7 6-7M-6-58l6 7 6-7M-24-46l6 7 6-7M12-46l6 7 6-7" fill="none" stroke="'+mark+'" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/><path d="M-26-5h6M-16-5h6M10-5h6M20-5h6" stroke="#e0812a" stroke-width="9" stroke-linecap="round"/>'}
var WHO={
  snowman:{
    head:function(ring){return dot(0,-160,28,'#fff',ring?' stroke="#b9cbd4" stroke-width="2"':'')+'<path d="M8-133C28-140 32-160 22-176 24-156 16-142-2-134z" fill="#d5e6ea"/>'+eyes()+'<path d="M-2-161L25-155-2-151z" fill="#ee7b22"/>'+smile()},
    body:function(c){return '<path d="M-32-116L-74-146M-60-136l-4-16M-60-136l-16 2M32-116L70-134" stroke="#6b4226" stroke-width="6" stroke-linecap="round" fill="none"/>'+dot(0,-48,50,'#fff')+'<path d="M14-0C48-6 58-44 40-78 44-40 30-14-6-2z" fill="#d5e6ea"/>'+dot(0,-112,37,'#fff')+'<path d="M8-76C34-80 44-108 28-134 32-106 24-88-4-77z" fill="#d5e6ea"/>'+dot(0,-104,4,INK)+dot(0,-88,4,INK)+dot(0,-58,4.500,INK)},
    over:scarf},
  rabbit:{
    head:function(){return '<g fill="#b98a63"><ellipse cx="-15" cy="-206" rx="10" ry="32" transform="rotate(-10 -15 -206)"/><ellipse cx="17" cy="-206" rx="10" ry="32" transform="rotate(14 17 -206)"/></g><g fill="#f3b9b4"><ellipse cx="-15" cy="-208" rx="4.500" ry="22" transform="rotate(-10 -15 -206)"/><ellipse cx="17" cy="-208" rx="4.500" ry="22" transform="rotate(14 17 -206)"/></g>'+dot(0,-160,28,'#c89a72')+'<ellipse cx="1" cy="-149" rx="17" ry="12" fill="#f6e6d4"/>'+eyes()+'<path d="M-4-159h10l-5 6z" fill="#e0607a"/><path d="M1-153v4M-7-148c3 5 7 4 8 0 1 4 6 5 9 0" fill="none" stroke="'+INK+'" stroke-width="2.500" stroke-linecap="round"/>'},
    body:function(){return dot(44,-34,14,'#fff')+'<path d="M-26-112L-70-144M26-112L66-134" stroke="#b98a63" stroke-width="15" stroke-linecap="round"/><path d="M0-142C34-142 48-84 46-48 44-12 24-4 0-4S-44-12-46-48C-48-84-34-142 0-142z" fill="#c89a72"/><ellipse cx="0" cy="-58" rx="27" ry="42" fill="#f6e6d4"/><ellipse cx="-24" cy="-8" rx="24" ry="10" fill="#b98a63"/><ellipse cx="24" cy="-8" rx="24" ry="10" fill="#b98a63"/>'},
    over:kerchief},
  duck:{
    head:function(){return '<path d="M-4-186c-6-10 2-16 8-14-4 4 0 8 2 13z" fill="#f4c62d"/>'+dot(0,-160,28,'#ffd84a')+'<path d="M8-133C28-140 32-160 22-176 24-156 16-142-2-134z" fill="#f1bd2a"/>'+eyes()+'<path d="M-8-157c8-6 26-5 34 3-8 10-28 12-34-3z" fill="#f08326"/><path d="M-6-154c10 3 20 3 31 0" fill="none" stroke="#c45d12" stroke-width="2"/>'},
    body:function(){return '<path d="M-22-6h20M4-6h20" stroke="#f08326" stroke-width="11" stroke-linecap="round"/><path d="M-26-104C-50-112-62-128-72-146-58-142-34-136-22-122zM26-104C46-106 58-118 70-136 52-136 34-134 22-122z" fill="#f1bd2a" stroke="#f1bd2a" stroke-width="6" stroke-linejoin="round"/><path d="M0-144C26-144 34-116 46-88 60-52 48-10 0-10S-60-52-46-88C-34-116-26-144 0-144z" fill="#ffd84a"/><path d="M12-10C50-14 58-50 44-84 46-46 32-20-4-11z" fill="#f1bd2a"/>'},
    over:function(c){return ring(c)+'<path d="M-50-90C-36-112-26-120-22-134H22C28-116 38-108 50-86 30-70-30-70-50-90z" fill="#ffd84a"/>'}},
  fox:{
    head:function(){return '<path d="M-29-166l-3-38 28 16zM29-166l3-38-28 16z" fill="#d9661f"/><path d="M-25-178l-2-16 13 9zM25-178l2-16-13 9z" fill="#4a2a1c"/>'+dot(0,-160,28,'#e8782c')+'<path d="M-28-158C-16-162-6-152 0-142 6-152 16-162 28-158 26-140 14-132 0-132S-26-140-28-158z" fill="#fff6ea"/>'+eyes()+'<ellipse cx="0" cy="-148" rx="5" ry="4" fill="'+INK+'"/><path d="M-8-141c5 4 11 4 16 0" fill="none" stroke="'+INK+'" stroke-width="2.500" stroke-linecap="round"/>'},
    body:function(){return '<path d="M30-20C78-14 96-50 82-92 74-66 56-62 34-50z" fill="#e8782c"/><path d="M82-92C90-70 88-56 82-44 76-54 70-60 64-66 72-72 78-80 82-92z" fill="#fff6ea"/><path d="M-26-112L-58-136M26-112L56-126" stroke="#e8782c" stroke-width="14" stroke-linecap="round"/><path d="M-58-136L-72-146M56-126L68-134" stroke="#4a2a1c" stroke-width="14" stroke-linecap="round"/><path d="M0-142C32-142 44-84 42-48 40-12 22-4 0-4S-40-12-42-48C-44-84-32-142 0-142z" fill="#e8782c"/><ellipse cx="0" cy="-72" rx="22" ry="44" fill="#fff6ea"/><ellipse cx="-20" cy="-8" rx="21" ry="9" fill="#4a2a1c"/><ellipse cx="20" cy="-8" rx="21" ry="9" fill="#4a2a1c"/>'},
    over:scarf},
  penguin:{
    head:function(){return dot(0,-160,28,'#2b3a5c')+dot(-10,-160,15,'#fff')+dot(11,-160,15,'#fff')+'<ellipse cx="0" cy="-147" rx="18" ry="11" fill="#fff"/>'+eyes()+'<path d="M-9-157c6-5 13-5 19 0l-9 11z" fill="#f2912b"/>'+dot(-18,-154,4,'#f9c3b4')+dot(19,-154,4,'#f9c3b4')},
    body:function(){return '<path d="M-26-116C-46-118-62-130-74-148-54-146-34-140-20-130zM26-116C46-116 58-124 70-138 52-140 34-138 20-130z" fill="#2b3a5c" stroke="#2b3a5c" stroke-width="7" stroke-linejoin="round"/>'+torso('#2b3a5c','#fff',32,54)+paws('#f2912b')},
    over:scarf},
  bear:{
    head:function(){return bearHead('#e9f0f8','#a9bfd8','#fff')},
    body:function(){return arms('#bccde1')+torso('#dbe6f2','#fff',28,42)+paws('#bccde1')},
    over:scarf},
  brownbear:{
    head:function(){return bearHead('#8f5d3a','#6e442a','#d9b48c')},
    body:function(){return arms('#7d4f31')+torso('#8f5d3a','#c99a6e',28,42)+paws('#6e442a')},
    over:scarf},
  yeti:{
    head:function(){return '<path d="M-22-178c-12-4-16-14-14-24 6 8 14 10 22 12zM22-178c12-4 16-14 14-24-6 8-14 10-22 12z" fill="#e9dcc0"/>'+shag(0,-160,27,27,18,6,'#a9dcf2')+'<path d="M-19-172c6-7 32-7 38 0 6 14 2 30-19 32-21-2-25-18-19-32z" fill="#5f86bd"/>'+dot(-9,-165,6,'#fff')+dot(10,-165,6,'#fff')+dot(-8,-165,3,INK)+dot(9,-165,3,INK)+'<path d="M-12-152h25c-2 10-23 10-25 0z" fill="'+INK+'"/><path d="M-9-152l3 6 3-6M4-152l3 6 3-6" fill="#fff"/>'},
    body:function(){return '<path d="M-26-112L-66-140M26-112L62-130" stroke="#8fcbe6" stroke-width="22" stroke-linecap="round"/>'+dot(-72,-145,9,'#5f86bd')+dot(69,-134,9,'#5f86bd')+shag(0,-72,46,68,30,8,'#a9dcf2')+'<path d="M-18-84l6 8 6-8M4-70l6 8 6-8M-14-50l6 8 6-8M8-102l5 7 5-7" fill="none" stroke="#7fbfde" stroke-width="3"/><ellipse cx="-22" cy="-8" rx="23" ry="10" fill="#5f86bd"/><ellipse cx="22" cy="-8" rx="23" ry="10" fill="#5f86bd"/>'},
    over:scarf},
  owl:{head:function(){return owlHead('#f7f5ef','#c9c2b4','#fff')},body:function(){return owlBody('#f7f5ef','#ded8ca','#b7ae9c')},over:scarf},
  brownowl:{head:function(){return owlHead('#a8703f','#7c4c26','#f0d9b4')},body:function(){return owlBody('#a8703f','#7c4c26','#f0d9b4')},over:scarf},
  lamb:{
    head:function(){return '<ellipse cx="-29" cy="-158" rx="12" ry="6" fill="#4a3d46" transform="rotate(-18 -29 -158)"/><ellipse cx="29" cy="-158" rx="12" ry="6" fill="#4a3d46" transform="rotate(18 29 -158)"/>'+fluff(0,-164,20,20,9,11,'#fff8ee')+'<path d="M-18-170c8-6 28-6 36 0 4 18-4 36-18 36s-22-18-18-36z" fill="#4a3d46"/>'+dot(-8,-162,5,'#fff')+dot(9,-162,5,'#fff')+dot(-7,-162,2.600,INK)+dot(8,-162,2.600,INK)+'<path d="M-5-149c3 4 8 4 11 0" fill="none" stroke="#f3b9b4" stroke-width="3" stroke-linecap="round"/>'},
    body:function(){return arms('#4a3d46')+'<path d="M-18-4v-26M18-4v-26" stroke="#4a3d46" stroke-width="14" stroke-linecap="round"/>'+fluff(0,-78,34,48,14,15,'#fff8ee')+'<path d="M-20-80c0-10 14-10 14 0M6-58c0-10 14-10 14 0M-16-46c0-9 12-9 12 0M4-98c0-9 12-9 12 0" fill="none" stroke="#e2d5c3" stroke-width="3" stroke-linecap="round"/>'},
    over:kerchief},
  frog:{
    head:function(){return '<ellipse cx="0" cy="-156" rx="33" ry="25" fill="#63b04a"/>'+dot(-19,-172,12,'#63b04a')+dot(19,-172,12,'#63b04a')+dot(-19,-172,8,'#fff')+dot(19,-172,8,'#fff')+dot(-17,-171,4,INK)+dot(17,-171,4,INK)+'<path d="M-20-152c10 12 30 12 40 0" fill="none" stroke="#2f5d25" stroke-width="3.500" stroke-linecap="round"/>'+dot(-24,-153,4,'#f3a59b')+dot(24,-153,4,'#f3a59b')},
    body:function(){return arms('#529a3c')+torso('#63b04a','#d8efb0',28,44)+'<path d="M-44-6h34M10-6h34" stroke="#529a3c" stroke-width="13" stroke-linecap="round"/>'},
    over:kerchief},
  hedgehog:{
    head:function(){return shag(0,-163,29,28,20,9,'#6b4a33')+'<path d="M-20-172c8-6 32-6 40 0 6 18-4 38-20 38s-26-20-20-38z" fill="#f0d3a8"/>'+eyes()+dot(0,-150,5,INK)+'<path d="M-7-143c4 4 10 4 14 0" fill="none" stroke="'+INK+'" stroke-width="2.500" stroke-linecap="round"/>'},
    body:function(){return shag(0,-72,48,66,30,10,'#6b4a33')+arms('#e0bd8c')+'<ellipse cx="0" cy="-64" rx="32" ry="54" fill="#f0d3a8"/>'+paws('#c99a6a')},
    over:kerchief},
  seal:{
    head:function(){return dot(0,-160,28,'#8d9bb0')+'<ellipse cx="-8" cy="-150" rx="11" ry="9" fill="#dfe5ee"/><ellipse cx="9" cy="-150" rx="11" ry="9" fill="#dfe5ee"/>'+eyes()+'<ellipse cx="0" cy="-157" rx="6" ry="4.500" fill="'+INK+'"/><path d="M-14-149l-18-3M-14-146l-17 3M15-149l18-3M15-146l17 3" stroke="#fff" stroke-width="2"/>'},
    body:function(){return '<path d="M-24-112C-46-112-62-128-74-148-54-144-32-138-18-128zM24-112C46-112 58-122 70-138 52-138 34-136 18-128z" fill="#76859c" stroke="#76859c" stroke-width="8" stroke-linejoin="round"/><path d="M0-10C-16-2-36 0-50-10-36-22-16-26 0-18 16-26 36-22 50-10 36 0 16-2 0-10z" fill="#76859c"/>'+torso('#8d9bb0','#dfe5ee',27,46)},
    over:ring},
  crab:{
    head:function(){return '<path d="M-10-184v-10M10-184v-10" stroke="#c93a2b" stroke-width="5"/>'+dot(0,-160,28,'#e5513e')+dot(-10,-167,8,'#fff')+dot(11,-167,8,'#fff')+dot(-9,-166,4,INK)+dot(10,-166,4,INK)+smile()+dot(-20,-154,4,'#f7a08f')+dot(21,-154,4,'#f7a08f')},
    body:function(){var claw='<path d="M0 8C-16 6-20-14-8-24-6-14-2-10 2-10 6-14 8-18 8-26 22-18 18 6 0 8z" fill="#e5513e"/>';return '<path d="M-26-108L-66-134M26-108L64-124" stroke="#c93a2b" stroke-width="12" stroke-linecap="round"/><g transform="translate(-72,-144) rotate(-25)">'+claw+'</g><g transform="translate(70,-130) rotate(25)">'+claw+'</g><path d="M-44-50l-22 10-6 34M-40-34l-12 12-4 18M44-50l22 10 6 34M40-34l12 12 4 18" fill="none" stroke="#c93a2b" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M0-140C36-140 58-96 54-54 50-18 26-10 0-10S-50-18-54-54C-58-96-36-140 0-140z" fill="#e5513e"/><path d="M-30-40c18 10 42 10 60 0M-26-26c16 7 36 7 52 0" fill="none" stroke="#f7a08f" stroke-width="4" stroke-linecap="round"/>'},
    over:kerchief},
  scarecrow:{
    head:function(){return '<path d="M-3-184l2-10h7l-1 10z" fill="#5d6b2c"/><ellipse cx="0" cy="-160" rx="31" ry="27" fill="#ec8426"/><path d="M0-187c-12 12-12 42 0 54M0-187c12 12 12 42 0 54M-18-181c-12 12-12 32 0 42M18-181c12 12 12 32 0 42" fill="none" stroke="#c9641a" stroke-width="2.500"/><path d="M-17-163l7-10 7 10zM4-163l7-10 7 10zM-4-156l4-6 4 6z" fill="#4a2a1c"/><path d="M-18-151c10 5 26 5 37 0-4 14-32 14-37 0z" fill="#4a2a1c"/><path d="M-8-149h6v5h-6zM5-143h6v-5h-6z" fill="#ec8426"/>'},
    body:function(c){return '<path d="M-66-140l-14-10M-66-140l-16 2M-66-140l-4-14M62-130l14-8M62-130l15 4M62-130l6-14M-22-8l-6 8M-16-8v8M16-8v8M22-8l6 8" stroke="#e8c45c" stroke-width="5" stroke-linecap="round"/><path d="M-24-116L-64-139M24-116L60-129" stroke="#4f7d8f" stroke-width="20"/><path d="M-32-60h28v52h-24zM32-60H4v52h24z" fill="#6e4a35"/><path d="M-30-134h60l6 78h-72z" fill="#4f7d8f"/><path d="M-32-112h64M-34-88h68M-36-66h72M-14-134v78M14-134v78" stroke="#fff" stroke-width="3" opacity=".45"/><path d="M8-92h18v18H8z" fill="#f2b230"/>'},
    over:scarf}
};
/* ---------- trees and other scenery: standing on 0,0, about 190 tall ---------- */
function round(a,b){return '<path d="M-8 2l3-90h10l3 90z" fill="#6b4630"/><path d="M0-60L26-96M0-44L-24-84" stroke="#6b4630" stroke-width="6"/>'+dot(-30,-104,32,b)+dot(32,-108,32,b)+dot(0,-142,42,a)+dot(-20,-96,26,a)+dot(20,-92,24,a)}
var TREES={
  igloo:function(){return '<path d="M-92 2C-92-74-48-100 0-100S92-74 92 2z" fill="#f3f8fd"/><path d="M-88-28H88M-76-56H76M-46-84H46M-40-28v30M40-28v30M-62-56v28M0-56v28M62-56v28M-30-84v28M30-84v28" fill="none" stroke="#b5cbe4" stroke-width="3.500"/><path d="M-34 2v-28c0-44 68-44 68 0V2z" fill="#dbe7f4"/><path d="M-22 2v-24c0-30 44-30 44 0V2z" fill="#ffcf6b"/>'},
  fir:function(lit,star){var t='<path d="M-7-20h14v22h-14z" fill="#5a3a22"/><path d="M0-190l34 62h-16l30 52h-20l34 60h-124l34-60h-20l30-52h-16z" fill="#1a5a43"/><path d="M0-190l34 62c-12 6-20-6-30 0-12 6-24-4-38 0z" fill="#eef6f5"/><path d="M18-128l30 52c-14 6-22-4-32 0 6-20 4-36 2-52zM28-76l34 60c-12 6-26-4-38 0 8-20 8-40 4-60z" fill="#eef6f5" opacity=".85"/>',i,
    B=star?[[-10,-120,RED],[8,-100,GOLD],[-24,-72,GOLD],[6,-60,RED],[-34,-28,RED],[-6,-26,GOLD]]:[[-10,-120,'#bfe6ff'],[8,-100,'#fff'],[-24,-72,'#fff'],[6,-60,'#bfe6ff'],[-34,-28,'#bfe6ff'],[-6,-26,'#fff']];
    if(lit)for(i=0;i<B.length;i++)t+=dot(B[i][0],B[i][1],star?6:4.500,B[i][2],' class="lamp" style="animation-delay:-'+i*.7+'s"');
    if(lit&&star)t+='<path transform="translate(0,-194)" d="M0-16l4.700 9.500L15-5l-7.500 7.300L9.300 13 0 8l-9.300 5 1.800-10.700L-15-5l10.300-1.500z" fill="'+GOLD+'"/>';
    return t},
  blossom:function(lit){var t=round('#f7b6cf','#ec95b8'),B=[[-34,-112],[-8,-150],[18,-130],[34,-104],[-12,-104],[10,-164]],i;for(i=0;i<(lit?6:3);i++)t+=flower(B[i][0],B[i][1],5,'#fff');return t},
  hut:function(lit){var c=lit?RED:BLUE,s='<path d="M-44 2v-92h88v92z" fill="#fff"/>',i;for(i=0;i<4;i++)s+='<path d="M'+(-44+i*24)+' 2v-92h12v92z" fill="'+c+'"/>';return s+'<path d="M-54-86L0-136l54 50z" fill="'+c+'"/><path d="M-54-86L0-136l54 50" fill="none" stroke="#fff" stroke-width="7"/><path d="M-16 2v-58h32v58z" fill="'+CREAM+'"/>'+dot(9,-26,3,INK)},
  oak:function(lit){var t=round('#e0862c','#c65a1e'),B=[[-34,-112,20],[-8,-150,-30],[18,-130,50],[34,-104,10],[-12,-104,70],[10,-164,0]],i;for(i=0;i<(lit?6:3);i++)t+=leaf(B[i][0],B[i][1],8,B[i][2],GOLD);return t}
};
/* ---------- themes ----------
   sky: top and bottom; hills: back and front; ground: strip under the podium; lid: snow, grass, sand or leaves on top of each podium;
   band, accent, glow, dark, foot: scoreboard border, its red-style figures, the gold word in the title, page edge and shadow, small print.
   who: the cast, in player order; look: hats and scarves. look(i) pairs them so the first 25 players all differ, and a player keeps theirs on every screen. */
var THEMES={
  christmas:{name:'Christmas',who:['snowman'],tree:'fir',star:1,hat:'santa',sky:['#0d2f3c','#3b7f8b'],night:1,hills:['#a9cdd3','#dcebec'],ground:'#fff',lid:'#fff',col:[RED,GREEN,BLUE],ribbon:1,
    look:[['top',RED],['santa',GREEN],['bobble',BLUE],['elf',RED],['muffs',GOLD]],lamps:[RED,GOLD,'#4fb286','#fff'],fall:'snow',snowy:1,band:RED,accent:'#b8231a',glow:'#ffcf5a',dark:'#0b2731',page:'#123c4a',foot:'#1b3b45'},
  winter:{name:'Winter',who:['yeti','penguin','bear','owl','snowman'],tree:'fir',hat:'bobble',sky:['#1b2450','#8c9fd0'],night:1,moon:1,aurora:1,far:'igloo',ice:1,hills:['#aebfe0','#e1e9f6'],ground:'#fff',lid:'#fff',col:['#2d5fa8','#3b7c8f','#6a559e'],
    look:[['top',BLUE],['bobble',PINK],['trapper',GREEN],['muffs',ORANGE],['flat','#5b5f86']],lamps:['#bfe6ff','#fff','#8cc4f5','#fff'],fall:'snow',snowy:1,band:'#2d5596',accent:'#23508f',glow:'#a8dcff',dark:'#121938',page:'#1f2957',foot:'#22305a'},
  spring:{name:'Spring',who:['rabbit','lamb','frog','duck','hedgehog'],tree:'blossom',hat:'daisy',sky:['#2b7ba6','#cdeee6'],sun:1,hills:['#a9d383','#8cc46a'],ground:'#6fae52',lid:'#7fbf5a',col:['#b5406f','#2f7d5b','#7a5aa6'],
    look:[['crown',PINK],['rain',GOLD],['straw',GREEN],['daisy',PINK],['cap',BLUE]],lamps:['#f58fb4','#fff','#ffe169','#8fd0ee'],flags:1,fall:'petal',band:'#3a8450',accent:'#a82a62',glow:'#ffe169',dark:'#1d5876',page:'#8cc46a',foot:'#1d3a1c'},
  summer:{name:'Summer',who:['duck','crab','seal','penguin','frog'],tree:'hut',low:1,hat:'straw',sky:['#0b76ab','#c4ecf4'],sun:1,gulls:1,hills:['#2a98b8','#f5e0a9'],ground:'#ecd08c',lid:'#f2d892',col:['#cf3f36','#157f8c','#2f62a8'],
    look:[['shades',RED],['straw',BLUE],['cap',GREEN],['bucket',PINK],['top',ORANGE]],lamps:[RED,'#fff',BLUE,'#fff'],flags:1,fall:'bubble',band:'#0f6f9c',accent:'#0f6590',glow:'#ffe169',dark:'#084e73',page:'#f5e0a9',foot:'#4a3a12'},
  autumn:{name:'Autumn',who:['fox','hedgehog','brownowl','scarecrow','brownbear'],tree:'oak',hat:'leaves',sky:['#4b2b4c','#f2a766'],sun:1,hills:['#c28246','#dfa65e'],ground:'#c47f36',lid:'#d98b2b',col:['#a5391c','#5d6b2c','#7b4460'],
    look:[['leaves',RED],['bobble',GREEN],['flat','#6e4a35'],['wizard','#6a4a8c'],['straw',BLUE]],lamps:[GOLD,ORANGE,'#ffe2a0',RED],fall:'leaf',band:'#a5441a',accent:'#a03c16',glow:'#ffd27a',dark:'#321b33',page:'#dfa65e',foot:'#3c2010'}
};
function look(i){var w=T.who,k=T.look[(i+Math.floor(i/5))%5];return{who:w[i%w.length],hat:k[0],c:k[1]}}
/* December is Christmas; otherwise UK seasons by calendar month */
function season(d){var m=d.getMonth();return m===11?'christmas':m<2?'winter':m<5?'spring':m<8?'summer':'autumn'}
var T=THEMES.winter;
/* ---------- the scene, all drawn from the theme T ---------- */
var MEEPLE='<path d="M0-22c6 0 9 5 8 10 8 2 16 5 16 9 0 4-6 5-11 5 2 6 6 11 9 17H4L0 12-4 19h-18c3-6 7-11 9-17-5 0-11-1-11-5 0-4 8-7 16-9-1-5 2-10 8-10z" fill="FILL"/>';
/* a meeple in the season's hat, feet at y=19 */
function meeple(c){var h=T.hat==='santa'||T.hat==='bobble'?(c===RED?GREEN:RED):T.hat==='daisy'?'#fff':RED;return MEEPLE.replace('FILL',c)+'<g transform="translate(0,37) scale(.34)">'+HATS[T.hat](h)+'</g>'}
function stand(x,y,s,g){return '<g transform="translate('+x+','+(y-19*s)+') scale('+s+')">'+g+'</g>'}
function die(c,n){var P={1:[[0,0]],3:[[-8,-8],[0,0],[8,8]],5:[[-8,-8],[8,-8],[0,0],[-8,8],[8,8]],6:[[-8,-9],[-8,0],[-8,9],[8,-9],[8,0],[8,9]]}[n],s='<rect x="-16" y="-16" width="32" height="32" rx="6" fill="'+c+'"/>',i;for(i=0;i<P.length;i++)s+=dot(P[i][0],P[i][1],3.200,c==='#fff'?T.accent:'#fff');return s}
function dice(c,n){return '<g transform="translate(0,3)">'+die(c,n)+(T.snowy?'<path d="M-17-10c-2-9 6-12 17-11s19 2 17 11c-4 5-7-1-11 1s-6 5-11 0-7 4-12-1z" fill="#eef6f5"/>':'')+'</g>'}
var TROPHY='<path d="M-13-22h26c0 18-4 27-13 29-9-2-13-11-13-29z" fill="'+GOLD+'"/><path d="M-13-18c-12-1-10 14 3 15M13-18c12-1 10 14-3 15" fill="none" stroke="'+GOLD+'" stroke-width="4"/><path d="M-3 6h6v8h8v6h-22v-6h8z" fill="'+GOLD+'"/>';
function figure(o){var w=WHO[o.who];return '<g transform="translate('+o.x+','+o.y+') scale('+(o.flip?-o.s:o.s)+','+o.s+')"><ellipse cx="0" cy="-2" rx="58" ry="9" fill="'+T.dark+'" opacity=".22"/>'+w.body(o.c)+w.head()+w.over(o.c)+HATS[o.hat](o.c)+(o.item?'<g transform="translate(78,-142) scale('+(o.flip?-1.25:1.25)+',1.25)">'+o.item+'</g>':'')+'</g>'}
function head(i){var k=look(i);return '<svg viewBox="-46 -240 96 112" aria-hidden="true">'+WHO[k.who].head(1)+HATS[k.hat](k.c)+'</svg>'}
function tree(x,y,s,lit){return '<g transform="translate('+x+','+y+') scale('+s+')">'+TREES[T.tree](lit,T.star)+'</g>'}
function backdrop(){var s='<svg width="100%" height="100%" viewBox="0 0 1000 1600" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+T.sky[0]+'"/><stop offset=".55" stop-color="'+T.sky[1]+'"/></linearGradient></defs><rect width="1000" height="1600" fill="url(#sky)"/>',i,y=T.low?870:800,P=[[70,0,.75],[170,-30,.55],[930,-30,.8],[835,-25,.55],[610,0,.5],[400,-35,.45]];
  if(T.night)for(i=0;i<46;i++)s+=dot(i*379%1000,i*233%720,1.500+i%3,'#fff',' opacity=".6"');
  if(T.aurora)s+='<g transform="translate(0,120)" fill="none" stroke-linecap="round" opacity=".6"><path class="lamp" d="M-40 470C160 330 300 560 520 430S860 340 1060 470" stroke="#5fe0b0" stroke-width="70" opacity=".55"/><path class="lamp" style="animation-delay:-1.5s" d="M-40 560C200 430 360 650 580 530S880 450 1060 580" stroke="#6fc8f0" stroke-width="46" opacity=".55"/><path d="M-40 400C200 260 340 470 560 350S880 280 1060 380" stroke="#b48af0" stroke-width="34" opacity=".5"/></g>';
  if(T.moon)s+=dot(760,560,46,'#f4f1da')+dot(780,548,42,T.sky[1],' opacity=".55"');
  if(T.sun)s+=dot(770,735,74,'#fff3b8',' opacity=".35"')+dot(770,735,50,'#ffe58a');
  if(T.gulls)s+='<path d="M200 560q16-16 30 0 14-16 30 0M320 610q12-12 22 0 10-12 22 0M600 540q12-12 22 0 10-12 22 0" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>';
  s+=T.low?'<path d="M0 760H1000V1600H0z" fill="'+T.hills[0]+'"/><path d="M60 790h120M320 800h90M560 785h140M820 805h100" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5"/>':'<path d="M0 800C180 700 330 740 520 780 700 810 850 700 1000 740V1600H0z" fill="'+T.hills[0]+'"/>';
  if(T.low)s+='<path d="M0 850C220 820 420 845 620 840 780 836 900 820 1000 840V1600H0z" fill="'+T.hills[1]+'"/>';
  for(i=0;i<P.length;i++)s+=tree(P[i][0],y+(T.low?P[i][1]*.3:P[i][1]),P[i][2],T.low&&i%2);
  return s+(T.low?'':'<path d="M0 900C220 800 420 860 620 850 780 840 900 810 1000 850V1600H0z" fill="'+T.hills[1]+'"/>')+'</svg>'}
function lights(){var s='<svg id="lights" viewBox="0 0 600 78">',x,i,C=T.lamps,t,y;
  for(i=0;i<4;i++)s+='<path d="M'+i*150+' 6q75 42 150 0" fill="none" stroke="'+T.dark+'" stroke-width="3"/>';
  for(i=0;i<20;i++){x=15+i*30;t=(x%150)/150;y=6+2*t*(1-t)*42;s+=T.flags?'<path d="M'+(x-11)+' '+y+'h22l-11 22z" fill="'+C[i%4]+'"/>':'<ellipse class="lamp" style="animation-delay:-'+(i%4)*.75+'s" cx="'+x+'" cy="'+(y+9)+'" rx="5.500" ry="8" fill="'+C[i%4]+'"/>'}
  function hang(x,len,g){return '<g transform="translate('+x+',6)"><g class="sway" style="animation-delay:-'+x%5+'s"><path d="M0 0V'+len+'" stroke="'+CREAM+'" stroke-width="1.500"/><g transform="translate(0,'+(len+14)+')">'+g+'</g></g></g>'}
  s+=hang(24,30,'<g transform="rotate(12)">'+die('#fff',5)+'</g>')+hang(150,30,meeple(RED))+hang(300,20,'<g transform="rotate(-10) scale(.9)">'+dice(T.col[0],6)+'</g>')+hang(450,30,meeple(GOLD))+hang(576,30,'<g transform="rotate(-12)">'+die('#fff',3)+'</g>');
  return s+'</svg>'}
/* jumper-style border: rows of stitches */
function knit(){var R=['x...x...x...','.x.x.x.x.x.x','..x...x...x.','xx.xxx.xxx.x'],s='<svg class="knit" preserveAspectRatio="xMidYMid slice" viewBox="0 0 600 30"><rect width="600" height="30" fill="'+T.band+'"/><path d="',c,r;for(r=0;r<4;r++)for(c=0;c<100;c++)if(R[r].charAt(c%12)==='x')s+='M'+c*6+' '+(4+r*6)+'l3 2.500 3-2.500v3l-3 2.500-3-2.500z';return s+'" fill="'+CREAM+'"/></svg>'}
function podium(x,top,w,c,p){var s='<g transform="translate('+x+','+top+')"><rect x="'+-w/2+'" y="0" width="'+w+'" height="'+(440-top)+'" fill="'+c+'"/>'+(T.ribbon?'<path d="M-9 0h18v'+(440-top)+'h-18z" fill="#fff" opacity=".25"/>':'<path d="M'+-w/2+' 0h10v'+(440-top)+'h-10zM'+(w/2-10)+' 0h10v'+(440-top)+'h-10z" fill="#fff" opacity=".16"/>')+'<path d="M'+(-w/2-6)+' -4c10-10 24 0 34-4s26-6 40 0 30-6 44 0 26-4 '+(w-106)+' 2v14c-14 10-20-2-32 4s-22 8-34 0-26 2-38 4-26-8-'+(w-92)+'-4z" fill="'+T.lid+'"/>',i;
  if(T.ice)s+='<path d="M-76 12l5 26 5-26zM-58 12l4 15 4-15zM46 12l4 17 4-17zM62 12l6 30 6-30z" fill="#fff" opacity=".9"/><path d="M-60 '+(428-top)+'l38-60h14l-38 60z" fill="#fff" opacity=".14"/>';
  if(T.fall==='petal')for(i=0;i<4;i++)s+=flower(-72+i*48,2+i%2*4,4.500,i%2?'#fff':'#ffd1e0');
  if(T.fall==='leaf')for(i=0;i<5;i++)s+=leaf(-74+i*37,2+i%2*5,8,i*50,i%2?RED:GOLD);
  if(p&&p.img)s+='<rect x="-41" y="15" width="82" height="'+Math.min(82,418-top)+'" rx="4" fill="#fff"/><image x="-37" y="19" width="74" height="'+Math.min(74,410-top)+'" xlink:href="'+esc(p.img)+'"/>';
  else if(p)s+='<text y="42" text-anchor="middle" fill="#fff" font-weight="900" font-size="'+fit(p.name,w-14,27)+'">'+esc(p.name)+'</text><text y="70" text-anchor="middle" fill="#fff" font-size="21">'+p.sub+'</text>';
  return s+'</g>'}
function scene(L){
  var s='<svg xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 600 440" preserveAspectRatio="xMidYMax meet" font-family="Grandstander,Trebuchet MS,sans-serif" font-weight="700">',spot=[[300,1],[108,2],[492,3]],i,p,r,top,sc,o,k;
  s+=tree(30,300,.8,1)+(T.far?'<g transform="translate(560,300)">'+TREES[T.far]()+'</g>':tree(572,300,.8,1));
  /* behind the podium: whoever is 4th to 7th, or spare characters */
  function friend(n,x,y,s,flip){var q=L[n],k=look(q&&q.h!==undefined?q.h:n);return figure({who:k.who,hat:k.hat,c:k.c,x:x,y:y,s:s,flip:flip})}
  s+=friend(5,105,225,.26)+friend(6,500,222,.26,1)+friend(3,205,262,.42)+friend(4,396,258,.42,1);
  for(i=2;i>=0;i--){p=L[i];r=p?p.r:i+1;if(p&&p.t)r=i+1;top=r===1?290:r===2?325:350;sc=r===1?1:r===2?.86:.78;
    o=[{item:TROPHY},{item:meeple(RED),flip:1},{item:die('#fff',5)}][i];k=look(p&&p.h!==undefined?p.h:i);o.who=k.who;o.hat=k.hat;o.c=k.c;
    if(!(p&&r===1&&p.w)&&i===0)o.item=die('#fff',6);
    if(i&&p&&r===1&&p.w)o.item=TROPHY;
    o.x=spot[i][0];o.y=top;o.s=sc;s+=podium(spot[i][0],top,176,T.col[i],p)+figure(o)+(i===0?stand(366,top,.95,meeple(BLUE))+stand(234,top,.95,meeple(GOLD)):i===1?stand(42,top,.85,meeple(RED)):stand(559,top,.85,meeple(GREEN)))}
  s+=stand(12,430,1.1,meeple(GOLD))+stand(204,430,.95,meeple(GOLD))+stand(396,430,.95,meeple(CREAM))+stand(590,430,1.1,meeple(RED))+stand(-34,432,1.1,dice(T.col[0],5))+stand(636,432,1.1,dice('#fff',6))+stand(-84,432,1.3,meeple(RED))+(T.ice?'<g transform="translate(690,428) rotate(-6)"><path d="M-44-14h74M-34-14v12M22-14v12M-48 0h78c12 0 16-8 14-16" fill="none" stroke="#8a5a3a" stroke-width="6" stroke-linecap="round"/>'+stand(-8,-14,1.3,meeple(GREEN))+'</g>':stand(684,432,1.3,meeple(GREEN)));
  return s+'<path d="M-900 432C-500 416-200 424 0 428 160 418 260 436 380 428 480 420 560 430 600 428 900 420 1200 424 1500 432V470H-900z" fill="'+T.ground+'"/></svg>'}
/* snow, petals, leaves or bubbles drifting over the page */
function falling(){var h='',i,z,t,c,f=T.fall,n=f==='snow'?34:f==='bubble'?12:20;for(i=0;i<n;i++){z=3+i%4*2;t=24-z*1.5;c='';if(f==='petal'||f==='leaf'){z+=6;c='border-radius:80% 10% 80% 10%;background:'+(f==='petal'?['#ffd1e0','#fff','#f58fb4'][i%3]:[GOLD,ORANGE,RED][i%3])+';'}if(f==='bubble'){z+=8;c='background:rgba(255,255,255,.25);border:2px solid rgba(255,255,255,.7);-webkit-animation-direction:reverse;animation-direction:reverse;'}
  h+='<i style="'+c+'left:'+(i*61.8%104-4).toFixed(1)+'%;width:'+z+'px;height:'+z+'px;-webkit-animation-duration:'+t+'s;animation-duration:'+t+'s;-webkit-animation-delay:-'+(i*7.3%24).toFixed(1)+'s;animation-delay:-'+(i*7.3%24).toFixed(1)+'s"></i>'}return h}
/* the page colours that depend on the theme (no CSS variables, for old browsers) */
function themeCSS(){return 'body{background:'+T.page+'}h1{text-shadow:0 3px 0 '+T.dark+',0 0 10px '+T.dark+'}h1 span{color:'+T.glow+'}#board{box-shadow:0 6px 0 '+T.dark+'}td.w,th.h,.gh,.gi b{color:'+T.accent+'}#foot{color:'+T.foot+'}'}
