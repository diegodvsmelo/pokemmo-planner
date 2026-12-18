import type {Catalog,SaveBook} from './types';

type Manifest={schema:1;version:string;checkedAt:string;publishedAt:string;file:string;upstream?:string|null};
let connection:Promise<IDBDatabase>|undefined;
function db(){
  return connection??=new Promise((resolve,reject)=>{
    const request=indexedDB.open('atlas-pokemmo',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('data');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
export async function load<T>(key:string) {
  const database=await db();
  return new Promise<T|undefined>((resolve,reject)=>{
    const request=database.transaction('data').objectStore('data').get(key);
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
async function save(key:string,value:unknown){
  const database=await db();
  return new Promise<void>((resolve,reject)=>{
    const tx=database.transaction('data','readwrite');
    tx.objectStore('data').put(value,key);
    tx.oncomplete=()=>resolve();
    tx.onabort=()=>reject(tx.error);
    tx.onerror=()=>reject(tx.error);
  });
}
export const saveTeams=(book:SaveBook)=>save('team-saves',book);
const catalogUrl=new URL('./data/',document.baseURI);
async function json<T>(url:URL):Promise<T>{
  const result=await fetch(url,{cache:'no-cache',signal:AbortSignal.timeout(12000)});
  if(!result.ok) throw new Error(`HTTP ${result.status}`);
  return result.json();
}
export async function refreshCatalog(){
  const cached=await load<{data:Catalog;manifest:Manifest}>('catalog').catch(()=>undefined);
  try{
    const manifest=await json<Manifest>(new URL('manifest.json',catalogUrl));
    if(manifest.schema!==1||!/^[a-f0-9]{14}$/.test(manifest.version)||manifest.file!=='catalog.json') throw new Error('Manifesto inválido.');
    const url=new URL(manifest.file,catalogUrl);
    url.searchParams.set('v',manifest.version);
    const data=cached?.data.version===manifest.version?cached.data:await json<Catalog>(url);
    if(data.schema!==1||data.version!==manifest.version||!Array.isArray(data.pokemon)||data.pokemon.length<600||
       !Array.isArray(data.moves)||!Array.isArray(data.battles)) throw new Error('Catálogo incompleto ou publicação em andamento.');
    await save('catalog',{data,manifest}).catch(()=>{});
    return {data,manifest,offline:false};
  }catch(error){
    if(!cached) throw error;
    return {...cached,offline:true};
  }
}
