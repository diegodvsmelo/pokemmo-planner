import {useId,useRef,useState} from 'react';
import {typeLabels} from './damage';
import {CategoryIcon,TypeIcon} from './battle-icons';
import type {Move} from './types';

function moveValues(move:Move){
  const power=move.category==='STATUS'?'—':move.power>1?String(move.power):move.fixed?'Fixo':'Variável';
  const accuracy=move.accuracy>0&&move.accuracy<=100?`${move.accuracy}%`:move.accuracy===101?'Sem teste':'—';
  return {power,accuracy};
}

export function MoveFacts({move}:{move:Move}){
  const {power,accuracy}=moveValues(move);
  return <span className="move-facts"><span>Potência <strong>{power}</strong></span><span>Precisão <strong>{accuracy}</strong></span></span>;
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
      <span className="move-choice-content">
        <span className="move-name">{current?.name??'Selecionar golpe'}</span>
        {current&&<span className="move-icons"><TypeIcon type={current.type}/><CategoryIcon category={current.category}/></span>}
      </span><span aria-hidden="true">⌄</span>
    </button>
    <dialog className="move-dialog" ref={dialog} aria-labelledby={title} onClose={()=>trigger.current?.focus()}>
      <div className="dialog-head"><h2 id={title}>{label}</h2><button className="secondary compact" onClick={()=>dialog.current?.close()}>Fechar</button></div>
      <div className="moves-grid">
        <label className="field"><span>Buscar golpe</span><input ref={search} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nome ou tipo"/></label>
        <label className="field"><span>Categoria</span><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Todas</option><option value="PHYSICAL">Físico</option><option value="SPECIAL">Especial</option><option value="STATUS">Status</option></select></label>
      </div>
      <div className="move-options">
        {value!==0&&<button className="move-option" onClick={()=>choose(0)}>Limpar golpe</button>}
        {results.map(m=><button type="button" key={m.id} className="move-option" aria-pressed={m.id===value} onClick={()=>choose(m.id)}>
          <span className="move-icons"><TypeIcon type={m.type}/><CategoryIcon category={m.category}/></span><span className="move-option-name">{m.name}</span><MoveFacts move={m}/>
        </button>)}
        {!results.length&&<p className="empty">Nenhum golpe encontrado.</p>}
      </div>
    </dialog>
  </>;
}
