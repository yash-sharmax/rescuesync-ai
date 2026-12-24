// CORS so the GitHub Pages copy can call the Vercel backend too
module.exports=function cors(req,res){
 res.setHeader('Access-Control-Allow-Origin','*');
 res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');
 res.setHeader('Access-Control-Allow-Headers','Content-Type');
 if(req.method==='OPTIONS'){res.status(204).end();return true}
 return false;
};
