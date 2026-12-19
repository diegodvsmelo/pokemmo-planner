import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {heldEffects} from '../data/held-effects.mjs';

const hub = 'https://raw.githubusercontent.com/PokeMMO-Tools/pokemmo-hub/main/src/data/pokemmo/';
const revision = 'https://api.github.com/repos/PokeMMO-Tools/pokemmo-hub/commits?path=src/data/pokemmo&per_page=1';
const offline = process.argv[2];
const folder = 'public/data';
const read = async name => {
  if (offline) return JSON.parse(await fs.readFile(`${offline}/${name}.json`,'utf8'));
  const result = await fetch(hub + name + '.json',{signal:AbortSignal.timeout(35000)});
  if (!result.ok) throw new Error(`${name}: HTTP ${result.status}`);
  return result.json();
};
await fs.mkdir(folder,{recursive:true});
const battles = JSON.parse(await fs.readFile('data/battles.json','utf8'));
const storyBattles = JSON.parse(await fs.readFile('data/story-battles.json','utf8'));
const {checkedOn:battlesReviewedOn,battles:gymTrainers} = JSON.parse(await fs.readFile('data/gym-trainers.json','utf8'));
battles.push(...storyBattles,...gymTrainers);
const gifts = JSON.parse(await fs.readFile('data/gifts.json','utf8'));
const moveEffects=JSON.parse(await fs.readFile('data/move-effects.json','utf8'));
const [source,dexRows,moveRows,itemRows] = await Promise.all(['monster','dex','moves','item'].map(read));
const dex = new Map(dexRows.map(row=>[row.id,row]));
const regions = ['Kanto','Johto','Hoenn','Sinnoh','Unova'];
const identity = new Map();
const bases = new Map(source.filter(p=>p.obtainable && p.id>=1 && p.id<=649).map(p=>[p.id,p]));
for(const p of bases.values()){
  identity.set(p.id,{base:p.id,name:p.name});
  for(const f of p.forms??[]){
    if (f.id!==p.id && f.is_released && !f.is_costume && [653,654,657,658,659,660,661,665].includes(f.id))
      identity.set(f.id,{base:p.id,name:f.name});
  }
}
const battleOnly = new Map([[643,{base:643,name:'Reshiram'}],[487,{base:487,name:'Giratina'}],[656,{base:487,name:'Giratina (Origin Form)'}]]);
for(const [id,form] of battleOnly) if(!identity.has(id)) identity.set(id,form);
for(const p of source){
  if(p.id>=1 && p.id<=649 && !identity.has(p.id) && regions.some(region=>dex.get(p.id)?.[region.toLowerCase()]>0))
    identity.set(p.id,{base:p.id,name:p.name});
}
const parents = new Map();
for(const p of bases.values()) for(const edge of p.evolutions??[]){
  const list=parents.get(edge.id)??[];
  list.push(p.id);
  parents.set(edge.id,list);
}
function root(id, seen = new Set()){
  if(seen.has(id)) throw new Error('Ciclo evolutivo');
  seen.add(id);
  return parents.get(id)?.[0] ? root(parents.get(id)[0],seen) : id;
}
const unique = list => [...new Set(list)];
const abilityName = ({name}) => name==='Lightningrod'?'Lightning Rod':name;
const pokemon = source.filter(p=>identity.has(p.id)).map(p=>{
  const {base,name}=identity.get(p.id);
  const b=bases.get(base)??source.find(q=>q.id===base)??p;
  const obtainable=bases.has(base);
  const defenderOnly=!obtainable&&battleOnly.has(p.id);
  const match = w=>base===550 ? (w.form===1)===(p.id===665) : true;
  const abilitySlots=p.abilities??b.abilities??[];
  const regularAbilities=abilitySlots.slice(0,2).filter(a=>a.id>0).map(abilityName);
  const hiddenAbility=abilitySlots[2]?.id>0?abilityName(abilitySlots[2]):undefined;
  return {
    id:p.id,base,family:root(base),name,types:unique(p.types),stats:p.stats,
    battleOnly:defenderOnly,
    unavailable:!obtainable&&!defenderOnly,
    bst:Object.values(p.stats).reduce((sum,n)=>sum+n,0),
    dex:regions.filter(region=>dex.get(base)?.[region.toLowerCase()]>0),
    abilities:unique(abilitySlots.filter(a=>a.id>0).map(abilityName)),
    defaultAbility:regularAbilities[0],hiddenAbility,
    parents:parents.get(base)??[], evolves:(p.evolutions??b.evolutions??[]).filter(e=>bases.has(e.id)),
    encounters:[
      ...(base===p.id||p.id===665 ? b.locations.filter(match).map(w=>({
        region:w.region_name,area:w.location_name,place:w.location_name_full,method:w.type,min:w.min_level||null,max:w.max_level||null,
        season:w.season,rarity:[w.rarity_morning,w.rarity_day,w.rarity_night],horde:w.is_horde_3x||w.is_horde_5x||w.type==='Sweet Scent',
        lure:[w.rarity_morning,w.rarity_day,w.rarity_night].includes('Lure')
      })) : []), ...(gifts[p.id]??[])
    ],learn:p.moves??b.moves??[]
  };
}).filter(p=>p.bst>0);
if(pokemon.length<600||moveRows.length<500||pokemon.some(p=>p.types.length<1||p.types.length>2||p.encounters.some(e=>!regions.includes(e.region)))) throw new Error('Formato ou cobertura inesperados na fonte');
const moves=moveRows.filter(m=>m.id>0&&m.type).map(m=>({id:m.id,name:m.name,type:m.type,category:m.skill_damage_type,power:m.base_power,accuracy:m.base_accuracy,priority:m.priority,fixed:m.true_damage,description:moveEffects[m.id]}));
const itemKey=name=>name.toLowerCase().replace(/[^a-z0-9]/g,'');
const battleItems=new Map(itemRows.filter(i=>(i.category===0||i.category===2)&&i.en_name).map(i=>[itemKey(i.en_name),i]));
const heldItems=Object.entries(heldEffects).flatMap(([name,description])=>{
  const item=battleItems.get(itemKey(name));
  if(!item)return [];
  const category=item.category===2?'Berry':name.endsWith(' Gem')?'Gem':'Equipamento';
  return [{id:item.id,name:item.en_name,category,description}];
}).sort((a,b)=>a.name.localeCompare(b.name));
const payload={pokemon,moves,battles,heldItems,battlesReviewedOn};
const version=createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0,14);
const checkedAt=new Date().toISOString();
let upstream=null;
if(!offline){
  try{
    const response=await fetch(revision,{signal:AbortSignal.timeout(15000)});
    if(response.ok) upstream=(await response.json())[0]?.sha??null;
  }catch{ /* the source data itself was already validated */ }
}
const previous=await fs.readFile(`${folder}/manifest.json`,'utf8').then(JSON.parse).catch(()=>null);
const manifest={schema:1,version, checkedAt,file:'catalog.json',upstream:upstream??previous?.upstream??null,
  publishedAt:previous?.version===version ? previous.publishedAt : checkedAt};
if(previous?.version!==version)
  await fs.writeFile(`${folder}/catalog.json`,JSON.stringify({schema:1,version,checkedAt,...payload}));
await fs.writeFile(`${folder}/manifest.json`,JSON.stringify(manifest,null,2)+'\n');
console.log(`${pokemon.length} formas, ${moves.length} golpes, ${heldItems.length} itens equipáveis e ${battles.length} lutas · ${version}`);
