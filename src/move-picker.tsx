import {useId,useRef,useState} from 'react';
import {typeLabels} from './damage';
import type {Move} from './types';

const typePath:Record<string,string>={
  NORMAL:'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z',
  FIRE:'M13 3c1 5-4 6-3 10 2-1 3-3 3-3 5 2 6 10-1 11-8 1-10-7-4-12 0 2 1 2 1 2 0-3 3-4 4-8Z',
  WATER:'M12 3c-3 5-7 9-7 13a7 7 0 0 0 14 0c0-4-4-8-7-13Z',
  ELECTRIC:'m14 3-9 11h6l-1 7 9-11h-6l1-7Z',
  GRASS:'M5 17C3 9 9 6 20 4c-1 10-6 15-13 13l-3 3m3-3 8-7',
  ICE:'M12 3v18M4 7l16 10M4 17 20 7M9 5l3 3 3-3M9 19l3-3 3 3',
  FIGHTING:'M6 13V8a2 2 0 0 1 4 0V5a2 2 0 0 1 4 0v2a2 2 0 0 1 4 0v6l-3 6H9l-5-5a2 2 0 0 1 2-3l3 2',
  POISON:'M6 15c-3-1-3-5 0-6 0-4 5-5 7-2 4-1 7 1 6 4 3 2 1 5-2 5H7Zm3-3h.1m6 0h.1M9 19h6',
  GROUND:'M3 18 9 7l4 7 3-4 5 8H3Z',
  FLYING:'M3 19C8 9 13 4 21 5c-1 7-6 12-15 12m1-1 8-6m-4 3 5 1',
  PSYCHIC:'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Zm13 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
  BUG:'m9 6-2-3m8 3 2-3M6 11H3m18 0h-3m3 5h-3M6 16H3m15-3c0 4-2 7-6 7s-6-3-6-7 2-7 6-7 6 3 6 7Zm-6-7v14',
  ROCK:'m3 15 5-8 8-2 5 8-4 6H7Z',
  GHOST:'M4 20V11a8 8 0 1 1 16 0v9l-4-3-4 3-4-3-4 3Zm5-9h.1m6 0h.1',
  DRAGON:'m4 19 5-6-3-2 3-2 2-5 2 4 6 1 2 5-5 2-3-2-4 5Zm11-8h.1',
  DARK:'M17 4a9 9 0 1 0 3 12A8 8 0 0 1 17 4Z',
  STEEL:'m12 3 8 4v10l-8 4-8-4V7l8-4Zm3 9a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
};
export function TypeIcon({type}:{type:string}){
  const label=typeLabels[type]??type;
  return <span className="type-icon" data-type={type} title={label}><svg viewBox="0 0 24 24" width="15" height="15" role="img" aria-label={label}>
    <path d={typePath[type]??typePath.NORMAL} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg></span>;
}

function CategoryIcon({category}:{category:string}){
  const label=category==='PHYSICAL'?'Físico':category==='SPECIAL'?'Especial':'Status';
  return <svg className="category-icon" data-category={category} viewBox="0 0 20 20" width="20" height="20" role="img" aria-label={label}>
    <title>{label}</title>
    {category==='PHYSICAL'?<path d="m10 2 2 4 4-2-1 5 3 1-3 2 1 4-4-2-2 4-2-4-4 2 1-4-3-2 3-1-1-5 4 2z" fill="currentColor"/>:category==='SPECIAL'?<>
      <circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" strokeWidth="1.6"/><circle cx="10" cy="10" r="3.5" fill="none" stroke="currentColor" strokeWidth="1.6"/>
    </>:<path d="M10 3 17 10 10 17 3 10Z" fill="none" stroke="currentColor" strokeWidth="2"/>}
  </svg>;
}

export function MovePicker({label,moves,value,change}:{label:string;moves:Move[];value:number;change:(value:number)=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const search=useRef<HTMLInputElement>(null);
  const [query,setQuery]=useState('');
  const [filter,setFilter]=useState('');
  const title=useId();
  const current=moves.find(m=>m.id===value);
  function choose(id:number){
    change(id);
    dialog.current?.close();
    trigger.current?.focus();
  }
  const results=moves.filter(m=>(!filter||m.category===filter)&&
    `${m.name} ${typeLabels[m.type]??m.type}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <button className="secondary move-choice" type="button" ref={trigger} aria-label={current?`${label}: ${current.name}`:label} aria-haspopup="dialog" onClick={()=>{
      setQuery('');setFilter('');dialog.current?.showModal();search.current?.focus();
    }}>
      {current&&<><TypeIcon type={current.type}/><CategoryIcon category={current.category}/></>}
      <span className="move-name">{current?.name??'Selecionar golpe'}</span><span aria-hidden="true">⌄</span>
    </button>
    <dialog className="move-dialog" ref={dialog} aria-labelledby={title} onClose={()=>trigger.current?.focus()}>
      <div className="dialog-head"><h2 id={title}>{label}</h2><button className="secondary compact" onClick={()=>dialog.current?.close()}>Fechar</button></div>
      <div className="moves-grid">
        <label className="field"><span>Buscar golpe</span><input ref={search} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nome ou tipo"/></label>
        <label className="field"><span>Categoria</span><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Todas</option><option value="PHYSICAL">Físico</option><option value="SPECIAL">Especial</option><option value="STATUS">Status</option></select></label>
      </div>
      <div className="move-options">
        {value!==0&&<button className="move-option" onClick={()=>choose(0)}>Limpar golpe</button>}
        {results.map(m=><button type="button" key={m.id} className="move-option" aria-pressed={m.id===value} onClick={()=>choose(m.id)}><TypeIcon type={m.type}/><CategoryIcon category={m.category}/><span>{m.name}</span></button>)}
        {!results.length&&<p className="empty">Nenhum golpe encontrado.</p>}
      </div>
    </dialog>
  </>;
}
