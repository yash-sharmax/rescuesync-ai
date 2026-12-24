const cors=require('../lib/cors');
const {REPORTS,INCIDENTS,processReports,optimise}=require('../lib/engine');
module.exports=(req,res)=>{
 if(cors(req,res))return;
 const body=req.method==='POST'&&req.body?req.body:{};
 const action=body.action||'status';
 let reports=[...(body.reports||REPORTS)], incidents=[...(body.incidentDefs||INCIDENTS)];
 let blocked=!!body.blocked; const logs=[];
 if(action==='block-road'){blocked=true;logs.push('ALERT: AB Road inaccessible. Recalculating routes & assignments...')}
 if(action==='new-emergency'&&body.newIncident){incidents.push(body.newIncident);reports.unshift({t:`${body.newIncident.type} at ${body.newIncident.name}, ${body.newIncident.people} people trapped, urgent rescue needed`,src:'New alert'});logs.push(`New emergency: ${body.newIncident.name}. Re-running AI + optimisation...`)}
 const p=processReports(reports,incidents);
 let processed=p.incidents;
 if(action==='resolve-top'&&processed.length){const top=processed[0];processed=processed.slice(1);logs.push(`Resolved: ${top.name}. Team freed — next queued incident auto-assigned.`)}
 const o=optimise(processed,blocked);
 res.status(200).json({ok:true,source:'backend',action,blocked,reports,incidentDefs:incidents,incidents:processed,duplicatesMerged:p.duplicatesMerged,flagged:p.flagged,logs:[...logs,...p.logs],...o});
};
