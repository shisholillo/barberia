const encode=(s:Uint8Array)=>btoa(Array.from(s,c=>String.fromCharCode(c)).join("")).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
const pack=(s:object)=>encode(new TextEncoder().encode(JSON.stringify(s)));
export function pushHost(s:string){try{const u=new URL(s);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&["fcm.googleapis.com","updates.push.services.mozilla.com","push.apple.com","notify.windows.com","push.microsoft.com"].some(h=>u.hostname===h||u.hostname.endsWith("."+h))}catch{return false}}
export async function notify(endpoint:string,keys:any){
 if(!pushHost(endpoint))return 400;
 const header=pack({alg:"ES256",typ:"JWT"}),body=pack({aud:new URL(endpoint).origin,exp:Math.floor(Date.now()/1000)+3600,sub:"mailto:club@barberianorte.example"});
 const key=await crypto.subtle.importKey("jwk",JSON.parse(keys.PUSH_PRIVATE),{name:"ECDSA",namedCurve:"P-256"},false,["sign"]);
 const signature=await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},key,new TextEncoder().encode(header+"."+body));
 const response=await fetch(endpoint,{method:"POST",redirect:"error",headers:{TTL:"86400",Authorization:"vapid t="+header+"."+body+"."+encode(new Uint8Array(signature))+", k="+keys.PUSH_PUBLIC}});
 return response.status;
}
