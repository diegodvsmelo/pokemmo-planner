import {useId,useRef,useState,type Dispatch,type ReactNode,type SetStateAction} from 'react';
import {itemName,items,matchup,types} from './damage';
import {CategoryIcon,TypeIcon} from './battle-icons';
import {MovePicker} from './move-picker';
import {eligibility,redIssues,redTeam,teamAbility,teamSlots,total,type Index} from './planner';
import {Sprite} from './sprite';
import type {Entry,Pokemon,Region,Run,SaveBook,SaveSlot} from './types';

type BuilderProps={
  activeSlot:SaveSlot;run:Run;setRun:Dispatch<SetStateAction<Run>>;index:Index;book:SaveBook;
  onSlot:(slot:SaveSlot,id?:string)=>void;onCreate:(name:string)=>void;
  onRules:()=>void;onCalc:(e:Entry)=>void;milestone?:ReactNode;pool:(position:number|undefined)=>ReactNode;
};
const ratio=(value:number)=>value===0?'immune':value<1?'resist':value>1?'weak':'neutral';
const label=(slot:SaveSlot)=>slot==='Red'?'Time do Red':`Time de ${slot}`;
const itemSuggestions=[...items,'Black Sludge','Charcoal','Choice Scarf','Flame Orb','Focus Band','Hard Stone','Lum Berry','Miracle Seed','Mystic Water','Oran Berry','Quick Claw','Rocky Helmet','Sitrus Berry','Toxic Orb'].sort();

export function coverage(type:string,team:(Pokemon|undefined)[],abilities:(string|undefined)[]=[]){
  const factors=team.map((p,i)=>p?matchup(type,p.types,abilities[i]).multiplier:undefined);
  const immune=factors.filter(v=>v===0).length;
  const resist=factors.filter(v=>v!==undefined&&v>0&&v<1).length;
  const weak=factors.filter(v=>v!==undefined&&v>1).length;
  return {factors,immune,resist,weak,balance:immune+resist-weak};
}

function Coverage({entries,index}:{entries:(Entry|undefined)[];index:Index}){
  const team=entries.map(e=>e&&index.pokemon.get(e.id));
  const abilities=entries.map((e,i)=>teamAbility(team[i],e?.ability));
  const active=team.some(Boolean);
  return <aside className="team-coverage panel">
    <h3>Cobertura defensiva</h3>
    <p className="subtext">Dano recebido por tipo. Inclui as habilidades selecionadas que afetam a efetividade.</p>
    <div className="table-wrap"><table aria-label="Efetividade defensiva do time">
      <thead><tr><th scope="col">Tipo</th>
        {team.map((p,i)=><th scope="col" key={i} title={p?.name??`Vaga ${i+1}`} aria-label={p?.name??`Vaga ${i+1}`}>{p?<Sprite pokemon={p}/>:i+1}</th>)}
        <th scope="col" title="Imunidades" aria-label="Imunidades">I</th><th scope="col" title="Resistências" aria-label="Resistências">R</th><th scope="col" title="Fraquezas" aria-label="Fraquezas">F</th><th className="coverage-balance" scope="col" title="Imunidades + resistências − fraquezas">Saldo</th>
      </tr></thead>
      <tbody>{types.map(type=>{
        const {factors,immune,resist,weak,balance}=coverage(type,team,abilities);
        return <tr key={type}><th scope="row"><TypeIcon type={type}/></th>{factors.map((value,i)=><td key={i} data-match={value===undefined?undefined:ratio(value)}>{value===undefined?'—':`${value}x`}</td>)}
          <td data-match={active&&immune?'immune':undefined}>{immune}</td><td data-match={active&&resist?'resist':undefined}>{resist}</td><td data-match={active&&weak?'weak':undefined}>{weak}</td>
          <td className="coverage-balance" data-match={balance>0?'resist':balance<0?'weak':undefined}>{balance>0?`+${balance}`:balance}</td></tr>;
      })}</tbody>
    </table></div>
    <small className="coverage-key"><span data-match="immune">I Imunidades</span><span data-match="resist">R Resistências</span><span data-match="weak">F Fraquezas</span></small>
  </aside>;
}

function RemoveMember({name,onClick}:{name:string;onClick:()=>void}){
  return <button type="button" className="quiet remove-member" aria-label={`Remover ${name}`} onClick={onClick}>
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8"/></svg>
    Remover
  </button>;
}

function TeamMember({entry,pokemon,index,position,issues,source,itemList,change,remove,onCalc}:{entry:Entry;pokemon:Pokemon;index:Index;position:number;issues:string[];source?:Region;itemList:string;change?:(patch:Partial<Entry>)=>void;remove:()=>void;onCalc:()=>void}){
  const moves=change?[...new Set([...pokemon.learn.map(m=>m.id),...entry.moves])].flatMap(id=>{
    const move=index.moves.get(id);
    return move?[move]:[];
  }).sort((a,b)=>a.name.localeCompare(b.name)):[];
  const ability=teamAbility(pokemon,entry.ability);
  return <article className="team-member">
    <div className="team-member-top">
      <span className="team-position">{position+1}</span><Sprite pokemon={pokemon} large/>
      <div><h3>{pokemon.name}</h3><span className="team-member-facts"><span className="move-icons">{pokemon.types.map(t=><TypeIcon key={t} type={t}/>)}</span><small>{source&&`${source} · `}{pokemon.bst} BST</small></span></div>
      <RemoveMember name={pokemon.name} onClick={remove}/>
    </div>
    {issues.length>0&&<p className="warning">{issues.join(' · ')}</p>}
    {change?<label className="field team-item">
      <span>Item equipado</span><input aria-label={`Item equipado de ${pokemon.name}`} list={itemList} maxLength={80} placeholder="Nenhum" value={entry.item??''}
        onChange={e=>change({item:e.target.value})} onBlur={e=>{const item=itemName(e.target.value);if(item!==e.target.value)change({item});}}/>
    </label>:<p className="team-item-value"><small>Item equipado</small> {entry.item?.trim()||'Nenhum'}</p>}
    <div className="team-moves" aria-label={`Golpes de ${pokemon.name}`}>
      {Array.from({length:4},(_,i)=>{
        const placeholder=`Golpe ${i+1}`;
        const id=entry.moves[i]??0;
        const move=index.moves.get(id);
        if(!change)return <div className="team-move-summary" key={i}>
          <span>{move?.name??placeholder}</span>{move&&<span className="move-icons"><TypeIcon type={move.type}/><CategoryIcon category={move.category}/></span>}
        </div>;
        return <MovePicker key={i} label={`${placeholder} de ${pokemon.name}`} placeholder={placeholder} value={id} moves={moves} change={selected=>{
          const next=Array.from({length:4},(_,j)=>entry.moves[j]??0);
          next[i]=selected;
          while(next.length&&!next.at(-1))next.pop();
          change({moves:next});
        }}/>;
      })}
    </div>
    <div className="team-member-actions">
      {change&&<details>
        <summary>Editar Pokémon</summary>
        <div className="moves-grid">
          <label className="field"><span>Forma</span><select value={entry.id} onChange={e=>change({id:+e.target.value,moves:[],ability:undefined})}>{index.families.get(pokemon.family)?.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label className="field"><span>Habilidade</span><select value={ability} onChange={e=>change({ability:e.target.value})}>
            {!ability&&<option value="">A conferir</option>}
            {pokemon.abilities.filter(a=>a!=='--').map(a=><option key={a} value={a}>{a}{a===pokemon.hiddenAbility?' · oculta':a===teamAbility(pokemon)?' · padrão':''}</option>)}
          </select></label>
        </div>
      </details>}
      <button className="secondary compact" onClick={onCalc}>Calcular dano</button>
    </div>
  </article>;
}

export function TeamBuilder({activeSlot,run,setRun,index,book,onSlot,onCreate,onRules,onCalc,milestone,pool}:BuilderProps){
  const [position,setPosition]=useState<number>();
  const [creating,setCreating]=useState(false);
  const [name,setName]=useState('');
  const candidates=useRef<HTMLDivElement>(null);
  const itemList=useId();
  const activeSave=book.extras.find(save=>save.id===book.active);
  const red=activeSlot==='Red';
  const picks=redTeam(run);
  const entries=red?picks.map(x=>x.entry):run.teams[activeSlot];
  const slots=red?Array.from({length:6},(_,i)=>entries[i] as Entry|undefined):teamSlots(entries);
  const bst=total(entries,index);
  const budget=red?run.redBudget:run.rules.total;
  const issues=red?redIssues(run,index):[];
  function remove(uid:string){
    setRun(s=>({...s,red:s.red.filter(id=>id!==uid),teams:red?s.teams:{...s.teams,[activeSlot]:
      teamSlots(s.teams[activeSlot]).flatMap((e,i)=>e&&e.uid!==uid?[{...e,position:i}]:[])}}));
  }
  function canAddRed(r:Region,e:Entry){
    if(run.red.includes(e.uid)||picks.length>=6)return false;
    const same=picks.filter(x=>x.region===r).length;
    if(same>=2||same===1&&run.order.some(other=>other!==r&&picks.filter(x=>x.region===other).length===2))return false;
    const p=index.pokemon.get(e.id);
    return !!p&&eligibility(p,{...run,rules:{...run.rules,budget:false}},r,index,e.uid).length===0&&(!run.rules.budget||bst+p.bst<=budget);
  }
  return <div className="team-workspace">
    <div className="team-layout">
      <aside className="team-saves panel">
        <h3>Times salvos</h3>
        <div className="save-slots">
          {[...run.order,'Red' as const].map(slot=><button type="button" key={slot} className="team-save" aria-pressed={!activeSave&&activeSlot===slot} onClick={()=>{setPosition(undefined);onSlot(slot);}}>
            <strong>{slot}</strong><small>{slot==='Red'?redTeam(book.run).length:book.run.teams[slot].length}/6</small>
          </button>)}
          {book.extras.map(save=><button type="button" key={save.id} className="team-save" aria-pressed={save.id===book.active} onClick={()=>onSlot(save.slot,save.id)}>
            <span><strong>{save.name}</strong><small className="save-region">{save.slot}</small></span><small>{save.slot==='Red'?redTeam({...book.run,red:save.picks}).length:save.entries.length}/6</small>
          </button>)}
        </div>
        {creating?<form className="new-save" onSubmit={e=>{e.preventDefault();if(name.trim()){onCreate(name.trim());setPosition(undefined);setName('');setCreating(false);}}}>
          <small>Novo time de {activeSlot}</small>
          <label className="field"><span>Nome do save</span><input autoFocus required maxLength={40} value={name} onChange={e=>setName(e.target.value)}/></label>
          <div className="actions"><button className="compact" type="submit" disabled={!name.trim()}>Criar</button><button className="quiet compact" type="button" onClick={()=>setCreating(false)}>Cancelar</button></div>
        </form>:<button className="secondary compact" onClick={()=>setCreating(true)}>+ Novo save</button>}
      </aside>
      <section className="section team-center">
        <div className="section-head team-center-head"><div><h2>{activeSave?.name??label(activeSlot)}</h2>{activeSave&&<small>{activeSlot}</small>}<strong className="count">{entries.length}/6 · {bst}{run.rules.budget?` / ${budget}`:''} BST</strong></div>{milestone}</div>
        {red&&run.rules.budget&&<label className="field"><span>Orçamento próprio do Red</span><input type="number" min="1" max="6000" value={run.redBudget} onChange={e=>setRun(s=>({...s,redBudgetCustom:true,redBudget:Math.min(6000,Math.max(1,Math.trunc(+e.target.value)||1))}))}/></label>}
        {red&&issues.length>0&&<p className="warning">{issues.join(' ')}</p>}
        {!red&&<datalist id={itemList}>{itemSuggestions.map(item=><option key={item} value={item}/>)}</datalist>}
        <div className="team-slot-grid" aria-label="Seis vagas do time">{slots.map((entry,i)=>{
          const p=entry&&index.pokemon.get(entry.id);
          if(!entry)return <button type="button" key={i} className="team-empty-slot" aria-label={`Vaga ${i+1} vazia`} aria-pressed={red?undefined:position===i} onClick={()=>{setPosition(red?undefined:i);candidates.current?.scrollIntoView({block:'start'});}}>
            <span className="team-position">{i+1}</span><span className="slot-plus" aria-hidden="true">+</span><span>Vaga vazia</span>
          </button>;
          if(!p)return <div className="team-member" key={entry.uid}><p>Forma {entry.id} indisponível</p><button className="secondary compact" onClick={()=>remove(entry.uid)}>Remover</button></div>;
          return <TeamMember key={entry.uid} entry={entry} pokemon={p} index={index} position={i} itemList={itemList}
            issues={red?[]:eligibility(p,run,activeSlot,index,entry.uid)} source={red?picks[i].region:undefined}
            remove={()=>remove(entry.uid)} onCalc={()=>onCalc(entry)} change={red?undefined:patch=>setRun(s=>({...s,teams:{...s.teams,[activeSlot]:s.teams[activeSlot].map(e=>e.uid===entry.uid?{...e,...patch}:e)}}))}/>;
        })}</div>
      </section>
      <Coverage entries={slots} index={index}/>
    </div>
    <div className="team-pool" ref={candidates}>
      <div className="section-head"><div><h2>{red?'Pokémon elegíveis':'Pokémon para o time'}</h2>{!red&&position!==undefined&&!slots[position]&&<small>Adicionar à vaga {position+1}</small>}</div><button className="secondary" onClick={onRules}>Alterar regras</button></div>
      {red?<div className="section red-candidates">
        {run.order.map(region=><div key={region} className="panel"><h3>{region}</h3>
          {run.teams[region].filter(e=>canAddRed(region,e)).map(entry=>{
            const p=index.pokemon.get(entry.id)!;
            return <div key={entry.uid} className="red-candidate"><Sprite pokemon={p}/><strong>{p.name}</strong>
              <button className="secondary compact" aria-label={`Adicionar ${p.name} ao Red`} onClick={()=>setRun(s=>({...s,red:[...s.red,entry.uid]}))}>Adicionar</button></div>;
          })}
          {!run.teams[region].some(e=>canAddRed(region,e))&&<small>Sem candidatos elegíveis.</small>}
        </div>)}
      </div>:pool(position!==undefined&&!slots[position]?position:undefined)}
    </div>
  </div>;
}
