const http=require('http');
const https=require('https');
const {URL}=require('url');

const PORT=process.env.PORT||10000;
const ALLOWED_ORIGINS=String(process.env.ALLOWED_ORIGINS||'https://ismayelgafgaz1370-hub.github.io')
  .split(',').map(s=>s.trim()).filter(Boolean);

const targets={
  openai:'https://api.openai.com/v1/responses',
  groq:'https://api.groq.com/openai/v1/chat/completions',
  grok:'https://api.x.ai/v1/chat/completions',
  replicate:'https://api.replicate.com'
};

function cors(origin){
  const allowed=origin && (ALLOWED_ORIGINS.includes('*')||ALLOWED_ORIGINS.includes(origin)) ? origin : (ALLOWED_ORIGINS.includes('*')?'*':'');
  return allowed ? {
    'Access-Control-Allow-Origin':allowed,
    'Access-Control-Allow-Headers':'Authorization, Content-Type',
    'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
    'Vary':'Origin'
  } : {
    'Access-Control-Allow-Headers':'Authorization, Content-Type',
    'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
    'Vary':'Origin'
  };
}

function cleanHeaders(headers){
  const out={};
  for(const [name,value] of Object.entries(headers)){
    const lower=name.toLowerCase();
    if(['x-forwarded-for','x-real-ip','true-client-ip','cf-connecting-ip','cf-connecting-ipv6','forwarded','via','proxy-authorization','host','content-length'].includes(lower)) continue;
    if(lower==='authorization'||lower==='content-type') out[name]=value;
  }
  return out;
}

function requestUpstream(target,method,headers,body){
  return new Promise((resolve,reject)=>{
    const u=new URL(target);
    const req=https.request({
      protocol:u.protocol,hostname:u.hostname,port:u.port||443,path:u.pathname+u.search,
      method,headers:{...headers,host:u.hostname}
    },res=>{
      const chunks=[];
      res.on('data',c=>chunks.push(c));
      res.on('end',()=>resolve({
        status:res.statusCode||502,
        headers:res.headers,
        body:Buffer.concat(chunks)
      }));
    });
    req.on('error',reject);
    if(body) req.write(body);
    req.end();
  });
}

function send(res,status,headers,body){
  res.writeHead(status,headers);
  res.end(body);
}

const server=http.createServer(async(req,res)=>{
  const origin=req.headers.origin||'';
  const headers=cors(origin);
  try{
    if(req.method==='OPTIONS') return send(res,204,headers);
    const url=new URL(req.url,'http://localhost');

    if(req.method==='GET'&&url.pathname==='/health'){
      return send(res,200,{...headers,'Content-Type':'application/json'},
        JSON.stringify({ok:true,service:'shayn-replicate-relay',provider:'replicate'}));
    }

    let target=null;
    if(req.method==='GET'&&url.pathname==='/v1/replicate/account'){
      target='https://api.replicate.com/v1/account';
    } else {
      const match=url.pathname.match(/^\/v1\/(openai|groq|grok|replicate)(?:\/models\/([^/]+)\/([^/]+)\/predictions)?$/);
      if(!match) return send(res,404,{...headers,'Content-Type':'application/json'},
        JSON.stringify({error:{message:'Unknown Shayn relay route.'}}));
      if(req.method!=='POST') return send(res,405,{...headers,'Content-Type':'application/json'},
        JSON.stringify({error:{message:'Only POST is allowed for this route.'}}));
      target=targets[match[1]];
      if(match[1]==='replicate'){
        if(!match[2]||!match[3]) return send(res,400,{...headers,'Content-Type':'application/json'},
          JSON.stringify({error:{message:'Replicate owner/model route required.'}}));
        target+='/v1/models/'+encodeURIComponent(match[2])+'/'+encodeURIComponent(match[3])+'/predictions';
      }
    }

    const chunks=[];
    for await(const chunk of req) chunks.push(chunk);
    const upstream=await requestUpstream(target,req.method,cleanHeaders(req.headers),Buffer.concat(chunks));
    const outHeaders={...headers};
    const contentType=upstream.headers['content-type'];
    if(contentType) outHeaders['Content-Type']=contentType;
    if(upstream.headers['cache-control']) outHeaders['Cache-Control']=upstream.headers['cache-control'];
    return send(res,upstream.status,outHeaders,upstream.body);
  }catch(error){
    return send(res,502,{...headers,'Content-Type':'application/json'},
      JSON.stringify({error:{message:'Shayn relay upstream request failed.',detail:String(error&&error.message||error)}}));
  }
});

server.listen(PORT,'0.0.0.0',()=>console.log('Shayn relay listening on '+PORT));
