const cors=require('../lib/cors');
const {REPORTS,INCIDENTS,processReports,optimise}=require('../lib/engine');
module.exports=(req,res)=>{
 if(cors(req,res))return;
 const body=req.method==='POST'&&req.body?req.body:{};
 const processed=body.incidents||processReports(REPORTS,INCIDENTS).incidents;
 res.status(200).json({ok:true,source:'backend',blocked:!!body.blocked,...optimise(processed,!!body.blocked)});
};
