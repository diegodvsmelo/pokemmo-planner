import type {Learn} from './types';

export const learningMethods=[
  {value:'level',label:'Nível (Level up)'},
  {value:'machine',label:'TM/HM'},
  {value:'breed',label:'Criação (Breed)'},
  {value:'tutor',label:'Tutor'},
  {value:'prevo',label:'Pré-evolução'},
  {value:'evolve',label:'Ao evoluir'},
  {value:'special',label:'Especial'},
];

export function learningMethod(type:string){
  const key=type.trim().toUpperCase();
  if(/^(TM|HM)(\?|\d|\s|\/|$)/.test(key))return 'machine';
  if(key==='EGG'||key==='EGG & ITEM'||key==='BREED')return 'breed';
  return key.toLowerCase();
}

export function learnLabel(entry:Learn,cap?:number|null){
  const key=learningMethod(entry.type);
  if(key==='level'&&entry.level!==undefined){
    return `Nv. ${entry.level}${cap&&entry.level>cap?' · acima do limite':''}`;
  }
  if(key==='breed')return entry.type.toUpperCase().includes('ITEM')?'Criação com item':'Criação';
  return learningMethods.find(option=>option.value===key)?.label??entry.type;
}

// A move may have several sources, including more than one level.
export function learnByMove(learn:Learn[]){
  const byMove=new Map<number,Learn[]>();
  for(const entry of learn){
    const list=byMove.get(entry.id)??[];
    if(!list.some(m=>m.type===entry.type&&m.level===entry.level))list.push(entry);
    byMove.set(entry.id,list);
  }
  return byMove;
}

export function matchesSource(entry:Learn,method:string,limit?:number){
  if(method&&learningMethod(entry.type)!==method)return false;
  return !limit||(learningMethod(entry.type)==='level'&&entry.level!==undefined&&entry.level<=limit);
}
