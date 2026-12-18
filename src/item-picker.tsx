import {useState} from 'react';
import {itemName} from './damage';
import {PickerDialog,searchText} from './picker-dialog';
import type {HeldItem} from './types';
import heldIcons from './assets/held-icons.json';

const categories=['Equipamento','Berry','Gem'].map(value=>({value,label:value}));
const iconBytes:Partial<Record<number,string>>=heldIcons;

export function ItemIcon({item}:{item:HeldItem}){
  const [failed,setFailed]=useState<number>();
  const data=iconBytes[item.id];
  const src=data?`data:image/png;base64,${data}`:`https://pokemmohub.com/item/${item.id}.png`;
  return failed===item.id
    ?<span className="held-icon held-icon-fallback" aria-hidden="true">◇</span>
    :<img className="held-icon" src={src} width="28" height="28" loading="lazy" alt="" onError={()=>setFailed(item.id)}/>;
}

export function ItemPicker({label,items,value,change}:{label:string;items:HeldItem[];value?:string;change:(value:string)=>void}){
  const name=itemName(value);
  const current=items.find(i=>searchText(i.name)===searchText(name));
  return <PickerDialog label={label} selected={current?.name||name||undefined} searchLabel="Buscar item" placeholder="Nome ou efeito" categories={categories}
    trigger={<>{current&&<ItemIcon item={current}/>}<span className="move-name">{current?.name||name||'Nenhum'}</span></>}>
    {({query,category,close})=>{
      const term=searchText(query);
      const results=items.filter(i=>(!category||category===i.category)&&searchText(`${i.name} ${i.description}`).includes(term));
      const custom=query.trim().slice(0,80);
      const choose=(next:string)=>{change(itemName(next));close();};
      const selected=current&&results.includes(current)?current:undefined;
      const selectedCustom=!current&&name&&!category&&searchText(name).includes(term);
      const renderItem=(item:HeldItem)=><button type="button" className="move-option held-option" key={item.id} aria-pressed={current?.id===item.id} onClick={()=>choose(item.name)}>
        <ItemIcon item={item}/><strong className="move-option-name">{item.name}</strong><small className="held-category">{item.category}</small>
        <span className="picker-description">{item.description}</span>
      </button>;
      return <>
        {selected&&renderItem(selected)}
        {selectedCustom&&<button type="button" className="move-option picker-clear" aria-pressed="true" onClick={close}>{name}</button>}
        <button type="button" className="move-option picker-clear" aria-pressed={!name} onClick={()=>choose('')}>Nenhum item</button>
        {results.filter(item=>item!==selected).map(renderItem)}
        {!results.length&&!selectedCustom&&<p className="empty">Nenhum item encontrado no catálogo.</p>}
        {!category&&custom&&!results.length&&!selectedCustom&&<button className="move-option picker-clear" type="button" onClick={()=>choose(custom)}>Registrar “{custom}” como item personalizado</button>}
      </>;
    }}
  </PickerDialog>;
}
