const encoder = new TextEncoder();
const hex = (data: ArrayBuffer) => Array.from(new Uint8Array(data), b => b.toString(16).padStart(2, "0")).join("");

export function normalizeRut(value: unknown) {
  if (typeof value !== "string" || value.length > 24) return null;
  const compact = value.trim().toUpperCase().replace(/[.\s-]/g, "");
  if (!/^\d{1,8}[\dK]$/.test(compact)) return null;
  const body = compact.slice(0, -1).replace(/^0+/, "");
  if (!body) return null;
  let sum = 0;
  for (let i = 0; i < body.length; i++) sum += Number(body[body.length - 1 - i]) * (2 + i % 6);
  const expected = "0123456789K"[(11 - sum % 11) % 11];
  return expected === compact.at(-1) ? body + "-" + expected : null;
}

export async function digest(secret: string, value: string) {
  if (!secret) throw new Error("Falta la configuración de tarjetas.");
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
}
const cookie = "norte_card";
export async function session(r: Request, secret: string) {
  const token = (r.headers.get("cookie") || "").split(/;\s*/).find(x => x.startsWith(cookie+"="))?.slice(cookie.length+1);
  if (!token || !/^rut_[0-9a-f]{64}\.\d+\.[0-9a-f]{64}$/.test(token)) return null;
  const [id,since,mac] = token.split(".");
  if (await digest(secret, "session:"+id+"."+since) !== mac) return null;
  return {id,since:Number(since)};
}
export async function memberCookie(id:string, since:number, secret:string) {
  const data=id+"."+since;
  return cookie+"="+data+"."+await digest(secret,"session:"+data)+"; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax";
}
export const forgetCookie = cookie+"=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax";
