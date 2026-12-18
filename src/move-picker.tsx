import {typeLabels} from './damage';
import {CategoryIcon,TypeIcon} from './battle-icons';
import {PickerDialog,searchText} from './picker-dialog';
import type {Move} from './types';

const categories=[
  {value:'PHYSICAL',label:'Físico'},
  {value:'SPECIAL',label:'Especial'},
  {value:'STATUS',label:'Status'},
];

export function MoveFacts({move}:{move:Move}){
  const power=move.category==='STATUS'?'—':move.power>1?String(move.power):move.fixed?'Fixo':'Variável';
  const accuracy=move.accuracy>0&&move.accuracy<=100?`${move.accuracy}%`:'--';
  return <span className="move-facts">
    <span>Potência <strong>{power}</strong></span><span>Precisão <strong>{accuracy}</strong></span>
    {move.priority!==0&&<span>Prioridade <strong>{move.priority>0?`+${move.priority}`:move.priority}</strong></span>}
  </span>;
}

export function MovePicker({label,placeholder='Selecionar golpe',moves,value,change}:{label:string;placeholder?:string;moves:Move[];value:number;change:(value:number)=>void}){
  const current=moves.find(m=>m.id===value);
  return <PickerDialog label={label} selected={current?.name} searchLabel="Buscar golpe" placeholder="Nome, tipo ou efeito" categories={categories}
    trigger={<><span className="move-name">{current?.name??placeholder}</span>{current&&<span className="move-icons"><TypeIcon type={current.type}/><CategoryIcon category={current.category}/></span>}</>}>
    {({query,category,close})=>{
      const term=searchText(query);
      const results=moves.filter(m=>(!category||m.category===category)&&searchText(`${m.name} ${typeLabels[m.type]??m.type} ${m.description??''}`).includes(term));
      return <>
        {value!==0&&<button type="button" className="move-option picker-clear" onClick={()=>{change(0);close();}}>Limpar golpe</button>}
        {results.map(m=><button type="button" key={m.id} className="move-option" aria-pressed={m.id===value} onClick={()=>{change(m.id);close();}}>
          <span className="move-icons"><TypeIcon type={m.type}/><CategoryIcon category={m.category}/></span>
          <strong className="move-option-name">{m.name}</strong><MoveFacts move={m}/>
          {m.description&&<span className="picker-description">{m.description}</span>}
        </button>)}
        {!results.length&&<p className="empty">Nenhum golpe encontrado.</p>}
      </>;
    }}
  </PickerDialog>;
}
