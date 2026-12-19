import {statKeys,type Pokemon,type Move,type Stats,type StatKey} from './types';

const chart:Record<string,[string,string,string?]>={
  NORMAL:['','ROCK STEEL','GHOST'], FIRE:['GRASS ICE BUG STEEL','FIRE WATER ROCK DRAGON'],
  WATER:['FIRE GROUND ROCK','WATER GRASS DRAGON'], ELECTRIC:['WATER FLYING','ELECTRIC GRASS DRAGON','GROUND'],
  GRASS:['WATER GROUND ROCK','FIRE GRASS POISON FLYING BUG DRAGON STEEL'],
  ICE:['GRASS GROUND FLYING DRAGON','FIRE WATER ICE STEEL'],
  FIGHTING:['NORMAL ICE ROCK DARK STEEL','POISON FLYING PSYCHIC BUG','GHOST'],
  POISON:['GRASS','POISON GROUND ROCK GHOST','STEEL'],GROUND:['FIRE ELECTRIC POISON ROCK STEEL','GRASS BUG','FLYING'],
  FLYING:['GRASS FIGHTING BUG','ELECTRIC ROCK STEEL'],PSYCHIC:['FIGHTING POISON','PSYCHIC STEEL','DARK'],
  BUG:['GRASS PSYCHIC DARK','FIRE FIGHTING POISON FLYING GHOST STEEL'],ROCK:['FIRE ICE FLYING BUG','FIGHTING GROUND STEEL'],
  GHOST:['PSYCHIC GHOST','DARK STEEL','NORMAL'],DRAGON:['DRAGON','STEEL'],DARK:['PSYCHIC GHOST','FIGHTING DARK STEEL'],
  STEEL:['ICE ROCK','FIRE WATER ELECTRIC STEEL'],
};
export const types = Object.keys(chart);
export const typeLabels:Record<string,string>={NORMAL:'Normal',FIRE:'Fogo',WATER:'Água',ELECTRIC:'Elétrico',GRASS:'Planta',ICE:'Gelo',FIGHTING:'Lutador',POISON:'Veneno',GROUND:'Terrestre',FLYING:'Voador',PSYCHIC:'Psíquico',BUG:'Inseto',ROCK:'Pedra',GHOST:'Fantasma',DRAGON:'Dragão',DARK:'Sombrio',STEEL:'Aço'};
export function effectiveness(move:string,defender:string[],scrappy=false){
  const [strong,weak,immune='']=chart[move]??['',''];
  return defender.reduce((m,t)=>m*(immune.split(' ').includes(t)&&!(scrappy&&t==='GHOST')?0:
    strong.split(' ').includes(t)?2:weak.split(' ').includes(t)?0.5:1),1);
}
const nat:Record<string,[StatKey,StatKey]>={
  Lonely:['attack','defense'],Brave:['attack','speed'],Adamant:['attack','sp_attack'],Naughty:['attack','sp_defense'],
  Bold:['defense','attack'],Relaxed:['defense','speed'],Impish:['defense','sp_attack'],Lax:['defense','sp_defense'],
  Timid:['speed','attack'],Hasty:['speed','defense'],Jolly:['speed','sp_attack'],Naive:['speed','sp_defense'],
  Modest:['sp_attack','attack'],Mild:['sp_attack','defense'],Quiet:['sp_attack','speed'],Rash:['sp_attack','sp_defense'],
  Calm:['sp_defense','attack'],Gentle:['sp_defense','defense'],Sassy:['sp_defense','speed'],Careful:['sp_defense','sp_attack'],
};
export const natures=['Hardy','Docile','Serious','Bashful','Quirky',...Object.keys(nat).sort()];
export type Build={level:number;ivs:Stats;evs:Stats;nature:string;ability:string;item:string;stage:number;burned:boolean};
const stats=(n:number)=>Object.fromEntries(statKeys.map(key=>[key,n])) as Stats;
export const defaultBuild=(level=50):Build=>({level,ivs:stats(31),evs:stats(0),nature:'Hardy',item:'',ability:'',stage:0,burned:false});
export const items=['Assault Gear','Choice Band','Choice Specs','Eviolite','Expert Belt','Focus Sash','Leftovers','Life Orb','Light Ball'];
const resistanceBerries:Record<string,string>={
  'Chilan Berry':'NORMAL','Occa Berry':'FIRE','Passho Berry':'WATER','Wacan Berry':'ELECTRIC',
  'Rindo Berry':'GRASS','Yache Berry':'ICE','Chople Berry':'FIGHTING','Kebia Berry':'POISON',
  'Shuca Berry':'GROUND','Coba Berry':'FLYING','Payapa Berry':'PSYCHIC','Tanga Berry':'BUG',
  'Charti Berry':'ROCK','Kasib Berry':'GHOST','Haban Berry':'DRAGON','Colbur Berry':'DARK','Babiri Berry':'STEEL',
};
export function itemName(value=''){
  const name=value.trim();
  if(name.toLowerCase()==='assault vest')return 'Assault Gear';
  return [...items,...Object.keys(resistanceBerries)].find(item=>item.toLowerCase()===name.toLowerCase())??name;
}
export function finalStat(p:Pokemon,b:Build,key:StatKey){
  if(key==='hp'&&p.name==='Shedinja') return 1;
  const core=Math.floor((2*p.stats[key]+b.ivs[key]+Math.floor(b.evs[key]/4))*b.level/100);
  if(key==='hp') return core+b.level+10;
  const [up,down]=nat[b.nature]??[];
  return Math.floor((core+5)*(key===up?1.1:key===down?0.9:1));
}
function stage(number:number) {return number>=0?(2+number)/2:2/(2-number);}
export type Context={weather:string; critical:boolean; screen:boolean; spread:boolean; currentHp?:number; attackerHp?:number};
const abilityBypass=['Mold Breaker','Teravolt','Turboblaze'];
const immunities:Record<string,string[]>={
  GROUND:['Levitate'],FIRE:['Flash Fire'],WATER:['Water Absorb','Storm Drain','Dry Skin'],
  ELECTRIC:['Volt Absorb','Lightning Rod','Motor Drive'],GRASS:['Sap Sipper'],
};
export function matchup(type:string, defender:string[], defenseAbility='', attackAbility=''){
  const ability=abilityBypass.includes(attackAbility)?'':defenseAbility;
  const chartValue=effectiveness(type,defender,attackAbility==='Scrappy');
  if(immunities[type]?.includes(ability)||(ability==='Wonder Guard'&&chartValue<=1))
    return {chartValue:0,abilityModifier:1,multiplier:0};
  let abilityModifier=1;
  if(ability==='Thick Fat'&&['FIRE','ICE'].includes(type)||ability==='Heatproof'&&type==='FIRE') abilityModifier=0.5;
  if(ability==='Dry Skin'&&type==='FIRE') abilityModifier=1.25;
  if(chartValue>1&&['Filter','Solid Rock'].includes(ability)) abilityModifier=0.75;
  return {chartValue,abilityModifier,multiplier:chartValue*abilityModifier};
}
const modeled = ['Adaptability','Aerilate','Arena Trap','Battle Armor','Blaze','Chlorophyll','Clear Body','Compound Eyes','Dry Skin','Filter','Flash Fire','Guts','Heatproof','Huge Power','Immunity','Levitate','Lightning Rod','Mold Breaker','Motor Drive','Overgrow','Pickup','Pure Power','Rock Head','Sap Sipper','Scrappy','Shell Armor','Solid Rock','Static','Storm Drain','Sturdy','Technician','Teravolt','Thick Fat','Torrent','Turboblaze','Volt Absorb','Water Absorb','Wonder Guard'];
const ignored = ['Aerilate','Blaze','Overgrow','Torrent'];
const variable=/^(acrobatics|assurance|avalanche|beat up|brine|crush grip|earthquake underground|electro ball|eruption|facade|flail|fling|frustration|grass knot|gyro ball|heat crash|heavy slam|hex|hidden power|low kick|magnitude|natural gift|payback|present|punishment|rage fist|return|revenge|reversal|rollout|stored power|trump card|venoshock|water spout|weather ball|wring out)$/i;
const multi=/^(arm thrust|barrage|bone rush|bonemerang|bullet seed|comet punch|double hit|double kick|double ?slap|dual chop|fury attack|fury swipes|icicle spear|pin missile|rock blast|spike cannon|tail slap|triple kick|twineedle)$/i;
const inRange=(n:number,min:number,max:number)=>Number.isInteger(n)&&n>=min&&n<=max;

export function effectiveMove(move:Move,weather:string):Move{
  if(move.name!=='Weather Ball'||!['sun','rain','sand'].includes(weather)) return move;
  return {...move,power:100,type:weather==='sun'?'FIRE':weather==='rain'?'WATER':'ROCK'};
}

export function damage(attacker:Pokemon, a:Build, defender:Pokemon, d:Build, original:Move, c:Context){
  if(![a,d].every(b=>inRange(b.level,1,100)&&statKeys.every(k=>inRange(b.ivs[k],0,31)&&inRange(b.evs[k],0,252))&&
    statKeys.reduce((n,k)=>n+b.evs[k],0)<=510)) throw new Error('Confira nível, IVs e EVs. O total de EVs por Pokémon deve ser até 510.');
  const move=effectiveMove(original,c.weather);
  if(!['PHYSICAL','SPECIAL'].includes(move.category)) throw new Error('O golpe escolhido não calcula dano direto.');
  const notes:string[]=[];
  const defHp=finalStat(defender,d,'hp');
  const hp=c.currentHp??defHp;
  if(!inRange(hp,1,defHp)) throw new Error(`HP atual deve estar entre 1 e ${defHp}.`);
  const maxAttackerHp=finalStat(attacker,a,'hp');
  const attackerHp=c.attackerHp??maxAttackerHp;
  if(!inRange(attackerHp,1,maxAttackerHp)) throw new Error(`HP atual do atacante deve estar entre 1 e ${maxAttackerHp}.`);
  const fixed:Record<string,number>={'Seismic Toss':a.level,'Night Shade':a.level,'Dragon Rage':40,'Sonic Boom':20,'SonicBoom':20,'Super Fang':Math.max(1,Math.floor(hp/2))};
  const powers:Record<string,number>={
    'Weather Ball':move.power,
    'Acrobatics':a.item ? move.power : move.power*2,
    'Brine':hp<=defHp/2 ? move.power*2 : move.power,
    'Facade':a.burned ? move.power*2 : move.power,
    'Eruption':Math.max(1,Math.floor(150*attackerHp/maxAttackerHp)),
    'Water Spout':Math.max(1,Math.floor(150*attackerHp/maxAttackerHp)),
  };
  if(move.name==='Hidden Power'&&move.type!=='NORMAL')powers[move.name]=move.power;
  const power=powers[move.name]??move.power;
  const {chartValue:type,abilityModifier,multiplier}=matchup(move.type,defender.types,d.ability,a.ability);
  const defenderItem=itemName(d.item);
  const berryMatches=resistanceBerries[defenderItem]===move.type &&
    (type>1||move.type==='NORMAL'&&type>0) && !move.fixed && !(move.name in fixed) && move.name!=='Struggle';
  const berryBlockedBy=a.ability==='Unnerve'?'Unnerve':d.ability==='Klutz'?'Klutz':undefined;
  const berryActivates=berryMatches&&!berryBlockedBy;
  if(type&&((!power||variable.test(move.name)&&!(move.name in powers))&&!(move.name in fixed)))
    throw new Error('O dano variável deste golpe ainda não é calculado.');
  const phy=move.category==='PHYSICAL';
  const ak=phy?'attack':'sp_attack';
  const dk=phy?'defense':'sp_defense';
  const ability=abilityBypass.includes(a.ability)?'':d.ability;
  const crit=c.critical&&!['Battle Armor','Shell Armor'].includes(ability);
  let attack=finalStat(attacker,a,ak)*stage(crit?Math.max(0,a.stage):a.stage);
  let defense=finalStat(defender,d,dk)*stage(crit?Math.min(0,d.stage):d.stage);
  if((phy&&a.item==='Choice Band')||(!phy&&a.item==='Choice Specs')) attack*=1.5;
  if(a.item==='Light Ball'&&attacker.name==='Pikachu') attack*=2;
  if(phy&&['Huge Power','Pure Power'].includes(a.ability)) attack*=2;
  if(phy&&a.burned&&a.ability==='Guts') attack*=1.5;
  if(d.item==='Eviolite'&&defender.evolves.length) defense*=1.5;
  if(!phy&&itemName(d.item)==='Assault Gear') defense*=1.5;
  if(!phy&&c.weather==='sand'&&defender.types.includes('ROCK')) defense*=1.5;
  if(!phy&&move.name==='Psyshock'){
    defense=finalStat(defender,d,'defense')*stage(crit?Math.min(0,d.stage):d.stage);
    if(d.item==='Eviolite'&&defender.evolves.length) defense*=1.5;
  }
  const movePower=power*(a.ability==='Technician'&&power<=60?1.5:1);
  let raw=Math.floor(Math.floor((Math.floor(2*a.level/5)+2)*Math.floor(movePower)*Math.floor(attack)/
    Math.max(1,Math.floor(defense)))/50)+2;
  if(c.spread) raw=Math.floor(raw*0.75);
  if(c.weather==='rain'&&move.type==='WATER'||c.weather==='sun'&&move.type==='FIRE') raw=Math.floor(raw*1.5);
  if(c.weather==='rain'&&move.type==='FIRE'||c.weather==='sun'&&move.type==='WATER') raw=Math.floor(raw*0.5);
  if(crit) raw=Math.floor(raw*1.5);
  const stab=attacker.types.includes(move.type)?(a.ability==='Adaptability'?2:1.5):1;
  let modifier=abilityModifier;
  if(phy&&a.burned&&a.ability!=='Guts'&&move.name!=='Facade') modifier*=0.5;
  if(c.screen&&!crit) modifier*=c.spread?2/3:0.5;
  if(a.item==='Life Orb') modifier*=1.3;
  if(a.item==='Expert Belt'&&type>1) modifier*=1.2;
  if(type&&move.fixed&&!(move.name in fixed)) throw new Error('Este efeito de dano fixo ainda não tem fórmula na calculadora.');
  const protectedAtFull=hp===defHp&&(ability==='Sturdy'||d.item==='Focus Sash');
  const rolls=Array.from({length:16},(_,i)=>{
    if(!type) return 0;
    return fixed[move.name]??Math.max(1,Math.floor(Math.floor(Math.floor(raw*(85+i)/100)*stab)*type*modifier));
  });
  const first=rolls.map(n=>{
    const hit=berryActivates?Math.max(1,Math.floor(n/2)):n;
    return protectedAtFull?Math.min(hp-1,hit):hit;
  });
  const min=first[0], max=first[15];
  const heal=d.item==='Leftovers'?Math.floor(defHp/16):0;
  const twoOutcome=first.flatMap(f=>rolls.map(s=>f>=hp||f+s>=hp+Math.min(heal,f)));
  if(multi.test(move.name)) notes.push('Faixa por acerto. O número de acertos não está incluído.');
  if(berryMatches&&berryBlockedBy) notes.push(`${berryBlockedBy} impede o consumo de ${defenderItem}.`);
  if(move.name==='Super Fang') notes.push('A estimativa de segundo golpe usa o mesmo HP inicial. O dano real do segundo golpe muda com o HP restante.');
  for(const b of [a,d]) {
    const berryBlockWasModeled=berryMatches && (b===a&&a.ability==='Unnerve'||b===d&&d.ability==='Klutz');
    if(b.ability&&!berryBlockWasModeled&&(!modeled.includes(b.ability)||ignored.includes(b.ability))) notes.push(`Efeito de ${b.ability} não modelado.`);
    const held=itemName(b.item);
    if(held&&!resistanceBerries[held]&&!items.includes(held)) notes.push(`Efeito de ${b.item} não modelado.`);
  }
  if(crit!==c.critical) notes.push('A habilidade do defensor impede crítico.');
  const activatedBerry=berryActivates?{name:defenderItem,nextMin:rolls[0],nextMax:rolls[15]}:undefined;
  return {defHp,hp,min,max,type:multiplier,activatedBerry,ohko:100*first.filter(n=>n>=hp).length/16,
    two:100*twoOutcome.filter(Boolean).length/twoOutcome.length,notes:[...new Set(notes)]};
}
