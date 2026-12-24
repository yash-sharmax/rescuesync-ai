// RescueSync AI — shared simulation + NLP + optimisation engine (backend)
const INCIDENTS=[
{id:1,name:"Vijay Nagar",lat:22.7533,lng:75.8937,type:"Building Collapse",people:14,sev:5,risk:10},
{id:2,name:"Rajwada",lat:22.7179,lng:75.8545,type:"Fire",people:8,sev:5,risk:9},
{id:3,name:"Palasia",lat:22.7244,lng:75.8839,type:"Flood",people:20,sev:4,risk:8},
{id:4,name:"Rau Bypass",lat:22.6420,lng:75.8100,type:"Road Accident",people:12,sev:4,risk:7},
{id:5,name:"Bhawarkuan",lat:22.6930,lng:75.8680,type:"Gas Leak",people:6,sev:4,risk:9},
{id:6,name:"Khajrana",lat:22.7280,lng:75.9120,type:"Fire",people:4,sev:3,risk:6},
{id:7,name:"Indore Railway Station",lat:22.7170,lng:75.8670,type:"Crowd Emergency",people:30,sev:5,risk:9},
{id:8,name:"Super Corridor",lat:22.7800,lng:75.8000,type:"Warehouse Fire",people:3,sev:3,risk:6},
{id:9,name:"Kanadia Bridge",lat:22.7100,lng:75.9500,type:"Flood",people:5,sev:3,risk:7},
{id:10,name:"Mhow Naka",lat:22.6800,lng:75.8300,type:"Chemical Spill",people:9,sev:4,risk:9}];
const REPORTS=[
{t:"Building collapsed near Vijay Nagar square, about 14 people trapped under debris, urgent help needed",src:"Citizen call"},
{t:"Vijay Nagar me building gir gayi hai, log fase hue hain, jaldi rescue bhejo",src:"WhatsApp"},
{t:"Collapse at Vijay Nagar, only 2 people inside, situation under control",src:"Social media"},
{t:"Major fire at Rajwada market, 8 people trapped on first floor, smoke everywhere",src:"Fire helpline"},
{t:"Rajwada fire spreading fast, shopkeepers trapped, need fire brigade",src:"Citizen call"},
{t:"Palasia underpass flooded, 20 people stuck in vehicles, water rising rapidly",src:"Traffic police"},
{t:"Heavy waterlogging Palasia, cars submerged, people waiting on roofs",src:"Citizen call"},
{t:"Multi vehicle accident Rau Bypass, 12 injured, ambulance needed immediately",src:"Highway patrol"},
{t:"Gas leak smell near Bhawarkuan, 6 people feeling dizzy, area evacuation needed",src:"Citizen call"},
{t:"Electrical fire Khajrana, 4 people trapped in building",src:"Citizen call"},
{t:"Huge crowd crush risk at Indore Railway Station platform, 30 people injured or trapped",src:"Railway staff"},
{t:"Station par bheed bahut zyada hai, log gir rahe hain, help bhejo",src:"WhatsApp"},
{t:"Warehouse fire Super Corridor, 3 workers inside, chemicals stored",src:"Factory guard"},
{t:"Vehicle stuck in flood water at Kanadia Bridge, 5 people inside car",src:"Citizen call"},
{t:"Chemical spill Mhow Naka, 9 people exposed, strong smell, breathing problem",src:"Citizen call"},
{t:"Something bad happened somewhere in city, please help quickly",src:"Unknown"},
{t:"Fire reported, location not clear, people may be trapped",src:"Unknown"},
{t:"Rajwada me aag lagi hai, 25 log fase hain",src:"Social media"}];
const TEAMS=[
{name:"Team ALPHA",base:"Vijay Nagar Base",lat:22.745,lng:75.895,cap:["Building Collapse","Fire","Crowd Emergency"],members:18,speed:30},
{name:"Team BRAVO",base:"Palasia Base",lat:22.720,lng:75.885,cap:["Road Accident","Crowd Emergency","Fire"],members:14,speed:34},
{name:"Team CHARLIE",base:"Rajwada Base",lat:22.713,lng:75.850,cap:["Flood","Gas Leak","Chemical Spill"],members:16,speed:28}];
const TYPES={"collapse":"Building Collapse","gir gayi":"Building Collapse","fire":"Fire","aag":"Fire","flood":"Flood","waterlog":"Flood","accident":"Road Accident","gas leak":"Gas Leak","crowd":"Crowd Emergency","bheed":"Crowd Emergency","chemical":"Chemical Spill"};
function hav(a,b,c,d){const R=6371,x=(c-a)*Math.PI/180,y=(d-b)*Math.PI/180;const h=Math.sin(x/2)**2+Math.cos(a*Math.PI/180)*Math.cos(c*Math.PI/180)*Math.sin(y/2)**2;return 2*R*Math.asin(Math.sqrt(h))}
function tokens(s){return new Set(s.toLowerCase().replace(/[^a-z ]/g,"").split(/\s+/).filter(w=>w.length>3))}
function sim(a,b){const A=tokens(a),B=tokens(b);let n=0;A.forEach(w=>{if(B.has(w))n++});return n/Math.max(1,Math.min(A.size,B.size))}
function extract(r,incidents){
 const t=r.t.toLowerCase();let loc=null;
 incidents.forEach(i=>{if(t.includes(i.name.toLowerCase().split(" ")[0]))loc=i});
 let type=null;for(const k in TYPES)if(t.includes(k))type=TYPES[k];
 const m=t.match(/(\d+)\s*(people|log|injured|workers|person)/);const people=m?+m[1]:null;
 const missing=[];if(!loc)missing.push("location");if(people===null)missing.push("people count");if(!type)missing.push("incident type");
 return{...r,locId:loc?loc.id:null,locName:loc?loc.name:null,type,people,missing,conf:Math.round(55+(loc?20:0)+(type?15:0)+(people!==null?10:0))};
}
function processReports(reports,incidents){
 const logs=[];const ex=reports.map(r=>extract(r,incidents));
 let clusters=[],dup=0,flags=0;
 ex.forEach(r=>{
  const loc=incidents.find(i=>i.id===r.locId);
  let c=clusters.find(c=>r.locId&&c.loc.id===r.locId&&(sim(r.t,c.reports[0].t)>0.18||r.type===c.type));
  if(c){c.reports.push(r);dup++;logs.push(`DUPLICATE merged -> ${c.loc.name} (similarity ${Math.round(sim(r.t,c.reports[0].t)*100)}%)`)}
  else if(loc){clusters.push({loc,type:r.type||loc.type,reports:[r]});logs.push(`New incident: ${loc.name} · ${r.type||"?"} · people=${r.people??"unknown"} · confidence ${r.conf}%`)}
  else{flags++;logs.push(`FLAGGED for human verification: missing ${r.missing.join(", ")} — "${r.t.slice(0,55)}..."`)}
  if(r.missing.length&&loc)logs.push(`  Missing details in report: ${r.missing.join(", ")}`);
 });
 const processed=clusters.map(c=>{
  const counts=c.reports.map(r=>r.people).filter(x=>x!==null);
  const contra=counts.length>1&&(Math.max(...counts)-Math.min(...counts)>=8);
  if(contra){flags++;logs.push(`CONTRADICTION at ${c.loc.name}: reports say ${counts.join(" vs ")} people -> human verification required`)}
  const inc={...c.loc,reports:c.reports.length,contra,conf:Math.min(98,70+c.reports.length*8)};
  inc.score=inc.sev*10+inc.people*2+inc.risk+Math.round(inc.conf/10);
  return inc;
 }).sort((a,b)=>b.score-a.score);
 return{incidents:processed,duplicatesMerged:dup,flagged:flags,logs,extracted:ex};
}
function routeFactor(team,inc,blocked){
 if(!blocked)return 1;
 const mid=[22.735,75.889];
 const d1=hav(team.lat,team.lng,mid[0],mid[1]),d2=hav(inc.lat,inc.lng,mid[0],mid[1]);
 const direct=hav(team.lat,team.lng,inc.lat,inc.lng);
 return (d1+d2<direct*1.25)?1.85:1.15;
}
function optimise(processed,blocked){
 const assignments=[],used=new Set();
 processed.forEach(inc=>{
  let best=null;
  TEAMS.forEach((t,ti)=>{if(used.has(ti))return;
   const dist=hav(t.lat,t.lng,inc.lat,inc.lng),f=routeFactor(t,inc,blocked);
   const eta=Math.round(dist*f/t.speed*60)+4;
   const cap=t.cap.includes(inc.type)?25:0;
   const value=inc.score+cap-eta*1.2;
   if(!best||value>best.value)best={team:t.name,base:t.base,incidentId:inc.id,incident:inc.name,type:inc.type,dist:+dist.toFixed(1),eta,capMatch:cap>0,detour:f>1?f:null,priority:inc.score,value:Math.round(value)};
  });
  if(best){used.add(TEAMS.findIndex(t=>t.name===best.team));assignments.push(best)}
 });
 const avgEta=assignments.length?Math.round(assignments.reduce((s,a)=>s+a.eta,0)/assignments.length):0;
 const coverage=processed.length?Math.round(assignments.length/processed.length*100):0;
 return{assignments,avgEta,coverage,queued:Math.max(0,processed.length-assignments.length)};
}
module.exports={INCIDENTS,REPORTS,TEAMS,processReports,optimise};
