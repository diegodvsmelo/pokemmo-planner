import {useId,useLayoutEffect,useRef,useState,type ReactNode} from 'react';

type PickerProps={
  label:string; selected?:string; trigger:ReactNode; searchLabel:string; placeholder:string;
  categories?:{value:string;label:string}[];
  orders?:{value:string;label:string}[];
  children:(search:{query:string;category:string;order:string;close:()=>void})=>ReactNode;
};

export const searchText=(value:string)=>value.trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'');

export function PickerDialog({label,selected,trigger,searchLabel,placeholder,categories,orders,children}:PickerProps){
  const dialog=useRef<HTMLDialogElement>(null);
  const button=useRef<HTMLButtonElement>(null);
  const search=useRef<HTMLInputElement>(null);
  const [open,setOpen]=useState(false);
  const [query,setQuery]=useState('');
  const [category,setCategory]=useState('');
  const [order,setOrder]=useState(orders?.[0]?.value??'');
  const title=useId();
  useLayoutEffect(()=>{
    if(open){dialog.current?.showModal();search.current?.focus();}
  },[open]);
  const close=()=>dialog.current?.close();
  return <>
    <button className="secondary move-choice" type="button" ref={button} aria-label={selected?`${label}: ${selected}`:label} aria-haspopup="dialog" onClick={()=>{
      setQuery('');setCategory('');setOpen(true);
    }}>
      <span className="move-choice-content">{trigger}</span><span aria-hidden="true">⌄</span>
    </button>
    <dialog className="move-dialog" ref={dialog} aria-labelledby={title} onClose={()=>{setOpen(false);button.current?.focus();}} onClick={e=>{
      if(e.target!==e.currentTarget)return;
      const {left,right,top,bottom}=e.currentTarget.getBoundingClientRect();
      if(e.clientX<left||e.clientX>=right||e.clientY<top||e.clientY>=bottom)e.currentTarget.close();
    }}>
      {open&&<>
        <div className="dialog-head"><h2 id={title}>{label}</h2><button type="button" className="move-dialog-close" onClick={close}><span aria-hidden="true">×</span> Fechar</button></div>
        <div className={`moves-grid${orders?' picker-controls-with-order':''}`}>
          <label className="field"><span>{searchLabel}</span><input ref={search} value={query} onChange={e=>setQuery(e.target.value)} placeholder={placeholder}/></label>
          {categories&&<label className="field"><span>Categoria</span><select value={category} onChange={e=>setCategory(e.target.value)}><option value="">Todas</option>{categories.map(c=><option key={c.value} value={c.value}>{c.label}</option>)}</select></label>}
          {orders&&<label className="field"><span>Ordenar por</span><select value={order} onChange={e=>setOrder(e.target.value)}>{orders.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select></label>}
        </div>
        <div className="move-options">{children({query,category,order,close})}</div>
      </>}
    </dialog>
  </>;
}
