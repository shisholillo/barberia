export function clientCode(raw:string,origin:string){
 const value=raw.trim();
 if(/^[a-f0-9]{10}$/i.test(value))return value.toUpperCase();
 try{
  const u=new URL(value);
  if(u.origin!==origin||!["/","/barbero","/barbero/"].includes(u.pathname))return "";
  const code=u.searchParams.get("mostrador")||"";
  return /^[a-f0-9]{10}$/i.test(code)?code.toUpperCase():"";
 }catch{return ""}
}
