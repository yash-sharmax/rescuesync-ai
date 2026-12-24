const {REPORTS,INCIDENTS,TEAMS}=require('../lib/engine');
module.exports=(req,res)=>{res.status(200).json({ok:true,source:'backend',reports:REPORTS,incidents:INCIDENTS,teams:TEAMS})};
