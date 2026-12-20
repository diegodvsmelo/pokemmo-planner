import {useId,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {learningMethods} from './learning';

type Choice={value:string;label:string};
type PickerProps={
  label:string; selected?:string; trigger:ReactNode; searchLabel:string; placeholder:string;
  categories?:Choice[];
  orders?:Choice[];
  learning?:boolean; cap?:number|null;
  children:(search:{query:string;category:string;order:string;methods:string[];kinds:string[];limit?:number;close:()=>void})=>ReactNode;
};

function FilterGroup({label,choices,selected,change}:{label:string;choices:Choice[];selected:string[];change:(values:string[])=>void}){
  return <fieldset className="move-filter-group">
    <legend>{label}</legend>
    <div>{choices.map(({value,label})=><label key={value}>
      <input type="checkbox" value={value} checked={selected.includes(value)}
        onChange={e=>change(e.target.checked?[...selected,value]:selected.filter(v=>v!==value))}/>
      {label}
    </label>)}</div>
  </fieldset>;
}

export const searchText=(value:string)=>value.trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'');

export function PickerDialog({label,selected,trigger,searchLabel,placeholder,categories,orders,learning,cap,children}:PickerProps){
  const dialog=useRef<HTMLDialogElement>(null);
  const button=useRef<HTMLButtonElement>(null);
  const search=useRef<HTMLInputElement>(null);
  const [open,setOpen]=useState(false);
  const [query,setQuery]=useState('');
  const [category,setCategory]=useState('');
  const [methods,setMethods]=useState<string[]>([]);
  const [kinds,setKinds]=useState<string[]>([]);
  const [expanded,setExpanded]=useState(true);
  const filterId=useId();
  const [limited,setLimited]=useState(false);
  const filterCount=methods.length+kinds.length+(limited&&cap?1:0);
  const options=useRef<HTMLDivElement>(null);
  const [order,setOrder]=useState(orders?.[0]?.value??'');
  function clearFilters(){
    setMethods([]);
    setKinds([]);
    setLimited(false);
  }
  useLayoutEffect(()=>{options.current?.scrollTo(0,0);},[query,category,order,methods,kinds,limited]);
  const title=useId();
  useLayoutEffect(()=>{
    if(open){dialog.current?.showModal();search.current?.focus();}
  },[open]);
  const close=()=>dialog.current?.close();
  return <>
    <button className="secondary move-choice" type="button" ref={button} aria-label={selected?`${label}: ${selected}`:label} aria-haspopup="dialog" onClick={()=>{
      setQuery('');setCategory('');clearFilters();setOpen(true);
    }}>
      <span className="move-choice-content">{trigger}</span><span aria-hidden="true">⌄</span>
    </button>
    <dialog className={`move-dialog${learning?' attack-dialog':''}`} ref={dialog} aria-labelledby={title} onClose={()=>{setOpen(false);button.current?.focus();}} onClick={e=>{
      if(e.target!==e.currentTarget)return;
      const {left,right,top,bottom}=e.currentTarget.getBoundingClientRect();
      if(e.clientX<left||e.clientX>=right||e.clientY<top||e.clientY>=bottom)e.currentTarget.close();
    }}>
      {open&&<>
        <div className="dialog-head"><h2 id={title}>{label}</h2><button type="button" className="move-dialog-close" onClick={close}><span aria-hidden="true">×</span> Fechar</button></div>
        <div className={`moves-grid${orders?' picker-controls-with-order':''}`}>
          <label className="field"><span>{searchLabel}</span><input type="search" ref={search} value={query} onChange={e=>setQuery(e.target.value)} placeholder={placeholder}/></label>
          {!learning&&categories&&<label className="field"><span>Categoria</span><select value={category} onChange={e=>setCategory(e.target.value)}><option value="">Todas</option>{categories.map(c=><option key={c.value} value={c.value}>{c.label}</option>)}</select></label>}
          {orders&&<label className="field"><span>Ordenar por</span><select value={order} onChange={e=>setOrder(e.target.value)}>{orders.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select></label>}
          {learning&&<button type="button" className="secondary filter-toggle" aria-expanded={expanded} aria-controls={filterId} onClick={()=>setExpanded(v=>!v)}>
            <svg width="17" height="17" viewBox="0 0 20 20" stroke="currentColor" fill="none" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M2 6h4m4 0h8M2 14h9m4 0h3"/><circle cx="8" cy="6" r="2"/><circle cx="13" cy="14" r="2"/></svg>
            Filtros{filterCount>0&&<span>{filterCount}</span>}
          </button>}
        </div>
        {learning&&<div id={filterId} className="move-filters" hidden={!expanded}>
          {categories&&<FilterGroup label="Categoria" choices={categories} selected={kinds} change={setKinds}/>}
          <FilterGroup label="Aprendizado" choices={learningMethods} selected={methods} change={next=>{
            setMethods(next);
            if(!next.includes('level'))setLimited(false);
          }}/>
          {methods.includes('level')&&!!cap&&<label className="check level-limit"><input type="checkbox" checked={limited} onChange={e=>setLimited(e.target.checked)}/>Só até o nível {cap} em Level up</label>}
          {filterCount>0&&<button type="button" className="link reset-moves" onClick={clearFilters}>Limpar filtros</button>}
        </div>}
        <div className="move-options" ref={options}>{children({query,category,order,methods,kinds,limit:limited&&cap?cap:undefined,close})}</div>
      </>}
    </dialog>
  </>;
}
