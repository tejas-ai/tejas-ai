'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const DAY=86400000;
const iso=d=>new Date(d).toISOString().slice(0,10);
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function render(calendar,from,to){
 const start=Date.parse(from+'T00:00:00Z'),end=Date.parse(to+'T00:00:00Z');
 if(!calendar||!Array.isArray(calendar.weeks)||end-start!==364*DAY)throw Error('Invalid calendar or date range');
 const map=new Map();
 for(const w of calendar.weeks){
  if(!Array.isArray(w.contributionDays))throw Error('Invalid week');
  for(const d of w.contributionDays){
   if(!/^\d{4}-\d{2}-\d{2}$/.test(d.date)||!Number.isSafeInteger(d.contributionCount)||d.contributionCount<0)throw Error('Invalid day');
   if(d.date<from||d.date>to)continue;
   if(map.has(d.date))throw Error('Duplicate day');
   map.set(d.date,d.contributionCount);
  }
 }
 const days=Array.from({length:365},(_,i)=>map.get(iso(start+i*DAY)));
 if(days.some(n=>n===undefined))throw Error('Incomplete calendar');
 const total=days.reduce((a,b)=>a+b,0),active=days.filter(Boolean).length,max=Math.max(1,...days);
 const t=(x,y,s,size,c,anchor='start')=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+c+'" text-anchor="'+anchor+'" font-family="ui-monospace, Consolas, monospace">'+esc(s)+'</text>';
 const out=['<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="392" viewBox="0 0 1000 392" role="img" aria-label="'+esc(total+' API-visible contributions in '+active+' active days from '+from+' to '+to)+'"><title>Contribution city</title><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#070D19"/><stop offset="1" stop-color="#171129"/></linearGradient><radialGradient id="halo"><stop stop-color="#AD3B94" stop-opacity=".4"/><stop offset="1" stop-color="#AD3B94" stop-opacity="0"/></radialGradient></defs><rect x="1" y="1" width="998" height="390" rx="13" fill="url(#bg)" stroke="#33556C" stroke-width="2"/><ellipse cx="841" cy="120" rx="170" ry="100" fill="url(#halo)"/><circle cx="855" cy="108" r="35" fill="#E868BA" opacity=".8"/><path d="M821 117h68m-60 9h52" stroke="#30193F" stroke-width="3"/>'];
 out.push(t(24,29,'$ render-city --days 365',17,'#52F1F2'),t(976,29,'GITHUB API / WEEKLY SYNC',14,'#A0B4C9','end'),t(24,74,total.toLocaleString('en-US')+' contributions',27,'#F2F6FD'),t(24,99,active+' active days / '+from+' — '+to,15,'#A0B4C9'),'<path d="M30 220L883 220 975 330 126 330Z" fill="#102137" stroke="#34607B"/><path d="M30 220L126 330H975" fill="none" stroke="#52F1F2" stroke-opacity=".65"/>');
 for(let row=0;row<7;row++)for(let week=0;week<53;week++){
  const i=week*7+row,count=days[i];if(!count)continue;
  const x=36+week*16+row*14,y=230+row*15,w=10,d=7,dy=4,h=9+Math.round(88*Math.sqrt(count/max)),top=y-h,c=count/max>.5?'#FF79C8':'#52F1F2';
  out.push('<g><title>'+esc(iso(start+i*DAY)+': '+count+' contributions')+'</title><path d="M'+x+' '+top+'l'+w+' '+dy+'v'+h+'l-'+w+' -'+dy+'Z" fill="#172942" stroke="'+c+'" stroke-opacity=".7" stroke-width=".7"/><path d="M'+(x+w)+' '+(top+dy)+'l'+d+' -'+dy+'v'+h+'l-'+d+' '+dy+'Z" fill="#0B1729" stroke="'+c+'" stroke-opacity=".45" stroke-width=".6"/><path d="M'+x+' '+top+'l'+w+' '+dy+' '+d+' -'+dy+' -'+w+' -'+dy+'Z" fill="'+c+'" opacity=".8"/>');
  for(let j=0;j<Math.floor(h/8);j++)out.push('<path d="M'+(x+3)+' '+(top+7+j*8)+'h4" stroke="'+c+'" stroke-width="2" opacity=".8"/>');
  out.push('</g>');
 }
 out.push('<path d="M24 342H976" stroke="#294459"/>',t(24,361,'ONE BUILDING PER ACTIVE DAY / HEIGHT SCALED BY ACTIVITY',13,'#52F1F2'),t(24,379,'API-visible counts may differ from your signed-in profile.',13,'#A0B4C9'),'</svg>');
 return out.join('');
}
function selfTest(){
 const from='2025-12-17',to='2026-12-16',start=Date.parse(from+'T00:00:00Z');
 const days=Array.from({length:365},(_,i)=>({date:iso(start+i*DAY),contributionCount:i===0?2:i===364?7:0}));
 const svg=render({weeks:[{contributionDays:days}]},from,to);
 assert(svg.includes('9 contributions')&&svg.includes('2 active days')&&svg.includes('2026-12-16: 7 contributions')&&!svg.includes('NaN')&&svg.endsWith('</svg>'));
 assert.throws(()=>render({weeks:[]},from,to),/Incomplete/);
 assert.throws(()=>render({weeks:[{contributionDays:[...days,days[0]]}]},from,to),/Duplicate/);
 assert.throws(()=>render({weeks:[{contributionDays:[{...days[0],contributionCount:-1},...days.slice(1)]}]},from,to),/Invalid/);
 return '4 deterministic calendar checks passed';
}
async function main(){
 if(process.argv.includes('--self-test')){console.log(selfTest());return;}
 const token=process.env.GITHUB_TOKEN;if(!token)throw Error('Missing repository token');
 const to=iso(Date.now()-DAY),from=iso(Date.parse(to+'T00:00:00Z')-364*DAY);
 const response=await fetch('https://api.github.com/graphql',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','User-Agent':'tejas-ai-profile-refresh'},body:JSON.stringify({query:'query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){contributionsCollection(from:$from,to:$to){contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}',variables:{login:'tejas-ai',from:from+'T00:00:00Z',to:to+'T23:59:59Z'}}),signal:AbortSignal.timeout(20000)});
 if(!response.ok)throw Error('GitHub API HTTP '+response.status);
 const json=await response.json();
 if(json.errors?.length)throw Error('Calendar API unavailable to repository token; retaining previous artwork');
 const svg=render(json.data?.user?.contributionsCollection?.contributionCalendar,from,to);
 fs.writeFileSync('assets/exe-live-city.svg',svg+'\n','utf8');
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={render,selfTest};
