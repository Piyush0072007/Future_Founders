const prefix='future-founders-v1:';
export function read<T>(key:string,fallback:T):T {try {const value=localStorage.getItem(prefix+key);return value===null?fallback:JSON.parse(value) as T;}catch{return fallback}}
export function save(key:string,value:unknown):boolean {try{localStorage.setItem(prefix+key,JSON.stringify(value));return true;}catch{return false}}
export async function copy(text:string):Promise<boolean>{try{if(navigator.clipboard){await navigator.clipboard.writeText(text);return true}}catch{}try{const field=document.createElement('textarea');field.value=text;field.style.cssText='position:fixed;left:-9999px;top:0';document.body.append(field);field.select();const result=document.execCommand('copy');field.remove();return result}catch{return false}}
