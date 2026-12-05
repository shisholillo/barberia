self.addEventListener("push",e=>e.waitUntil((async()=>{
 let body="Tienes novedades en tu tarjeta del club.";
 try{const s=await (await fetch("/api/club",{credentials:"include",cache:"no-store"})).json();if(s.inactive)body="¿Repasamos ese fade? Ya pasaron cuatro semanas desde tu última visita.";else if(s.balance===5)body="¡Te falta un sello para tu corte gratis!";else if(s.balance>=6)body="Ya puedes canjear tu corte gratis."}catch{}
 await self.registration.showNotification("Barbería Norte",{body,tag:"club-norte",icon:"/icon.png"});
})()));
self.addEventListener("notificationclick",e=>{e.notification.close();e.waitUntil(clients.openWindow("/"))});
