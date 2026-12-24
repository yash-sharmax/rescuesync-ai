const {REPORTS,INCIDENTS,processReports}=require('../lib/engine');
module.exports=(req,res)=>{
 const body=req.method==='POST'&&req.body?req.body:{};
 const reports=body.reports||REPORTS, incidents=body.incidents||INCIDENTS;
 const r=processReports(reports,incidents);
 res.status(200).json({ok:true,source:'backend',...r});
};
