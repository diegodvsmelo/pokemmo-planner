import {useRef,useState,type Ref} from 'react';
import {damage,defaultBuild,effectiveMove,finalStat,itemName,matchup,natures,type Build,type Context} from './damage';
import {CategoryIcon,TypeIcon} from './battle-icons';
import {statKeys,type Battle,type Catalog,type Entry,type Fighter,type Move,type Pokemon,type Run,type SaveSlot,type StatKey} from './types';
import {redTeam,teamAbility,teamSlots,type Index} from './planner';
import {Sprite} from './sprite';
import {MoveFacts,MovePicker} from './move-picker';
import {ItemIcon,ItemPicker} from './item-picker';

export type CalcInput={attacker?:Entry;battle?:Battle;level:number};
type Side='left'|'right';
type Slot={id:number;type?:string};
type Combatant={id:number;build:Build;hp:string;moves:Slot[];screen:boolean};
const statLabel:Record<StatKey,string>={hp:'HP',attack:'Atq',defense:'Def',sp_attack:'Atq E.',sp_defense:'Def E.',speed:'Vel'};
const number=(x:string,low:number,high:number)=>Math.min(high,Math.max(low,Math.trunc(Number(x))||0));
const fold=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[^a-z0-9♀♂]/g,'');
const sides=['left','right'] as const;
const other=(side:Side):Side=>side==='left'?'right':'left';
const slots=(ids:number[]=[])=>Array.from({length:4},(_,i)=>({id:ids[i]??0}));
const combatant=(id:number,level:number,ids?:number[]):Combatant=>({id,build:defaultBuild(level),hp:'',moves:slots(ids),screen:false});
const damaging=(m:Move)=>m.category==='PHYSICAL'||m.category==='SPECIAL';
const pct=(value:number)=>`${value.toFixed(1).replace('.',',')}%`;

function labelFor(side:Side){return side==='left'?'Seu Pokémon':'Adversário';}

function BuildEditor({side,pokemon,value,update,choose,catalog,heading}:{side:Side;pokemon:Pokemon;value:Combatant;update:(v:Combatant)=>void;choose:(n:number)=>void;catalog:Catalog;heading?:Ref<HTMLHeadingElement>}){
  const {build,hp,screen}=value;
  const setBuild=(b:Partial<Build>)=>update({...value,build:{...build,...b}});
  const title=labelFor(side);
  const evTotal=statKeys.reduce((sum,key)=>sum+build.evs[key],0);
  return <article className="panel build calc-build">
    <div className="calc-mon">
      <Sprite pokemon={pokemon} large/>
      <div><p className="eyebrow">{title}</p><h3 ref={heading} tabIndex={heading?-1:undefined}>{pokemon.name}</h3><span className="team-member-facts"><span className="move-icons">{pokemon.types.map(t=><TypeIcon key={t} type={t}/>)}</span><small>{pokemon.bst} BST</small></span></div>
    </div>
    <div className="moves-grid calc-attributes">
      <label className="field calc-species"><span>Pokémon</span><select aria-label={`Espécie — ${title}`} value={pokemon.id} onChange={e=>choose(+e.target.value)}>{catalog.pokemon.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>
      <label className="field"><span>Nível</span><input type="number" min="1" max="100" value={build.level} onChange={e=>setBuild({level:number(e.target.value,1,100)})}/></label>
      <label className="field"><span>Nature</span><select value={build.nature} onChange={e=>setBuild({nature:e.target.value})}>{natures.map(n=><option key={n}>{n}</option>)}</select></label>
      <label className="field"><span>Habilidade</span><select value={build.ability} onChange={e=>setBuild({ability:e.target.value})}><option value="">Sem efeito aplicado</option>{[...new Set([...pokemon.abilities,...(build.ability?[build.ability]:[])])].map(a=><option key={a}>{a}</option>)}</select></label>
      <div className="field"><span>Item</span><ItemPicker label={`Item de ${title}`} items={catalog.heldItems??[]} value={build.item} change={item=>setBuild({item})}/></div>
      <label className="field"><span>HP atual</span><input type="number" min="1" max={finalStat(pokemon,build,'hp')} value={hp} placeholder={String(finalStat(pokemon,build,'hp'))} onChange={e=>update({...value,hp:e.target.value})}/></label>
      <label className="field"><span>Estágio ofensivo/defensivo</span><select value={build.stage} onChange={e=>setBuild({stage:+e.target.value})}>{Array.from({length:13},(_,i)=>i-6).map(n=><option key={n} value={n}>{n>0?`+${n}`:n}</option>)}</select></label>
    </div>
    <table className="stat-table"><thead><tr><th>Stat</th>{statKeys.map(k=><th key={k}>{statLabel[k]}</th>)}</tr></thead>
      <tbody>{(['ivs','evs'] as const).map(key=><tr key={key}><th>{key.toUpperCase()}</th>{statKeys.map(k=><td key={k}><input type="number" aria-label={`${title} ${key.toUpperCase()} ${statLabel[k]}`} min="0" max={key==='ivs'?31:252} value={build[key][k]} onChange={e=>setBuild({[key]:{...build[key],[k]:number(e.target.value,0,key==='ivs'?31:252)}})}/></td>)}</tr>)}
      <tr><th>Final</th>{statKeys.map(k=><td key={k}>{finalStat(pokemon,build,k)}</td>)}</tr>
      </tbody></table>
    <div className="ev-total"><span className={evTotal>510?'warning':''} aria-live="polite">{evTotal} / 510 EVs · {evTotal>510?`excesso de ${evTotal-510}`:`${510-evTotal} disponíveis`}</span>
      <button type="button" className="secondary compact" disabled={!evTotal} onClick={()=>setBuild({evs:defaultBuild().evs})}>Zerar EVs</button>
    </div>
    <div className="switches calc-side-effects">
      <label className="check"><input type="checkbox" checked={build.burned} onChange={e=>setBuild({burned:e.target.checked})}/>Queimado</label>
      <label className="check"><input type="checkbox" checked={screen} onChange={e=>update({...value,screen:e.target.checked})}/>Tela defensiva</label>
    </div>
  </article>;
}

export function Calculator({data,index,run,team,initial}:{data:Catalog;index:Index;run:Run;team:SaveSlot;initial?:CalcInput}){
  function fighterValue(f:Fighter):Combatant|undefined {
    const p=data.pokemon.find(p=>fold(p.name)===fold(f.name));
    if(!p) return;
    const value=combatant(p.id,f.level);
    f.moves.slice(0,4).forEach((name,i)=>{
      const typed=name.match(/^Hidden Power \(([A-Za-z]+)\)$/i);
      const move=data.moves.find(m=>fold(m.name)===fold(typed?'Hidden Power':name));
      if(move)value.moves[i]={id:move.id,type:typed?.[1].toUpperCase()};
    });
    value.build={...value.build,ability:f.ability??'',item:itemName(f.item??'')};
    return value;
  }
  const initialFighter=initial?.battle?.party[0];
  const detailsHeading=useRef<HTMLHeadingElement>(null);
  const [combatants,setCombatants]=useState<Record<Side,Combatant>>(()=>({
    left:entryValue(initial?.attacker,initial?.battle),
    right:(initialFighter&&fighterValue(initialFighter))??combatant(74,50),
  }));
  const [pick,setPick]=useState<{side:Side;i:number}>({side:'left',i:0});
  const [allMoves,setAllMoves]=useState(false);
  const [conditions,setConditions]=useState<Context>({weather:'none',critical:false,screen:false,spread:false});
  const [enemy,setEnemy]=useState(initial?.battle?.id??'');
  const [enemyIndex,setEnemyIndex]=useState(initialFighter?'0':'');
  const [selectedTeam,setSelectedTeam]=useState(initial?.attacker?.uid??'');
  const species=(side:Side)=>index.pokemon.get(combatants[side].id)??data.pokemon[0];
  const encounter=data.battles.find(b=>b.id===enemy);
  const ace=encounter?.party.length?Math.max(...encounter.party.map(f=>f.level)):undefined;
  const activeTeam=slotFor(encounter);
  const members=membersFor(activeTeam);
  const teamLabel=activeTeam==='Red'?'Pokémon do time contra o Red':`Pokémon do time de ${activeTeam}`;
  const setSide=(side:Side,value:Combatant)=>setCombatants(prev=>({...prev,[side]:value}));
  function slotFor(battle?:Battle):SaveSlot{
    return battle?.id==='red-0'?'Red':battle?.region??team;
  }
  function membersFor(slot:SaveSlot){
    const entries=slot==='Red'?redTeam(run).map(p=>p.entry):teamSlots(run.teams[slot]);
    return entries.filter((e):e is Entry=>e!==undefined&&index.pokemon.has(e.id));
  }
  function entryValue(entry:Entry|undefined,battle?:Battle){
    const level=battle?.party.length?Math.max(...battle.party.map(p=>p.level)):initial?.level??50;
    const value=combatant(entry?.id??25,entry?.level??level,entry?.moves);
    if(entry){
      value.build.ability=teamAbility(index.pokemon.get(entry.id),entry.ability);
      value.build.item=itemName(entry.item);
    }
    return value;
  }
  function chooseMember(id:string){
    const entry=members.find(e=>e.uid===id);
    setSelectedTeam(entry?.uid??'');
    setSide('left',entryValue(entry,encounter));
    setPick({side:'left',i:0});
    if(entry)window.requestAnimationFrame(()=>{
      const heading=detailsHeading.current;
      heading?.focus({preventScroll:true});
      heading?.scrollIntoView({block:'start'});
    });
  }
  function chooseBattle(id:string){
    const battle=data.battles.find(b=>b.id===id);
    setEnemy(id);
    const first=battle?.party[0];
    chooseFighter(first,first?'0':'');
    if(selectedTeam&&!membersFor(slotFor(battle)).some(e=>e.uid===selectedTeam)){
      setSelectedTeam('');
      setSide('left',entryValue(undefined,battle));
      setPick({side:'left',i:0});
    }
  }
  function chooseFighter(f:Fighter|undefined,i:string){
    setEnemyIndex(i);
    const value=f&&fighterValue(f);
    if(value)setSide('right',value);
  }
  function changeSlot(side:Side,i:number,next:Slot){
    const value=combatants[side];
    setSide(side,{...value,moves:value.moves.map((slot,j)=>j===i?next:slot)});
    setPick({side,i});
  }
  function slotMove(slot:Slot){
    const base=index.moves.get(slot.id);
    return base&&slot.type?{...base,type:slot.type}:base;
  }
  function outcomeFor(side:Side,slot:Slot){
    const move=slotMove(slot);
    if(!move) return {message:'Escolha um golpe para calcular o dano.'};
    const target=combatants[other(side)];
    const attacker=combatants[side];
    const relevant=effectiveMove(move,conditions.weather);
    const factor=damaging(move)&&move.name!=='Nature Power'&&(move.name!=='Hidden Power'||slot.type)
      ?matchup(relevant.type,species(other(side)).types,target.build.ability,attacker.build.ability).multiplier
      :undefined;
    try{
      return {factor,result:damage(species(side),attacker.build,species(other(side)),target.build,move,{
        ...conditions,screen:target.screen,currentHp:target.hp?+target.hp:undefined,attackerHp:attacker.hp?+attacker.hp:undefined,
      })};
    }catch(error){return {factor,message:error instanceof Error?error.message:'Não foi possível calcular.'};}
  }
  const selectedSlot=combatants[pick.side].moves[pick.i];
  const selectedMove=slotMove(selectedSlot);
  const outcome=outcomeFor(pick.side,selectedSlot);
  const berry=outcome.result?.activatedBerry;
  const berryItem=berry&&data.heldItems?.find(item=>item.name===berry.name);
  return <section className="section calc-section">
    <div className="section-head"><div><p className="eyebrow">Confrontos</p><h1>Calculadora de dano</h1></div></div>
    <div className="filters calc-load">
      <label className="field"><span>{teamLabel}</span><select aria-label={teamLabel} value={selectedTeam} onChange={e=>chooseMember(e.target.value)}>
        <option value="">Atacante manual</option>{members.map(e=><option key={e.uid} value={e.uid}>{index.pokemon.get(e.id)?.name}</option>)}
      </select>{members.length===0&&<small>Time sem Pokémon salvos.</small>}</label>
      <label className="field"><span>Luta predefinida</span><select value={enemy} onChange={e=>chooseBattle(e.target.value)}><option value="">Defensor manual</option>{data.battles.filter(b=>b.party.length>0).map(b=><option key={b.id} value={b.id}>{b.region} · {b.name}{b.gym?'':` · ${b.detail}`}{b.variant?` · ${b.variant}`:''}</option>)}</select></label>
      {!!encounter?.party.length&&<label className="field"><span>Adversário da luta</span><select value={enemyIndex} onChange={e=>chooseFighter(encounter.party[+e.target.value],e.target.value)}><option value="" disabled>Escolher</option>{encounter.party.map((f,i)=><option key={i} value={i}>{f.name} · nv. {f.level}</option>)}</select></label>}
    </div>
    {ace&&<div className="battle-summary"><small>Maior nível da luta · {ace}</small>
      {combatants.left.build.level!==ace&&<button className="secondary compact" onClick={()=>setSide('left',{...combatants.left,hp:'',build:{...combatants.left.build,level:ace}})}>Ajustar meu nível para {ace}</button>}
    </div>}
    {encounter?.note&&<p className="warning">{encounter.note}</p>}
    <div className="calc-board">
      {sides.map(side=>{
        const p=species(side);
        const learnIds=new Set(p.learn.map(m=>m.id));
        const chosenIds=new Set(combatants[side].moves.map(m=>m.id));
        const options=data.moves.filter(m=>chosenIds.has(m.id)||damaging(m)&&(allMoves||learnIds.has(m.id)));
        return <div className={`calc-move-box ${side}`} key={side}>
          <div className="calc-move-head"><Sprite pokemon={p}/><h3>Golpes de {p.name}</h3></div>
          {combatants[side].moves.map((slot,i)=>{
            const o=outcomeFor(side,slot);
            const active=pick.side===side&&pick.i===i;
            const label=side==='left'&&i===0?'Golpe':`Golpe ${i+1} — ${labelFor(side)}`;
            return <div className={`calc-move-row ${active?'active':''}`} key={i}>
              <span className="slot-number">{i+1}</span>
              <MovePicker label={label} learn={p.learn} cap={combatants[side].build.level} value={slot.id} moves={slot.type?options.map(m=>m.id===slot.id?slotMove(slot)??m:m):options} change={id=>changeSlot(side,i,id===slot.id?slot:{id})}/>
              <span className="multiplier" data-match={outcomeTone(o.factor)} title="Efetividade por tipo e habilidade aplicada">{o.factor===undefined?'—':`${o.factor}x`}</span>
              <button className="move-result" aria-pressed={active} onClick={()=>setPick({side,i})}>{o.result?`${pct(100*o.result.min/o.result.defHp)}–${pct(100*o.result.max/o.result.defHp)}`:slot.id?'Detalhes':'—'}</button>
            </div>;
          })}
        </div>;
      })}
    </div>
    <div className="calc-outcome damage-result" aria-live="polite">
      <div>
        <p className="eyebrow">{species(pick.side).name} → {species(other(pick.side)).name}</p>
        {outcome.result?<><strong>{selectedMove?.name} · {outcome.result.min}–{outcome.result.max} HP</strong>
          <p>{pct(100*outcome.result.min/outcome.result.defHp)}–{pct(100*outcome.result.max/outcome.result.defHp)} do HP máximo · {pct(outcome.result.ohko)} OHKO · {pct(outcome.result.two)} em até dois acertos</p>
          <progress aria-label="Dano máximo em porcentagem do HP atual" value={Math.min(outcome.result.max,outcome.result.hp)} max={outcome.result.hp}/>
          {berry&&<div className="berry-activation" data-match="resist">
            {berryItem&&<ItemIcon item={berryItem}/>}
            <div><b>{berry.name} ativada</b><div>Consumida no primeiro acerto. Dano reduzido à metade.</div><small>Dano por acerto após o consumo: {berry.nextMin}–{berry.nextMax} HP.</small></div>
          </div>}
          {outcome.result.notes.map(note=><p className="warning" key={note}>{note}</p>)}
        </>:<p>{outcome.message}</p>}
        {selectedMove&&<div className="learnset-move"><span className="move-icons"><TypeIcon type={selectedMove.type}/><CategoryIcon category={selectedMove.category}/></span><MoveFacts move={selectedMove}/></div>}
        {selectedMove?.description&&<p className="effect-description">{selectedMove.description}</p>}
      </div>
      {outcome.factor!==undefined&&<div className="calc-effect"><small>Efetividade</small><strong className="multiplier" data-match={outcomeTone(outcome.factor)}>{outcome.factor}x</strong></div>}
    </div>
    <div className="calc-field">
      <strong>Campo</strong>
      <label className="field"><span>Clima</span><select value={conditions.weather} onChange={e=>setConditions({...conditions,weather:e.target.value})}><option value="none">Sem clima</option><option value="sun">Sol</option><option value="rain">Chuva</option><option value="sand">Areia</option></select></label>
      <label className="check"><input type="checkbox" checked={allMoves} onChange={e=>setAllMoves(e.target.checked)}/>Todos os golpes da base</label>
      {([['critical','Golpe crítico'],['spread','Múltiplos alvos']] as const).map(([key,label])=><label className="check" key={key}><input type="checkbox" checked={conditions[key]} onChange={e=>setConditions({...conditions,[key]:e.target.checked})}/>{label}</label>)}
    </div>
    <div className="settings-grid">
      {sides.map(side=><BuildEditor key={side} side={side} pokemon={species(side)} value={combatants[side]} heading={side==='left'?detailsHeading:undefined}
        choose={id=>{
          if(side==='left')setSelectedTeam('');else setEnemyIndex('');
          setSide(side,combatant(id,combatants[side].build.level));
        }}
        update={value=>setSide(side,value)} catalog={data}/>)}
    </div>
    <p className="subtext calc-note">As estimativas pressupõem que o golpe acerte. Os IVs, EVs, nature e efeitos de campo das predefinições são editáveis.</p>
  </section>;
}

function outcomeTone(value:number|undefined){
  return value===0?'immune':value!==undefined&&value<1?'resist':value!==undefined&&value>1?'weak':'neutral';
}
