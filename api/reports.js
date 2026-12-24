const cors=require('../lib/cors');
const {REPORTS,INCIDENTS,TEAMS}=require('../lib/engine');
module.exports=(req,res)=>{
 if(cors(req,res))return;res.status(200).json({ok:true,source:'backend',reports:REPORTS,incidents:INCIDENTS,teams:TEAMS})};
