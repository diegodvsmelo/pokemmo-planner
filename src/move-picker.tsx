import {Fragment,useMemo} from 'react';
import {typeLabels} from './damage';
import {CategoryIcon,TypeIcon} from './battle-icons';
import {PickerDialog,searchText} from './picker-dialog';
import type {Learn,Move} from './types';
import {byLevel,learnByMove,learnLabel,matchesSource} from './learning';

const categories=[
  {value:'PHYSICAL',label:'Físico'},
  {value:'SPECIAL',label:'Especial'},
  {value:'STATUS',label:'Status'},
];
const orders=[{value:'name',label:'Nome (A–Z)'},{value:'type',label:'Tipo do golpe'},{value:'power',label:'Maior potência'}];
const byName=(a:string,b:string)=>a.localeCompare(b,'pt-BR');

export function groupCounts(moves:Pick<Move,'type'>[]){
  const counts=new Map<string,number>();
  for(const m of moves)counts.set(m.type,(counts.get(m.type)??0)+1);
  return counts;
}

export function compareTypes(a:string,b:string,counts:Map<string,number>){
  return (counts.get(b)??0)-(counts.get(a)??0)||byName(typeLabels[a]??a,typeLabels[b]??b);
}

export function MoveFacts({move}:{move:Move}){
  const power=move.category==='STATUS'?'—':move.power>1?String(move.power):move.fixed?'Fixo':'Variável';
  const accuracy=move.accuracy>0&&move.accuracy<=100?`${move.accuracy}%`:'--';
  return <span className="move-facts">
    <span>Potência <strong>{power}</strong></span><span>Precisão <strong>{accuracy}</strong></span>
    {move.priority!==0&&<span>Prioridade <strong>{move.priority>0?`+${move.priority}`:move.priority}</strong></span>}
  </span>;
}

export function MovePicker({label,placeholder='Selecionar golpe',moves,learn,cap,value,change}:{label:string;placeholder?:string;moves:Move[];learn:Learn[];cap?:number|null;value:number;change:(value:number)=>void}){
  const methods=useMemo(()=>learnByMove(learn),[learn]);
  const current=moves.find(m=>m.id===value);
  return <PickerDialog learning cap={cap} label={label} selected={current?.name} searchLabel="Buscar golpe" placeholder="Nome, tipo ou efeito" categories={categories} orders={orders}
    trigger={<><span className="move-name">{current?.name??placeholder}</span>{current&&<span className="move-icons"><TypeIcon type={current.type}/><CategoryIcon category={current.category}/></span>}</>}>
    {({query,category,order,method,limit,close})=>{
      const term=searchText(query);
      const grouped=order==='type';
      const results=moves.flatMap(m=>{
        if(category&&m.category!==category)return [];
        if(!searchText(`${m.name} ${typeLabels[m.type]??m.type} ${m.description??''}`).includes(term))return [];
        const sources=(methods.get(m.id)??[]).filter(e=>matchesSource(e,method,limit));
        return method&&!sources.length?[]:[{...m,sources}];
      });
      const counts=grouped?groupCounts(results):new Map<string,number>();
      results.sort((a,b)=>{
        if(grouped&&a.type!==b.type)return compareTypes(a.type,b.type,counts);
        if(order==='level'||grouped&&method==='level')return byLevel(a.sources[0],b.sources[0]);
        return (order==='power'?b.power-a.power:0)||byName(a.name,b.name);
      });
      return <>
        <div className="picker-info"><small role="status">{results.length} {results.length===1?'golpe':'golpes'}</small>
        {value!==0&&<button type="button" className="secondary compact" onClick={()=>{change(0);close();}}>Limpar golpe</button>}</div>
        {results.map((m,i)=><Fragment key={m.id}>
          {grouped&&results[i-1]?.type!==m.type&&<h3 className="move-type-group">{typeLabels[m.type]??m.type} · {counts.get(m.type)}</h3>}
          <button type="button" className="move-option" aria-pressed={m.id===value} onClick={()=>{change(m.id);close();}}>
          <span className="move-icons"><TypeIcon type={m.type}/><CategoryIcon category={m.category}/></span>
          <strong className="move-option-name">{m.name}</strong><MoveFacts move={m}/>
          <span className="learn-badges">{m.sources.length?m.sources.map(e=><small key={e.type+'-'+e.level}>{learnLabel(e,cap)}</small>):<small>Fora do aprendizado registrado</small>}</span>
          {m.description&&<span className="picker-description">{m.description}</span>}
          </button>
        </Fragment>)}
        {!results.length&&<p className="empty">Nenhum golpe encontrado.</p>}
      </>;
    }}
  </PickerDialog>;
}
