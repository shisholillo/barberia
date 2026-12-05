"use client";
import {useEffect,useRef} from "react";
import jsQR from "jsqr";
export function decodeFrame(source:CanvasImageSource,w:number,h:number,canvas:HTMLCanvasElement,max:number){
 if(!w||!h)return "";
 const scale=Math.min(1,max/Math.max(w,h));canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
 const ctx=canvas.getContext("2d",{willReadFrequently:true});if(!ctx)throw Error("No se pudo leer la imagen.");
 ctx.drawImage(source,0,0,canvas.width,canvas.height);const img=ctx.getImageData(0,0,canvas.width,canvas.height);
 return jsQR(img.data,img.width,img.height,{inversionAttempts:"attemptBoth"})?.data||"";
}
export default function Scanner({onRead,onFail}:{onRead:(s:string)=>void,onFail:(s:string)=>void}){
 const element=useRef<HTMLVideoElement>(null),callbacks=useRef({onRead,onFail});callbacks.current={onRead,onFail};
 useEffect(()=>{let active=true,stream:MediaStream|undefined,timer:ReturnType<typeof setTimeout>;
 const canvas=document.createElement("canvas");
 function stop(){stream?.getTracks().forEach(t=>t.stop());clearTimeout(timer)}
 async function start(){try{
 if(!navigator.mediaDevices?.getUserMedia)throw Error();
 stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1280}},audio:false});
 const video=element.current;if(!active||!video){stop();return}
 video.srcObject=stream;await video.play();
 function frame(){if(!active||!video)return;
 try{const value=video.readyState>=2?decodeFrame(video,video.videoWidth,video.videoHeight,canvas,900):"";
 if(value){stop();callbacks.current.onRead(value);return}timer=setTimeout(frame,160)}
 catch{stop();callbacks.current.onFail("La lectura se interrumpió. Intenta otra vez o carga una captura.")}}
 frame();
 }catch{stop();if(active)callbacks.current.onFail("Chrome no pudo abrir la cámara. Permite su uso en este sitio, carga una captura o escribe el código del cliente.")}}
 start();return()=>{active=false;stop()}},[]);
 return <video className="scanVideo" ref={element} muted playsInline autoPlay aria-label="Vista de la cámara para leer el QR"/>;
}
