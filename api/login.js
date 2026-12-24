const cors=require('../lib/cors');
module.exports=(req,res)=>{
 if(cors(req,res))return;
 if(req.method!=='POST')return res.status(405).json({ok:false,error:'Method not allowed'});
 const {email,password}=req.body||{};
 if(String(email||'').toLowerCase()==='demouser@gmail.com'&&password==='demo@123'){
   return res.status(200).json({ok:true,user:{name:'Demo Officer',email:'Demouser@gmail.com',role:'Emergency Operations'}});
 }
 return res.status(401).json({ok:false,error:'Invalid email or password.'});
};
