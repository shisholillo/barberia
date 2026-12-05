"use client";
import {formatRut} from "../../lib/format-rut";
import {useEffect,useRef,useState} from "react";
import {Scissors,ScanLine,ImagePlus,Check} from "lucide-react";
import Scanner,{decodeFrame} from "./Scanner";
import {clientCode} from "../../lib/read-client-qr";
type Preview={code:string,balance:number,today:boolean};
async function api(action:string,values:Record<string,string>={}){
 const res=await fetch("/api/club",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,...values}),cache:"no-store"});
 const data:any=await res.json();if(!res.ok)throw Object.assign(Error(data.error||"Vuelve a intentarlo."),{status:res.status});return data;
}
export default function Barber(){
 const [auth,setAuth]=useState(false),[ready,setReady]=useState(false),[pin,setPin]=useState(""),[input,setInput]=useState(""),[scanning,setScanning]=useState(false),[card,setCard]=useState<Preview|null>(null),[message,setMessage]=useState(""),[receipt,setReceipt]=useState(""),[busy,setBusy]=useState(false);
 const file=useRef<HTMLInputElement>(null),pending=useRef("");
 function failure(e:any){if(e.status===403)setAuth(false);setMessage(e.message||"No se pudo completar la operación.")}
 async function lookup(raw:string){const code=clientCode(raw,location.origin)||raw.trim();setInput(formatRut(code));setCard(null);setScanning(false);setMessage("");setReceipt("");setBusy(true);
 try{setCard(await api("preview",{code}));pending.current=""}catch(e){failure(e)}finally{setBusy(false)}}
 useEffect(()=>{const c=clientCode(location.href,location.origin);pending.current=c;setInput(c);api("staffStatus").then(s=>{setAuth(s.authorized);if(s.authorized&&c)lookup(c)}).catch(failure).finally(()=>setReady(true))},[]);
 async function unlock(e:React.FormEvent){e.preventDefault();setBusy(true);setMessage("");try{await api("staffLogin",{pin});setPin("");setAuth(true);if(pending.current)await lookup(pending.current)}catch(e){failure(e)}finally{setBusy(false)}}
 function read(raw:string){const code=clientCode(raw,location.origin);setScanning(false);if(!code){setMessage("Ese QR no identifica una tarjeta. En Mozilla, abre Mostrar mi QR en la tarjeta del cliente.");return}lookup(code)}
 async function photo(image:File){setBusy(true);setMessage("");let url="";try{
 url=URL.createObjectURL(image);const img=new Image();img.src=url;await img.decode();
 const data=decodeFrame(img,img.naturalWidth,img.naturalHeight,document.createElement("canvas"),1600);
 if(!data)throw Error("No se distingue el QR. Recorta la captura alrededor del código o ingresa el código de socio.");
 read(data);
 }catch(e){failure(e)}finally{if(url)URL.revokeObjectURL(url);setBusy(false);if(file.current)file.current.value=""}}
 async function confirm(action:string){if(!card)return;setBusy(true);setMessage("");try{const result=await api(action,{code:card.code});setReceipt(result.message);setCard({...card,balance:result.balance,today:true})}catch(e:any){failure(e);if(e.status===409){const updated=await api("preview",{code:card.code}).catch(()=>null);if(updated)setCard(updated)}}finally{setBusy(false)}}
 function next(){setCard(null);setInput("");setReceipt("");setMessage("");pending.current="";history.replaceState(null,"","/barbero")}
 return <><header><div className="wrap bar staffBar"><a href="/" className="brand"><span className="brandmark"><Scissors/></span><span>NORTE<small>BARBERÍA</small></span></a><a className="mini" href="/">Volver al club</a></div></header>
 <main className="staffPage"><div className="over"><i/> BARBERÍA NORTE</div><h1>Mostrador del barbero</h1>
 <section className="staffCard">{!ready?<p>Abriendo mostrador…</p>:!auth?<form onSubmit={unlock}><h2>Habilitar mostrador</h2><p>Usa la clave del local para atender desde este teléfono.</p><label>Clave del mostrador<input autoComplete="current-password" type="password" value={pin} onChange={e=>setPin(e.target.value)} required/></label><button className="primary" disabled={busy}>Entrar al mostrador</button></form>:card?<><h2>{receipt?"Atención confirmada":"Tarjeta encontrada"}</h2><p>Socio <strong>{card.code}</strong></p><div className="staffBalance"><strong>{card.balance}</strong> sellos disponibles</div>{receipt?<p role="status">{receipt}</p>:card.today?<p>La atención de hoy ya está registrada.</p>:<><button className="primary" disabled={busy} onClick={()=>confirm("visit")}><Check/> Confirmar visita</button>{card.balance>=6&&<button className="mini" disabled={busy} onClick={()=>confirm("redeem")}>Canjear corte por 6 sellos</button>}</>}<button className="mini" onClick={next} disabled={busy}>{card.today?"Atender a otro cliente":"Cambiar cliente"}</button></>:<><h2>Validar tarjeta del cliente</h2><p>Pide al cliente que abra <strong>Mostrar mi QR</strong> en su tarjeta.</p>{scanning?<><Scanner onRead={read} onFail={s=>{setScanning(false);setMessage(s)}}/><button className="mini" onClick={()=>setScanning(false)}>Cerrar cámara</button></>:<div className="staffButtons"><button className="primary" disabled={busy} onClick={()=>{setMessage("");setScanning(true)}}><ScanLine/> Escanear con la cámara</button><button className="mini" disabled={busy} onClick={()=>file.current?.click()}><ImagePlus/> Leer una captura</button></div>}<input type="file" hidden accept="image/*" ref={file} onChange={e=>{if(e.target.files?.[0])photo(e.target.files[0])}}/><form className="staffManual" onSubmit={e=>{e.preventDefault();lookup(input)}}><label>RUT o código de socio<input value={input} onChange={e=>setInput(e.target.value)} onBlur={e=>setInput(formatRut(e.currentTarget.value))} placeholder="12.345.678-5 o código de socio" required/></label><button className="mini" disabled={busy}>Buscar tarjeta</button></form></>}
 {message&&<p className="warning" role="alert">{message}</p>}</section><div className="staffLinks"><a href="/mostrador.html">Ver QR para inscribir clientes</a>{auth&&<button disabled={busy} onClick={async()=>{try{await api("staffLogout");next();setAuth(false);setScanning(false)}catch(e){failure(e)}}}>Cerrar mostrador</button>}</div></main></>;
}
