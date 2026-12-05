import {env} from "cloudflare:workers";
import {notify,pushHost} from "../../../lib/push";
import {normalizeRut,digest,session,memberCookie,forgetCookie} from "../../../lib/member";
export const dynamic="force-dynamic";
const DAY=86400000;
const runtime=()=>env as any;
const json=(data:any,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const db=()=>runtime().DB as D1Database;
const uid=(r:Request)=>r.headers.get("oai-authenticated-user-id");
async function state(identity:string,since=0){
 const card:any=await db().prepare("SELECT code,created FROM cards WHERE identity=?").bind(identity).first();
 if(!card)return {balance:0,events:[],code:"",publicKey:runtime().PUSH_PUBLIC};
 const events=(await db().prepare("SELECT kind,amount,at FROM events WHERE code=? ORDER BY at DESC").bind(card.code).all()).results;
 const last=events.find(e=>e.kind==="visit"||e.kind==="redeem");
 return {...card,events:events.filter(e=>Number(e.at)>=since),limitedHistory:since>0,balance:events.reduce((n,e)=>n+Number(e.amount),0),inactive:last&&Date.now()-Number(last.at)>=28*DAY,publicKey:runtime().PUSH_PUBLIC};
}
export async function GET(r:Request){const member=await session(r,runtime().CLUB_IDENTITY_KEY);return json(member?await state(member.id,member.since):{code:"",balance:0,events:[]})}

async function send(code:string,key:string,onlyInactive=false){
 const rows=(await db().prepare("SELECT endpoint,sent FROM subscriptions WHERE code=?").bind(code).all()).results;
 for(const row of rows){const endpoint=String(row.endpoint);if(onlyInactive&&row.sent===key)continue;
 if(onlyInactive){
 const claim=await db().prepare("UPDATE subscriptions SET sent=? WHERE endpoint=? AND sent=?").bind(key,endpoint,row.sent).run();
 if(!claim.meta.changes)continue;
 }
 let status=0;try{status=await notify(endpoint,runtime())}catch{}
 if(status===404||status===410)await db().prepare("DELETE FROM subscriptions WHERE endpoint=?").bind(endpoint).run();
 else if(status>=200&&status<300)await db().prepare("UPDATE subscriptions SET sent=? WHERE endpoint=?").bind(key,endpoint).run();
 else {
 if(onlyInactive)await db().prepare("UPDATE subscriptions SET sent=? WHERE endpoint=? AND sent=?").bind(row.sent,endpoint,key).run();
 throw Error("Push "+status);
 }}
}
export async function POST(r:Request){
 const id=uid(r),origin=r.headers.get("origin");
 if(origin&&origin!==new URL(r.url).origin)return json({error:"Origen inválido."},403);
 const b=await r.json() as any;
 if(b.action==="remind"||b.action==="reminderStatus"){
 // Only Sites service requests pass the private hosting boundary without a visitor.
 if(id||origin||!runtime().STAFF_PIN)return json({error:"Acceso restringido."},403);
 const due=(await db().prepare("SELECT e.code,MAX(e.at) last FROM events e JOIN subscriptions s ON s.code=e.code WHERE e.kind IN ('visit','redeem') GROUP BY e.code HAVING MAX(e.at)<=?").bind(Date.now()-28*DAY).all()).results;
 if(b.action==="reminderStatus")return json({eligibleCards:due.length,mode:"read-only"});
 for(const row of due)await send(String(row.code),"fade-"+row.last,true);
 return json({evaluated:due.length});
 }
 const secret=runtime().CLUB_IDENTITY_KEY;
 if(b.action==="forget"){
 const res=json({ok:true});res.headers.set("Set-Cookie",forgetCookie);return res;
 }
 if(b.action==="join"){
 const rut=normalizeRut(b.rut);
 if(!rut)return json({error:"Revisa tu RUT y su dígito verificador."},400);
 const now=Date.now(),windowSize=600000,windowId=Math.floor(now/windowSize);
 const bucket=await digest(secret,"attempt:"+windowId+":"+(r.headers.get("cf-connecting-ip")||"shared"));
 const throttle=await db().batch<{hits:number}>([
 db().prepare("DELETE FROM rut_attempts WHERE expires<=?").bind(now),
 db().prepare("INSERT INTO rut_attempts(bucket,hits,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits").bind(bucket,(windowId+1)*windowSize)
 ]);
 if(Number(throttle[1].results[0].hits)>90)return json({error:"Demasiados intentos. Vuelve a intentarlo en unos minutos."},429);
 const identity="rut_"+await digest(secret,"rut:"+rut);
 const ref=typeof b.ref==="string"?await db().prepare("SELECT code FROM cards WHERE code=? AND identity<>?").bind(b.ref,identity).first():null;
 const code=crypto.randomUUID().replaceAll("-","").slice(0,10).toUpperCase();
 const writes=[];
 if(id)writes.push(db().prepare("UPDATE OR IGNORE cards SET identity=? WHERE identity=?").bind(identity,id));
 writes.push(db().prepare("INSERT INTO cards(code,identity,ref,created) VALUES(?,?,?,?) ON CONFLICT(identity) DO NOTHING").bind(code,identity,ref?.code??null,now));
 const changes=await db().batch(writes);
 const existingSession=await session(r,secret);
 const since=changes.some(c=>c.meta.changes>0)?0:existingSession?.id===identity?existingSession.since:now;
 const res=json(await state(identity,since));
 res.headers.set("Set-Cookie",await memberCookie(identity,since,secret));return res;
 }
 if(b.action==="subscribe"||b.action==="unsubscribe"){
 const member=await session(r,secret);if(!member)return json({error:"Ingresa tu RUT para activar avisos."},401);
 const s=await state(member.id,member.since);if(!s.code||!pushHost(b.endpoint))return json({error:"Suscripción inválida."},400);
 if(b.action==="subscribe")await db().prepare("INSERT INTO subscriptions(endpoint,code) VALUES(?,?) ON CONFLICT(endpoint) DO UPDATE SET code=excluded.code").bind(b.endpoint,s.code).run();
 else await db().prepare("DELETE FROM subscriptions WHERE endpoint=? AND code=?").bind(b.endpoint,s.code).run();return json({ok:true});
 }
 const staffSecret=runtime().STAFF_PIN;
 const cookieAttrs="; Path=/api/club; HttpOnly; Secure; SameSite=Strict";
 if(b.action==="staffLogin"){
 if(!staffSecret||b.pin!==staffSecret)return json({error:"Revisa la clave de mostrador."},403);
 const expires=Date.now()+8*3600000,mac=await digest(secret,"staff:"+staffSecret+":"+expires);
 const res=json({ok:true});res.headers.set("Set-Cookie","norte_staff="+expires+"."+mac+"; Max-Age=28800"+cookieAttrs);return res;
 }
 if(b.action==="staffLogout"){const res=json({ok:true});res.headers.set("Set-Cookie","norte_staff=; Max-Age=0"+cookieAttrs);return res}
 const token=(r.headers.get("cookie")||"").match(/(?:^|;\s*)norte_staff=(\d{13})\.([a-f0-9]{64})(?:;|$)/);
 const authorized=!!staffSecret&&(b.pin===staffSecret||!!(token&&Number(token[1])>Date.now()&&await digest(secret,"staff:"+staffSecret+":"+token[1])===token[2]));
 if(b.action==="staffStatus")return json({authorized});
 if(!authorized||!["preview","visit","redeem"].includes(b.action))return json({error:"Ingresa la clave del mostrador para continuar."},403);
 const lookup=String(b.code||"").trim().toUpperCase();
 let card=await db().prepare("SELECT code,ref FROM cards WHERE code=?").bind(lookup).first<{code:string,ref:string|null}>();
 const lookupRut=normalizeRut(lookup);
 if(!card&&lookupRut)card=await db().prepare("SELECT code,ref FROM cards WHERE identity=?").bind("rut_"+await digest(secret,"rut:"+lookupRut)).first<{code:string,ref:string|null}>();
 if(!card)return json({error:"No encontramos esa tarjeta."},404);
 const now=Date.now(),day=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Santiago"}).format(now),key=day+":"+card.code;
 const balanceQuery=db().prepare("SELECT COALESCE(SUM(amount),0) balance FROM events WHERE code=?").bind(card.code);
 const today=!!(await db().prepare("SELECT id FROM events WHERE id=?").bind(key).first());
 if(b.action==="preview")return json({code:card.code,balance:Number((await balanceQuery.first())?.balance),today});
 if(today)return json({error:"Esta visita ya fue registrada hoy."},409);
 const statements=[];
 if(b.action==="redeem"){
 statements.push(db().prepare("INSERT INTO events SELECT ?,?,'redeem',-6,? WHERE (SELECT COALESCE(SUM(amount),0) FROM events WHERE code=?)>=6").bind(key,card.code,now,card.code));
 }else{
 statements.push(db().prepare("INSERT INTO events SELECT ?,?,'visit',CASE WHEN ? IS NOT NULL AND NOT EXISTS(SELECT 1 FROM events WHERE code=? AND kind='visit') THEN 2 ELSE 1 END,?").bind(key,card.code,card.ref,card.code,now));
 if(card.ref)statements.push(db().prepare("INSERT INTO events SELECT ?,?,'referral',2,? WHERE EXISTS(SELECT 1 FROM events WHERE id=? AND amount=2)").bind("invite:"+card.code,card.ref,now,key));
 }
 let result;try{result=await db().batch(statements)}catch{ return json({error:"No se pudo registrar. Revisa si la visita ya figura en el historial."},409)}
 if(!result[0].meta.changes)return json({error:"Aún faltan sellos para canjear."},409);
 for(const code of [card.code,...(result[1]?.meta.changes?[card.ref]:[])]){
 const balance=Number((await db().prepare("SELECT SUM(amount) balance FROM events WHERE code=?").bind(code).first())?.balance);
 if(balance>=5)await send(String(code),"visit-"+key).catch(()=>{});
 }
 return json({ok:true,balance:Number((await balanceQuery.first())?.balance),message:b.action==="redeem"?"Corte gratis canjeado.":result[1]?.meta.changes?"Visita registrada. Ambos recibieron dos sellos.":"Sello registrado."});
}
