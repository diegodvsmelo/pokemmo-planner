import {regions, type Catalog, type Encounter, type Entry, type Pokemon, type Region, type Run} from './types';

export const initialRun: Run = {
  schema:1, order:[...regions], rules:{individual:true,max:460,wholeFamily:false,budget:false,total:2500,
    unevolved:false,repeat:'family',outsideDex:true,transfer:true,market:false},
  teams:{Kanto:[],Johto:[],Hoenn:[],Sinnoh:[],Unova:[]},red:[],redBudget:2500,
};

export function indexCatalog(data:Catalog) {
  const pokemon=new Map(data.pokemon.map(p=>[p.id,p]));
  const families=new Map<number,Pokemon[]>();
  for(const p of data.pokemon) families.set(p.family,[...(families.get(p.family)??[]),p]);
  return {pokemon,families,moves:new Map(data.moves.map(m=>[m.id,m]))};
}
export type Index = ReturnType<typeof indexCatalog>;

export function teamAbility(pokemon:Pokemon|undefined,selected?:string){
  if(!pokemon)return '';
  if(selected&&pokemon.abilities.includes(selected))return selected;
  if(selected==='Lightningrod'&&pokemon.abilities.includes('Lightning Rod'))return 'Lightning Rod';
  return pokemon.defaultAbility??pokemon.abilities.find(a=>a!=='--'&&a!==pokemon.hiddenAbility)??'';
}

export function eligibility(p:Pokemon, run:Run, region:Region, index:Index, editing?:string) {
  const rules=run.rules;
  const failures:string[]=[];
  if(p.battleOnly) failures.push('Forma disponível somente como defensor no catálogo');
  if(p.unavailable) failures.push('Sem obtenção registrada na base');
  if (rules.individual && p.bst>rules.max) failures.push(`BST acima de ${rules.max}`);
  if (rules.individual && rules.wholeFamily && index.families.get(p.family)?.some(f=>!f.evolves.length && f.id===f.base && f.bst>rules.max))
    failures.push('Uma forma final da linhagem excede o teto');
  if (rules.unevolved && !p.evolves.length) failures.push('Esta forma não evolui no PokeMMO');
  if (!rules.outsideDex && !p.dex.includes(region)) failures.push('Fora da Dex regional');
  if (rules.repeat!=='allow' && Object.values(run.teams).flat().some(e=>{
    if(e.uid===editing) return false;
    const other=index.pokemon.get(e.id);
    return rules.repeat==='family' ? other?.family===p.family : other?.base===p.base;
  })) failures.push(rules.repeat==='family'?'Linhagem já escolhida':'Espécie já escolhida');
  if (rules.budget && total(run.teams[region].filter(e=>e.uid!==editing),index)+p.bst>rules.total)
    failures.push('Ultrapassa o orçamento regional');
  return failures;
}
export const total = (entries:Entry[], index:Index) => entries.reduce((sum,e)=>sum+(index.pokemon.get(e.id)?.bst??0),0);
export function teamSlots(entries:Entry[]){
  const slots=Array<Entry|undefined>(6).fill(undefined);
  const unplaced=[];
  for(const entry of entries){
    const position=entry.position;
    if(position!==undefined&&Number.isInteger(position)&&position>=0&&position<slots.length&&!slots[position]) slots[position]=entry;
    else unplaced.push(entry);
  }
  for(const entry of unplaced){
    const position=slots.indexOf(undefined);
    if(position!==-1) slots[position]=entry;
  }
  return slots;
}
export function redTeam(run:Run){
  const candidates=new Map(run.order.flatMap(region=>run.teams[region].map(entry=>[entry.uid,{region,entry}] as const)));
  return run.red.flatMap(uid=>{const candidate=candidates.get(uid);return candidate?[candidate]:[];});
}
export function redIssues(run:Run,index:Index){
  const picks=redTeam(run);
  const counts=run.order.map(r=>picks.filter(p=>p.region===r).length);
  const failures:string[]=[];
  if(picks.length!==6||counts.some(n=>n<1||n>2)) failures.push('Escolha seis no total, com dois de uma região e um de cada outra.');
  if(run.rules.budget&&total(picks.map(p=>p.entry),index)>run.redBudget) failures.push('O total excede o orçamento do Red.');
  for(const {entry,region} of picks){
    const p=index.pokemon.get(entry.id);
    if(!p){failures.push('Uma forma escolhida não consta na base atual.');continue;}
    const invalid=eligibility(p,{...run,rules:{...run.rules,budget:false}},region,index,entry.uid);
    if(invalid.length) failures.push(`${p.name}: ${invalid.join(', ')}.`);
  }
  return failures;
}

function validEntry(e:unknown):e is Entry {
  if(!e||typeof e!=='object') return false;
  const v=e as Entry;
  return typeof v.uid==='string' && v.uid.length>0 && Number.isInteger(v.id) &&
    (v.level===undefined||Number.isInteger(v.level)&&v.level>=1&&v.level<=100) &&
    (v.origin===undefined||regions.includes(v.origin)) && Array.isArray(v.moves) &&
    v.moves.length<=4 && v.moves.every(Number.isInteger) &&
    (v.position===undefined||Number.isInteger(v.position)&&v.position>=0&&v.position<6) &&
    (v.ability===undefined||typeof v.ability==='string') && (v.item===undefined||typeof v.item==='string'&&v.item.length<=80);
}
export function validateRun(x:unknown,index?:Index):Run {
  if(!x||typeof x!=='object') throw new Error('Arquivo de run inválido.');
  const run=x as Run;
  const rule=run.rules;
  if(run.schema!==1||!Array.isArray(run.order)||run.order.length!==5||new Set(run.order).size!==5||
    !run.order.every(r=>regions.includes(r))||!rule||!run.teams||!run.red||
    !['allow','species','family'].includes(rule.repeat)||
    ![rule.individual,rule.wholeFamily,rule.budget,rule.unevolved,rule.outsideDex,rule.transfer,rule.market].every(v=>typeof v==='boolean')||
    ![rule.max,rule.total,run.redBudget].every(v=>Number.isInteger(v)&&v>0&&v<=6000)||
    !regions.every(r=>Array.isArray(run.teams[r])&&run.teams[r].length<=6&&run.teams[r].every(validEntry)))
    throw new Error('O arquivo não corresponde ao formato de run da V1.');
  const entries=regions.flatMap(r=>run.teams[r]);
  const ids=new Set(entries.map(e=>e.uid));
  if(ids.size!==entries.length||!Array.isArray(run.red)||new Set(run.red).size!==run.red.length||
    run.red.length>6||run.red.some(id=>!ids.has(id))||
    (index&&entries.some(e=>!index.pokemon.has(e.id)||e.moves.some(m=>m!==0&&!index.moves.has(m)))))
    throw new Error('A run contém Pokémon, seleções ou golpes inválidos.');
  return run;
}

type Gate = {badge:number; requirement?:string};
const groups:Record<Region,[number,string,string?][]> = {
  Kanto:[
    [0,'Pallet Town|Viridian City|Viridian Forest|Route 1|Route 2|Route 22'],
    [1,'Route 3|Route 4|Mt. Moon|Cerulean City|Route 24|Route 25'],
    [2,"Route 5|Route 6|Route 11|Vermilion City|Diglett'S Cave|S.S. Anne"],
    [3,'Route 9|Route 10|Rock Tunnel|Pokémon Tower|Route 7|Route 8','Rock Tunnel e acesso a Lavender/Celadon'],
    [4,'Celadon City|Route 12|Route 13|Route 14|Route 15|Route 16|Route 17|Route 18|Fuchsia City|Safari Zone','Poké Flute nas passagens com Snorlax'],
    [5,'Route 19|Route 20|Route 21|Seafoam Islands|Cinnabar Island|Power Plant|Pokémon Mansion','Surf'],
    [7,'One Island|Cape Brink|Kindle Road|Berry Forest|Bond Bridge|Mt. Ember|Treasure Beach','Sevii após Blaine'],
    [8,'Route 23|Victory Road'],[9,'Cerulean Cave|Altering Cave|Pattern Bush|Five Island|Four Island|Icefall Cave|Lost Cave|Sevault Canyon|Tanoby Ruins'],
  ],
  Johto:[
    [0,'New Bark Town|Cherrygrove City|Route 29|Route 30|Route 31|Violet City|Sprout Tower|Route 46'],
    [1,'Route 32|Route 33|Union Cave|SLOWPOKE Well|Azalea Town|Ruins of Alph'],
    [2,'Ilex Forest|Route 34|Route 35|Goldenrod City|National Park|Pokéathlon Dome','Cut para avançar além de Ilex Forest'],
    [3,'Route 36|Route 37|Ecruteak City|Burned Tower','SquirtBottle onde Sudowoodo bloqueia a rota'],
    [4,'Route 38|Route 39|Olivine City|Route 40|Route 41|Cianwood City|Route 42','Surf nas rotas marítimas'],
    [5,'Cliff Cave|Cliff Edge Gate|Route 47|Route 48|Safari Zone|Safari Zone Gate','Missão do farol para liberar a Safari Zone'],
    [6,'Route 43|Lake of Rage|Mahogany Town|Team Rocket HQ'],
    [7,'Route 44|Ice Path|Blackthorn City|Dragon\'s Den|Route 45|Whirl Islands','Whirlpool nas passagens aplicáveis'],
    [8,'Route 26|Route 27|Tohjo Falls|Victory Road|Bell Tower','Progresso final de Johto, incluindo Ho-Oh para seguir à Liga'],
    [10,'Route 28|Mt. Silver|Mt. Silver Cave','Cinco Ligas e Dex OT'],
  ],
  Hoenn:[
    [0,'Route 101|Route 102|Route 103|Route 104|Route 116|Petalburg City|Petalburg Woods|Rustboro City|Rusturf Tunnel'],
    [1,'Dewford Town|Granite Cave'],[2,'Slateport City|Route 110|Route 117'],
    [3,'Route 111|Route 112|Route 113|Route 114|Fiery Path|Jagged Pass|Meteor Falls','Go-Goggles para o deserto da Route 111'],
    [5,'Route 118|Route 119|Route 120|Route 121|Route 123|Safari Zone|Lilycove City|New Mauville|Mt. Pyre','Surf para atravessar a Route 118'],
    [6,'Route 122|Magma Hideout|Aqua Hideout'],[7,'Route 124|Route 125|Route 126|Route 127|Route 128|Route 129|Route 130|Route 131|Route 132|Route 133|Route 134|Underwater|Seafloor Cavern|Shoal Cave|Cave Of Origin','Dive para áreas submersas'],
    [8,'Ever Grande City|Victory Road','Waterfall para Ever Grande'],
    [9,'Altering Cave|Artisan Cave|Battle Frontier|Desert Underpass'],
  ],
  Sinnoh:[
    [0,'Route 201|Route 202|Route 203|Route 207|Lake Verity|Oreburgh Gate|Oreburgh Mine|Twinleaf Town'],
    [1,'Route 205|Valley Windworks|Eterna Forest|Eterna City'],
    [2,'Old Chateau|Route 206|Wayward Cave|Route 208','Cut para Old Chateau'],
    [3,'Route 209|Solaceon Ruins|Route 210|Route 215'],
    [4,'Route 214|Ruin Maniac Cave|Maniac Tunnel|Valor Lakefront|Route 213|Pastoria City|Great Marsh|Route 212|Trophy Garden'],
    [5,'Celestic Town'],[6,'Canalave City|Iron Island','Surf'],
    [7,'Route 216|Route 217|Acuity Lakefront|Lake Acuity|Sunyshore City','Progresso de Team Galactic para Sunyshore'],
    [8,'Route 223|Victory Road|Pokémon League'],[9,'Snowpoint Temple|Stark Mountain|Resort Area|Route 224|Route 225|Route 226|Route 227|Route 228|Route 229|Route 230'],
  ],
  Unova:[
    [0,'Route 1|Route 2|Striaton City'],[1,'Route 3|Wellspring Cave|Dreamyard','Cut para a grama de Dreamyard'],
    [2,'Pinwheel Forest'],[3,'Route 4|Desert Resort|Relic Castle|Route 5|Route 16|Lostlorn Forest'],
    [4,'Driftveil Drawbridge|Driftveil City|Cold Storage'],[5,'Route 6|Chargestone Cave|Mistralton Cave|Guidance Chamber'],
    [6,'Route 7|Celestial Tower|Twist Mountain|Route 17|Route 18|P2 Laboratory','Surf para Route 17/18'],
    [7,'Dragonspiral Tower|Moor of Icirrus|Icirrus City|Route 8|Route 9'],
    [8,'Route 10|Trial Chamber|Victory Road'],[9,'Route 11|Route 12|Route 13|Route 14|Route 15|Challenger\'s Cave|Giant Chasm|Undella Bay|Undella Town|Marvelous Bridge|Village Bridge'],
  ],
};
const gates = Object.fromEntries(regions.map(region=>[region,new Map(groups[region].flatMap(([badge,names,requirement])=>
  names.split('|').map(name=>[name.toLowerCase(),{badge,requirement} as Gate]))) ])) as Record<Region,Map<string,Gate>>;
export function access(encounter:Encounter):Gate|undefined {
  const {area, place, region, method}=encounter;
  let gate=gates[region].get(area.toLowerCase());
  if (region==='Sinnoh'&&area==='Route 204'){
    gate=place.includes('South')?{badge:0}:place.includes('North')?{badge:1,requirement:'Rock Smash'}:undefined;
  }
  if ((region==='Hoenn'&&/Safari Zone \((Northeast|Southeast)/.test(place)) ||
    (region==='Unova'&&/Dreamyard \(B1F\)|Relic Castle \(Depths\)/.test(place)) ||
    (region==='Sinnoh'&&/Victory Road \(.*East\)/.test(place))) gate={badge:9,requirement:'Área de pós-Liga'};
  if (/\((Back Room|B2F|Depths)\)/.test(place)&&['Meteor Falls','Union Cave','Wellspring Cave'].includes(area))
    gate=area==='Meteor Falls'?{badge:9}:undefined;
  if (method==='Super Rod' && ['Unova','Sinnoh'].includes(region) && gate && gate.badge<9)
    return {badge:9,requirement:'Super Rod pelo desbloqueio local'};
  if(region==='Unova'&&['Old Rod','Good Rod','Fishing'].includes(method)) return undefined;
  if(region==='Johto'&&area==='Dragon\'s Den')gate={badge:7,requirement:'Derrotar Clair antes de entrar'};
  if(region==='Kanto'&&area==='Mt. Ember'&&place.includes('(B')) gate={badge:9,requirement:'Subsolo da missão pós-Liga'};
  if(region==='Johto'&&area==='Dark Cave')
    gate=place.includes('South')?{badge:0}:place.includes('North')?{badge:7}:undefined;
  if (!gate) return;
  const hm:Record<string,string>={Water:'Surf',Underwater:'Dive',Rocks:'Rock Smash',Headbutt:'Headbutt', 'Super Rod':'Super Rod','Good Rod':'Good Rod','Old Rod':'Old Rod'};
  const surfBadge:Record<Region,number>={Kanto:5,Johto:4,Hoenn:5,Sinnoh:5,Unova:6};
  const rockBadge:Record<Region,number>={Kanto:7,Johto:1,Hoenn:3,Sinnoh:1,Unova:2};
  const rodBadge:Record<Region,number>={Kanto:4,Johto:8,Hoenn:7,Sinnoh:9,Unova:9};
  const oldBadge:Record<Region,number>={Kanto:2,Johto:1,Hoenn:1,Sinnoh:0,Unova:9};
  const goodBadge:Record<Region,number>={Kanto:4,Johto:4,Hoenn:5,Sinnoh:3,Unova:9};
  const needed=method==='Water'?surfBadge[region]:method==='Rocks'?rockBadge[region]:
    method==='Super Rod'?rodBadge[region]:method==='Old Rod'?oldBadge[region]:method==='Good Rod'?goodBadge[region]:0;
  const requirement=[gate.requirement,hm[method],encounter.lure?'Lure':undefined,encounter.horde?'Horda':undefined].filter(Boolean).join(' · ');
  return {badge:Math.max(gate.badge,needed),requirement};
}

const leagueCaps:Record<Region,number>={Kanto:62,Johto:55,Hoenn:58,Sinnoh:60,Unova:56};
export function capFor(data:Catalog,region:Region,badge:number|null,battleId?:string){
  if(badge===null) return null;
  if(badge===8) return leagueCaps[region];
  const battles=data.battles.filter(b=>b.region===region&&b.gym===badge+1);
  const battle=battles.find(b=>b.id===battleId)??battles[0];
  return battle?.party.length ? Math.max(...battle.party.map(p=>p.level)) : null;
}
export type Availability = {kind:'local'|'transfer'|'market'|'later'|'unknown'|'unavailable'; text:string; detail:string; encounter?:Encounter; level?:number};
export function availability(p:Pokemon,region:Region,badge:number|null,cap:number|null,run:Run,index:Index,
  matches:(encounter:Encounter)=>boolean=()=>true):Availability {
  if(p.battleOnly||p.unavailable)return {kind:'unavailable',text:'Sem obtenção',detail:p.battleOnly?'Forma de batalha na base.':'Sem método de obtenção registrado na base do PokeMMO.'};
  const ancestors=(candidate:Pokemon):{pokemon:Pokemon; level:number; evolution:string[]}[]=>{
    const gathered=[{pokemon:candidate,level:0,evolution:[] as string[]}];
    for(const id of candidate.parents){
      const parent=index.pokemon.get(id);
      if(!parent) continue;
      const evolution=parent.evolves.find(e=>e.id===candidate.base);
      if(!evolution) continue;
      const numeric=/^(LEVEL|LEVEL_MALE|LEVEL_FEMALE|PERSONALITY_(HIGH|LOW)|ATK_.*|ALLOW_MONSTER_CREATION|CREATE_EXTRA_MONSTER)$/.test(evolution.type);
      const label=numeric?`evolução no nv. ${evolution.val}`:evolutionLabel(evolution);
      for(const step of ancestors(parent)) gathered.push({pokemon:step.pokemon,level:Math.max(step.level,numeric?evolution.val:0),evolution:[...step.evolution,label]});
    }
    return gathered;
  };
  const visited = run.order.slice(0,run.order.indexOf(region));
  let best:Availability|undefined;
  const priority={local:0,transfer:1,later:2,unknown:3,market:4};
  let rank=Infinity;
  for(const path of ancestors(p)) for(const e of path.pokemon.encounters){
    if(!matches(e)) continue;
    const local=e.region===region;
    if(!local&&(!run.rules.transfer||!visited.includes(e.region))) continue;
    const gate=access(e);
    const level=Math.max(e.min??0,path.level);
    const uncertain=!gate||(badge!==null&&!cap&&badge<8);
    const special=path.evolution.length>0 && path.evolution.some(s=>!s.startsWith('evolução no nv.'));
    const canUse=local&&badge===null||!!gate&&gate.badge<=(local?(badge??9):9)&&(cap===null||level<=cap);
    const kind=canUse&&!special?(local?'local':'transfer'):uncertain||special?'unknown':'later';
    const score=priority[kind]*1000+(gate?.badge??11)*100+Math.min(level,99)+(path.evolution.length/10);
    if(score>=rank) continue;
    rank=score;
    best={kind,
      text:{local:'Disponível na região',transfer:'Trazer de outra região',later:'Mais adiante',unknown:'Disponibilidade a conferir',market:'Consultar GTL'}[kind],
      detail:[e.region+' · '+e.place,e.method,level?`nv. ${level}+`:undefined,gate?.requirement,
        gate&&gate.badge>(badge??8)&&(kind==='later'||badge===null)?(gate.badge===9?'pós-Liga':gate.badge===10?'após as cinco Ligas e Dex OT':`após ${gate.badge} insígnias`):undefined,
        ...path.evolution].filter(Boolean).join(' · '),encounter:e,level:level||undefined};
  }
  if(best&&(best.kind==='local'||best.kind==='transfer'||!run.rules.market)) return best;
  if(run.rules.market) return {kind:'market',text:'Consultar GTL',detail:best?`Origem conhecida: ${best.detail}. Estoque e nível no GTL a conferir.`:'Sem origem confirmada para este marco. Estoque e nível a conferir no jogo.'};
  return {kind:'unknown',text:'Origem não confirmada',detail:'As fontes disponíveis não confirmam aquisição para estas regras e este marco.'};
}
export function evolutionLabel(e:{type:string;val:number;item_name?:string}){
  if(e.item_name) return e.type.includes('TRADE')?`troca com ${e.item_name}`:`${e.item_name} (${e.type.includes('LEVEL')?'subir nível':'usar'})`;
  const labels:Record<string,string>={HAPPINESS:'amizade',HAPPINESS_DAY:'amizade de dia',HAPPINESS_NIGHT:'amizade à noite',TRADE:'troca',TRADE_FOR_OPPOSITE:'troca com Karrablast ou Shelmet',MAX_BEAUTY:'beleza',LEVEL_WITH_SKILL:'subir nível com golpe específico',LEVEL_LOCATION_1:'subir nível em área magnética',LEVEL_LOCATION_2:'subir nível perto de Moss Rock',LEVEL_LOCATION_3:'subir nível perto de Ice Rock',LEVEL_WITH_MONSTER:'subir nível com espécie exigida na equipe',CREATE_EXTRA_MONSTER:`nv. ${e.val}, vaga no time e Poké Ball`,LEVEL_FEMALE:`nv. ${e.val}, fêmea`,LEVEL_MALE:`nv. ${e.val}, macho`};
  if(labels[e.type]) return labels[e.type];
  if(e.type==='LEVEL') return `nv. ${e.val}`;
  if(e.val) return `nv. ${e.val} (${e.type.toLowerCase().replaceAll('_',' ')})`;
  return e.type.toLowerCase().replaceAll('_',' ');
}
