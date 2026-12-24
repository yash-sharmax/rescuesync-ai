// RescueSync AI frontend — calls Vercel backend APIs, falls back to local engine
const $=id=>document.getElementById(id);
let state={reports:[],incidentDefs:[],incidents:[],teams:[],assignments:[],blocked:false,extraId:11,api:false};
const FALLBACK_TEAMS=[
{name:"Team ALPHA",base:"Vijay Nagar Base",lat:22.745,lng:75.895,cap:["Building Collapse","Fire","Crowd Emergency"],members:18,speed:30},
{name:"Team BRAVO",base:"Palasia Base",lat:22.720,lng:75.885,cap:["Road Accident","Crowd Emergency","Fire"],members:14,speed:34},
{name:"Team CHARLIE",base:"Rajwada Base",lat:22.713,lng:75.850,cap:["Flood","Gas Leak","Chemical Spill"],members:16,speed:28}];
const API_BASE=location.hostname.endsWith('github.io')?'https://rescuesync-ai-matrix.vercel.app':'';
async function api(path,body,retry=true){
 try{
  const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),15000);
  const r=await fetch(API_BASE+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:ctl.signal});
  clearTimeout(t);
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(new Error(d.error||('HTTP '+r.status)),{data:d});
  state.api=true;const pill=$('apiPill');if(pill){pill.textContent='Backend: Vercel API connected';pill.style.background='';pill.style.color='';pill.style.borderColor=''}
  return d;
 }catch(e){
  if(retry&&!e.data)return api(path,body,false); // one retry for cold start / network blip
  throw e;
 }
}
function apiFail(e){state.api=false;$('apiPill').textContent='Backend: offline fallback mode';$('apiPill').style.background='#fef9c3';$('apiPill').style.color='#854d0e';$('apiPill').style.borderColor='#fde68a';console.warn(e)}
// ---- login ----
async function doLogin(){
 const email=$('email').value.trim(),password=$('password').value;
 const btn=$('loginBtn'),err=$('loginError');err.style.display='none';
 if(!email||!password){err.textContent='Please enter email and password.';err.style.display='block';return}
 btn.disabled=true;btn.textContent='Signing in…';
 try{
  let user;
  try{user=(await api('/api/login',{email,password})).user}
  catch(e){
   if(e.data&&e.data.error)throw e; // backend said invalid
   // offline fallback (GitHub Pages)
   if(email.toLowerCase()==='demouser@gmail.com'&&password==='demo@123')user={name:'Demo Officer',email:'Demouser@gmail.com'};
   else throw Object.assign(new Error('Invalid email or password.'),{data:{error:'Invalid email or password.'}});
  }
  sessionStorage.setItem('rs_user',JSON.stringify(user));
  showApp(user);
 }catch(e){err.textContent=(e.data&&e.data.error)||e.message;err.style.display='block'}
 btn.disabled=false;btn.textContent='Sign in to Dashboard';
}
function logout(){sessionStorage.removeItem('rs_user');location.reload()}
// ---- demo fill (PIN protected) ----
function openDemoFill(){
 const err=$('pinError');err.style.display='none';
 $('pinInput').value='';
 $('pinOverlay').classList.add('open');
 setTimeout(()=>$('pinInput').focus(),60);
}
function closeDemoFill(){$('pinOverlay').classList.remove('open');$('pinInput').value=''}
function confirmDemoFill(){
 const pin=$('pinInput').value.trim(),err=$('pinError');
 if(pin==='6969'){
  $('email').value='Demouser@gmail.com';
  $('password').value='demo@123';
  $('loginError').style.display='none';
  closeDemoFill();
  $('loginBtn').focus();
 }else{
  $('email').value='';$('password').value='';
  err.textContent='Incorrect PIN. Please try again.';
  err.style.display='block';
  $('pinInput').value='';$('pinInput').focus();
 }
}
$('pinInput').addEventListener('keydown',e=>{if(e.key==='Enter')confirmDemoFill();if(e.key==='Escape')closeDemoFill()});
$('pinOverlay').addEventListener('click',e=>{if(e.target===$('pinOverlay'))closeDemoFill()});
$('password').addEventListener('keydown',e=>{if(e.key==='Enter')doLogin()});
$('email').addEventListener('keydown',e=>{if(e.key==='Enter')doLogin()});
let map,layer;
async function showApp(user){
 $('loginView').style.display='none';$('appView').style.display='block';
 $('userName').textContent=user.name;$('userEmail').textContent=user.email;
 renderTeams();
 try{
  if(!map&&typeof L!=='undefined'){
   map=L.map('map').setView([22.72,75.88],12);
   const tiles=L.tileLayer(API_BASE+'/api/tile?z={z}&x={x}&y={y}',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(map);
   let tileFallback=false;
   tiles.on('tileerror',()=>{if(tileFallback)return;tileFallback=true;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(map);});
   layer=L.layerGroup().addTo(map);
  }
 }catch(e){console.warn('Map init failed',e)}
 if(map)setTimeout(()=>{map.invalidateSize();drawMap()},400);
 log('Connecting to backend API…');
 await loadData();
 renderReports();renderTeams();drawMap();
 // Auto-run full pipeline so dashboard is populated immediately; step buttons replay it
 await step(2);await step(4);
 log('Dashboard ready. Use the step buttons to replay the demo flow.');
}
const saved=sessionStorage.getItem('rs_user');
if(saved)showApp(JSON.parse(saved));
// ---- data / local fallback engine ----
let dataPromise=null;
function loadData(){
 if(state.reports.length)return Promise.resolve();
 if(!dataPromise)dataPromise=(async()=>{
  try{const d=await api('/api/reports');state.reports=d.reports;state.incidentDefs=d.incidents;state.teams=d.teams}
  catch(e){apiFail(e);state.teams=FALLBACK_TEAMS;state.reports=FB_REPORTS;state.incidentDefs=FB_INCIDENTS;}
  drawMap();
 })();
 return dataPromise;
}
loadData(); // warm up backend + preload while user is on login screen
const FB_INCIDENTS=[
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
const FB_REPORTS=[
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
// local copies of backend logic for fallback
const TYPES={"collapse":"Building Collapse","gir gayi":"Building Collapse","fire":"Fire","aag":"Fire","flood":"Flood","waterlog":"Flood","accident":"Road Accident","gas leak":"Gas Leak","crowd":"Crowd Emergency","bheed":"Crowd Emergency","chemical":"Chemical Spill"};
function hav(a,b,c,d){const R=6371,x=(c-a)*Math.PI/180,y=(d-b)*Math.PI/180;const h=Math.sin(x/2)**2+Math.cos(a*Math.PI/180)*Math.cos(c*Math.PI/180)*Math.sin(y/2)**2;return 2*R*Math.asin(Math.sqrt(h))}
function tokens(s){return new Set(s.toLowerCase().replace(/[^a-z ]/g,"").split(/\s+/).filter(w=>w.length>3))}
function sim(a,b){const A=tokens(a),B=tokens(b);let n=0;A.forEach(w=>{if(B.has(w))n++});return n/Math.max(1,Math.min(A.size,B.size))}
function localProcess(reports,incidents){
 const logs=[];let clusters=[],dup=0,flags=0;
 reports.forEach(r=>{
  const t=r.t.toLowerCase();let loc=null;incidents.forEach(i=>{if(t.includes(i.name.toLowerCase().split(" ")[0]))loc=i});
  let type=null;for(const k in TYPES)if(t.includes(k))type=TYPES[k];
  const m=t.match(/(\d+)\s*(people|log|injured|workers|person)/);const people=m?+m[1]:null;
  const missing=[];if(!loc)missing.push("location");if(people===null)missing.push("people count");if(!type)missing.push("incident type");
  const ex={...r,type,people,missing,conf:Math.round(55+(loc?20:0)+(type?15:0)+(people!==null?10:0))};
  let c=clusters.find(c=>loc&&c.loc.id===loc.id&&(sim(r.t,c.reports[0].t)>0.18||type===c.type));
  if(c){c.reports.push(ex);dup++;logs.push(`DUPLICATE merged -> ${c.loc.name} (similarity ${Math.round(sim(r.t,c.reports[0].t)*100)}%)`)}
  else if(loc){clusters.push({loc,type:type||loc.type,reports:[ex]});logs.push(`New incident: ${loc.name} · ${type||"?"} · people=${people??"unknown"} · confidence ${ex.conf}%`)}
  else{flags++;logs.push(`FLAGGED for human verification: missing ${missing.join(", ")} — "${r.t.slice(0,55)}..."`)}
  if(missing.length&&loc)logs.push(`  Missing details in report: ${missing.join(", ")}`);
 });
 const processed=clusters.map(c=>{
  const counts=c.reports.map(r=>r.people).filter(x=>x!==null);
  const contra=counts.length>1&&(Math.max(...counts)-Math.min(...counts)>=8);
  if(contra){flags++;logs.push(`CONTRADICTION at ${c.loc.name}: reports say ${counts.join(" vs ")} people -> human verification required`)}
  const inc={...c.loc,reports:c.reports.length,contra,conf:Math.min(98,70+c.reports.length*8)};
  inc.score=inc.sev*10+inc.people*2+inc.risk+Math.round(inc.conf/10);return inc;
 }).sort((a,b)=>b.score-a.score);
 return{incidents:processed,duplicatesMerged:dup,flagged:flags,logs};
}
function localOptimise(processed,blocked){
 const assignments=[],used=new Set();
 processed.forEach(inc=>{let best=null;
  FALLBACK_TEAMS.forEach((t,ti)=>{if(used.has(ti))return;
   const dist=hav(t.lat,t.lng,inc.lat,inc.lng);
   let f=1;if(blocked){const mid=[22.735,75.889];f=(hav(t.lat,t.lng,...mid)+hav(inc.lat,inc.lng,...mid)<dist*1.25)?1.85:1.15}
   const eta=Math.round(dist*f/t.speed*60)+4,cap=t.cap.includes(inc.type)?25:0,value=inc.score+cap-eta*1.2;
   if(!best||value>best.value)best={team:t.name,base:t.base,incidentId:inc.id,incident:inc.name,type:inc.type,dist:+dist.toFixed(1),eta,capMatch:cap>0,detour:f>1?f:null,priority:inc.score};
  });
  if(best){used.add(FALLBACK_TEAMS.findIndex(t=>t.name===best.team));assignments.push(best)}
 });
 return{assignments,avgEta:assignments.length?Math.round(assignments.reduce((s,a)=>s+a.eta,0)/assignments.length):0,
  coverage:processed.length?Math.round(assignments.length/processed.length*100):0,queued:Math.max(0,processed.length-assignments.length)};
}
// ---- UI ----
function log(m){$("log").textContent+="\n"+m;$("log").scrollTop=1e6}
function sevName(s){return s>=5?"critical":s>=4?"high":s>=3?"medium":"low"}
function renderReports(){
 $("reports").innerHTML=state.reports.map((r,i)=>`<div class="report"><b>#${i+1}</b> ${r.t}<br><span class="badge b-blue">${r.src}</span></div>`).join("");
 $("sReports").textContent=state.reports.length;$("reportCount").textContent=state.reports.length+" reports";$("reports").scrollTop=0;
}
function renderIncidents(){
 if(!state.incidents.length){$("incidents").innerHTML='<p style="color:var(--muted);font-size:13px;margin-top:12px">No active incidents.</p>';return}
 $("incidents").innerHTML=`<table><tr><th>#</th><th>Incident</th><th>Severity</th><th>People</th><th>Reports</th><th>AI Conf.</th><th>Priority</th></tr>`+
 state.incidents.map((i,n)=>`<tr><td>${n+1}</td><td><b>${i.name}</b><br><small style="color:var(--muted)">${i.type}</small>${i.contra?'<br><span class="badge b-critical">Contradictory — verify</span>':''}</td>
 <td><span class="badge b-${sevName(i.sev)}">${sevName(i.sev).toUpperCase()}</span></td><td>${i.people}</td><td>${i.reports}</td><td>${i.conf}%</td><td class="score">${i.score}</td></tr>`).join("")+"</table>";
 const counts={critical:0,high:0,medium:0,low:0};state.incidents.forEach(i=>counts[sevName(i.sev)]++);
 const colors={critical:'#ef4444',high:'#f97316',medium:'#eab308',low:'#22c55e'};const max=Math.max(1,...Object.values(counts));
 $("chart").innerHTML=Object.entries(counts).map(([k,v])=>`<div class="chartRow"><span style="text-transform:capitalize">${k}</span><div class="bar"><i style="width:${v/max*100}%;background:${colors[k]}"></i></div><b>${v}</b></div>`).join("");
}
function renderTeams(){
 const teams=state.teams.length?state.teams:FALLBACK_TEAMS;
 $("teams").innerHTML=teams.map(t=>{
  const a=state.assignments.find(x=>x.team===t.name);
  const load=a?Math.min(100,a.priority):0;
  return `<div class="teamCard ${a?'busy':''}"><div class="row"><b>${t.name}</b><span class="badge ${a?'b-critical':'b-low'}">${a?'DEPLOYED':'STANDBY'}</span></div>
  <small>${t.base} · ${t.members} members · ${t.cap.join(', ')}</small>
  ${a?`<div style="margin-top:9px;font-size:13.5px">→ <b>${a.incident}</b> (${a.type})<br><small>${a.dist} km · ETA <b style="color:var(--text)">${a.eta} min</b>${a.detour?' · detour ×'+a.detour+' (road blocked)':''} · capability ${a.capMatch?'match +25':'no match'} · priority ${a.priority}</small></div>
  <div class="bar"><i style="width:${load}%"></i></div>`:'<div style="margin-top:8px"><small>Ready — auto-assigned to next queued incident.</small></div>'}
  </div>`}).join("")+
 (state.incidents.length?`<p style="color:var(--muted);font-size:12.5px;margin-top:12px">${Math.max(0,state.incidents.length-state.assignments.length)} incident(s) queued by priority.${state.blocked?' <b style="color:#dc2626">AB Road blocked — routes recalculated.</b>':''}</p>`:'');
}
function drawMap(){
 if(!map||typeof L==='undefined')return;layer.clearLayers();
 const colors={critical:"#ef4444",high:"#f97316",medium:"#eab308",low:"#22c55e"};
 (state.incidents.length?state.incidents:state.incidentDefs).forEach(i=>{
  L.circleMarker([i.lat,i.lng],{radius:11,color:"#fff",weight:2,fillColor:colors[sevName(i.sev)],fillOpacity:.95}).addTo(layer)
   .bindPopup(`<b>${i.name}</b><br>${i.type}<br>${i.people} people · ${sevName(i.sev)}${i.score?" · priority "+i.score:""}`);
 });
 (state.teams.length?state.teams:FALLBACK_TEAMS).forEach(t=>L.marker([t.lat,t.lng],{icon:L.divIcon({html:"⛑",className:"",iconSize:[24,24]})}).addTo(layer).bindPopup(`<b>${t.name}</b><br>${t.base}`));
 state.assignments.forEach(a=>{
  const t=(state.teams.length?state.teams:FALLBACK_TEAMS).find(x=>x.name===a.team);
  const inc=state.incidents.find(x=>x.id===a.incidentId);
  if(t&&inc)L.polyline([[t.lat,t.lng],[inc.lat,inc.lng]],{color:"#2563eb",weight:3,dashArray:"7 7"}).addTo(layer);
 });
 if(state.blocked)L.marker([22.735,75.889],{icon:L.divIcon({html:"🚧",className:"",iconSize:[26,26]})}).addTo(layer).bindPopup("<b>AB Road BLOCKED</b><br>Routes recalculated");
}
function applyResult(d){
 if(d.reports)state.reports=d.reports;
 if(d.incidentDefs)state.incidentDefs=d.incidentDefs;
 if(d.incidents)state.incidents=d.incidents;
 if(d.assignments)state.assignments=d.assignments;
 if(d.blocked!==undefined)state.blocked=d.blocked;
 if(d.duplicatesMerged!==undefined)$('sDup').textContent=d.duplicatesMerged;
 if(d.flagged!==undefined)$('sFlag').textContent=d.flagged;
 $('sIncidents').textContent=state.incidents.length;
 if(d.avgEta!==undefined)$('sEta').textContent=d.avgEta?d.avgEta+' min':'–';
 if(d.coverage!==undefined)$('sCov').textContent=state.incidents.length?d.coverage+'%':'–';
 (d.logs||[]).forEach(log);
 renderReports();renderIncidents();renderTeams();drawMap();
}
function setBusy(b){document.querySelectorAll('.stepBtn,.btn.red,.btn.amber,.btn.green').forEach(x=>x.disabled=b)}
async function step(n){
 setBusy(true);
 try{await stepInner(n)}finally{setBusy(false)}
}
async function stepInner(n){
 document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
 $('p'+n)?.classList.add('active');
 if(n===1){await loadData();renderReports();log(state.reports.length+' raw reports received from calls, WhatsApp, social media & agencies.')}
 if(n===2){
  try{const d=await api('/api/process',{reports:state.reports,incidents:state.incidentDefs});applyResult(d)}
  catch(e){apiFail(e);applyResult(localProcess(state.reports,state.incidentDefs))}
  log(`AI consolidation complete: ${state.reports.length} reports -> ${state.incidents.length} unique incidents.`);
 }
 if(n===3){if(!state.incidents.length)await stepInner(2);renderIncidents();log('Incidents prioritised by severity, people trapped, type risk & confidence.')}
 if(n===4){
  if(!state.incidents.length)await stepInner(2);
  try{applyResult(await api('/api/optimise',{incidents:state.incidents,blocked:state.blocked}))}
  catch(e){apiFail(e);applyResult(localOptimise(state.incidents,state.blocked))}
  log('Optimisation complete: teams assigned by priority + capability - travel time.');
 }
}
async function simulate(action,extra={}){
 setBusy(true);log('Backend recalculating…');
 try{applyResult(await api('/api/simulate',{action,blocked:state.blocked,reports:state.reports,incidentDefs:state.incidentDefs,...extra}))}
 catch(e){apiFail(e);
  if(action==='block-road'){state.blocked=true;log('ALERT: AB Road inaccessible. Recalculating routes & assignments...')}
  if(action==='new-emergency'&&extra.newIncident){state.incidentDefs.push(extra.newIncident);state.reports.unshift({t:`${extra.newIncident.type} at ${extra.newIncident.name}, ${extra.newIncident.people} people trapped, urgent rescue needed`,src:'New alert'});log(`New emergency: ${extra.newIncident.name}. Re-running AI + optimisation...`)}
  const p=localProcess(state.reports,state.incidentDefs);let inc=p.incidents;
  if(action==='resolve-top'&&inc.length){log(`Resolved: ${inc[0].name}. Team freed — next queued incident auto-assigned.`);inc=inc.slice(1)}
  applyResult({...p,incidents:inc,...localOptimise(inc,state.blocked),blocked:state.blocked});
 }finally{setBusy(false)}
}
async function blockRoad(){if(state.blocked)return;const before=$('sEta').textContent;await simulate('block-road');log(`Recalculated. Avg response ${before} -> ${$('sEta').textContent}. Affected teams rerouted automatically.`)}
async function addEmergency(){
 const spots=[{name:"Bengali Square",lat:22.740,lng:75.905,type:"Fire",people:7,sev:4,risk:8},
 {name:"LIG Square",lat:22.733,lng:75.875,type:"Building Collapse",people:10,sev:5,risk:10}];
 const s=spots[state.extraId%2];
 await simulate('new-emergency',{newIncident:{id:state.extraId++,...s}});
}
async function resolveTop(){if(!state.incidents.length)return;await simulate('resolve-top')}
