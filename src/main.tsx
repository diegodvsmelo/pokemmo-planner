import React,{useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import {regions,type Battle,type Catalog,type Entry,type Fighter,type Pokemon,type Region,type Run} from './types';
import {access,availability,capFor,eligibility,evolutionLabel,indexCatalog,initialRun,redIssues,redTeam,total,validateRun,type Index} from './planner';
import {typeLabels,types} from './damage';
import {Calculator,type CalcInput} from './calculator';
import {Sprite} from './sprite';
import {load,refreshCatalog,saveRun} from './storage';
import './style.css';

const tabs=['Pokédex','Times','Combates','Calculadora','Regras'] as const;
type Tab=typeof tabs[number];
const labels={local:'Local',transfer:'Transferência',market:'GTL',later:'Depois do marco',unknown:'A conferir'};
const date=(value:string)=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(new Date(value));
const normalize=(x:string)=>x.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'');
function Tag({type}:{type:string}) {return <span className="tag" data-type={type}>{typeLabels[type]??type}</span>;}
export function Field({label,children}:{label:string;children:ReactNode}) {return <label className="field"><span>{label}</span>{children}</label>;}
function Check({children,checked,onChange}:{children:ReactNode;checked:boolean;onChange:(v:boolean)=>void}){
  return <label className="check"><input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/><span>{children}</span></label>;
}

function App(){
  const [catalog,setCatalog]=useState<Awaited<ReturnType<typeof refreshCatalog>>>();
  const [startup,setStartup]=useState('');
  const [notice,setNotice]=useState('');
  const [run,setRun]=useState<Run>(initialRun);
  const [ready,setReady]=useState(false);
  const [tab,setTab]=useState<Tab>('Pokédex');
  const [region,setRegion]=useState<Region>('Kanto');
  const [badge,setBadge]=useState(0);
  const [selectedGym,setSelectedGym]=useState('');
  const [detail,setDetail]=useState<number>();
  const [calc,setCalc]=useState<CalcInput>();
  const [reload,setReload]=useState(0);
  const [refreshing,setRefreshing]=useState(true);
  const importInput=useRef<HTMLInputElement>(null);

  useEffect(()=>{
    let active=true;
    setRefreshing(true);
    refreshCatalog().then(result=>{
      if(!active)return;
      setCatalog(result);
      setStartup('');
    }).catch(()=>{if(active)setStartup('A base não pôde ser carregada. Confira a conexão e tente de novo.');})
      .finally(()=>{if(active)setRefreshing(false);});
    return ()=>{active=false;};
  },[reload]);
  useEffect(()=>{
    load<unknown>('run').then(value=>{if(value)setRun(validateRun(value));})
      .catch(()=>setNotice('Não foi possível ler a run salva.')).finally(()=>setReady(true));
  },[]);
  useEffect(()=>{
    if(ready) saveRun(run).catch(()=>setNotice('Salvamento local indisponível. Exporte a run para guardar uma cópia.'));
  },[ready,run]);
  useEffect(()=>{
    const id=setInterval(()=>{if(document.visibilityState==='visible')setReload(v=>v+1);},30*60*1000);
    return ()=>clearInterval(id);
  },[]);
  const index=useMemo(()=>catalog?indexCatalog(catalog.data):undefined,[catalog]);
  if(!catalog||!index||!ready) return <main className="loading"><img src="./icon.svg" width="58" alt=""/><h1>Atlas de campanha</h1><p>{startup||'Carregando a Pokédex do PokeMMO…'}</p>{startup&&<button onClick={()=>setReload(n=>n+1)}>Tentar novamente</button>}</main>;
  const data=catalog.data;
  const gymList=data.battles.filter(b=>b.region===region&&b.gym===badge+1);
  const gym=gymList.find(b=>b.id===selectedGym)??gymList[0];
  const cap=capFor(data,region,badge,gym?.id);
  const openCalc=(attacker?:Entry,defender?:Fighter,battle?:Battle)=>{
    setCalc({attacker,defender,battle,level:cap??50});
    setTab('Calculadora');
  };
  function add(p:Pokemon){
    const errors=eligibility(p,run,region,index!);
    if(run.teams[region].length>=6) errors.push('O time planejado já tem seis vagas preenchidas.');
    if(errors.length){setNotice(errors.join('. '));return;}
    const a=availability(p,region,badge,cap,run,index!);
    const origin=a.encounter?.region??region;
    const entry:Entry={uid:crypto.randomUUID(),id:p.id,origin,level:cap??50,moves:[]};
    setRun(s=>({...s,teams:{...s.teams,[region]:[...s.teams[region],entry]}}));
    setNotice(`${p.name} adicionado ao time de ${region}.`);
  }
  function exportRun(){
    const url=URL.createObjectURL(new Blob([JSON.stringify(run,null,2)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download='atlas-run.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <div className="app">
    <header className="top">
      <div className="brand"><img src="./icon.svg" alt=""/><div><strong>Atlas de campanha</strong><small>Planejador PokeMMO</small></div></div>
      <nav aria-label="Seções">{tabs.map(t=><button key={t} aria-current={tab===t?'page':undefined} onClick={()=>setTab(t)}>{t}</button>)}</nav>
      <span className="top-note" title="Os times ficam neste navegador">Local</span>
    </header>
    <main>
      {tab!=='Calculadora'&&<section className="hero">
        <div><p className="eyebrow">Kanto a Unova</p><h1>Planeje a sua campanha.</h1><p>Encontre opções para o próximo ginásio e monte o time que vai enfrentar o Red.</p></div>
        <div className="hero-data"><span>{catalog.offline?'Base em cache':'Base PokeMMO'}</span><strong>{data.pokemon.filter(p=>!p.battleOnly).length} formas</strong><small>Verificada em {date(catalog.manifest.checkedAt)}</small><small>Versão {data.version}</small><button className="quiet" disabled={refreshing} onClick={()=>setReload(n=>n+1)}>{refreshing?'Verificando…':'Verificar atualização'}</button></div>
      </section>}
      {tab!=='Calculadora'&&<section className="route-bar" aria-label="Região e marco">
        <div className="region-tabs">{run.order.map((r,i)=><button key={r} aria-pressed={r===region} onClick={()=>{setRegion(r);setBadge(0);setSelectedGym('');}}><span>{i+1}</span>{r}</button>)}</div>
        <Field label="Marco da campanha"><select value={badge} onChange={e=>{setBadge(+e.target.value);setSelectedGym('');}}>
          {Array.from({length:8},(_,i)=>{const b=data.battles.find(x=>x.region===region&&x.gym===i+1);return <option key={i} value={i}>Antes de {b?.name??`ginásio ${i+1}`}</option>;})}
          <option value={8}>Antes da Liga</option>
        </select></Field>
        {gymList.length>1&&<Field label="Líder de Striaton"><select value={gym.id} onChange={e=>setSelectedGym(e.target.value)}>{gymList.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></Field>}
        <div className="cap"><small>{badge===8?'Limite regional':'Nível do ás'}</small><strong>{cap??'A conferir'}</strong></div>
      </section>}
      {run.rules.budget&&tab==='Pokédex'&&<p className="budget-line" aria-live="polite"><strong>{total(run.teams[region],index)} / {run.rules.total} BST</strong> · {run.teams[region].length}/6 no time de {region}</p>}
      {notice&&<div className="notice" role="status">{notice}<button aria-label="Dispensar aviso" onClick={()=>setNotice('')}>×</button></div>}
      {tab==='Pokédex'&&<Dex key={region} {...{data,index,run,region,badge,cap}} open={p=>setDetail(p.id)} add={add} />}
      {tab==='Times'&&<Teams {...{region,index,run,setRun}} onCalc={entry=>openCalc(entry)} />}
      {tab==='Combates'&&<Battles {...{data,region}} onCalc={(fighter,battle)=>openCalc(undefined,fighter,battle)} />}
      {tab==='Calculadora'&&<Calculator key={JSON.stringify(calc)} {...{data,index,run}} initial={calc}/>}
      {tab==='Regras'&&<section className="section"><h2>Regras da campanha</h2><Settings {...{run,setRun}}/>
        <div className="actions"><button onClick={exportRun}>Exportar run</button><button className="secondary" onClick={()=>importInput.current?.click()}>Importar run</button></div>
      </section>}
      <input ref={importInput} hidden type="file" accept=".json,application/json" onChange={async e=>{
        const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(!file)return;
        try{
          const imported=validateRun(JSON.parse(await file.text()),index);
          if(window.confirm('Substituir a run deste navegador pela run deste arquivo?')){
            setRun(imported);setNotice('Run importada.');
          }
        }catch(error){setNotice(error instanceof Error?error.message:'Não foi possível importar.');}
      }}/>
      {detail!==undefined&&index.pokemon.has(detail)&&<DexDetail pokemon={index.pokemon.get(detail)!} onClose={()=>setDetail(undefined)} {...{index,run,region,badge,cap}} add={add}/>}
      <footer><span>Projeto comunitário, sem vínculo com o PokeMMO.</span><a href="https://github.com/PokeMMO-Tools/pokemmo-hub" target="_blank" rel="noreferrer">Dados do PokeMMO Hub</a><a href="https://www.pikammo.fr/Pokemmo/en/npcs" target="_blank" rel="noreferrer">Fichas de batalha</a></footer>
    </main>
  </div>;
}

function Dex({data,index,run,region,badge,cap,open,add}:{data:Catalog;index:Index;run:Run;region:Region;badge:number;cap:number|null;open:(p:Pokemon)=>void;add:(p:Pokemon)=>void}){
  const [query,setQuery]=useState('');
  const [primary,setPrimary]=useState('');
  const [secondary,setSecondary]=useState('');
  const [monotype,setMonotype]=useState(false);
  const [family,setFamily]=useState(false);
  const [onlyAllowed,setOnlyAllowed]=useState(true);
  const [onlyBefore,setOnlyBefore]=useState(true);
  const [origin,setOrigin]=useState<Region|''>('');
  const [route,setRoute]=useState('');
  const [method,setMethod]=useState('');
  const [stage,setStage]=useState('');
  const [page,setPage]=useState(0);
  const all=useMemo(()=>{
    const byFamily=new Map<number,ReturnType<typeof item>>();
    const inLocation=(e:Pokemon['encounters'][number])=>(!origin||e.region===origin)&&
      (!route||normalize(e.place).includes(normalize(route)));
    const encounterMatches=(e:Pokemon['encounters'][number])=>inLocation(e)&&
      (!method||(method==='lure'||method==='lure-only')&&e.lure||(method==='horde'||method==='horde-only')&&e.horde||method==='hm'&&/Surf|Dive|Rock Smash|Cut|Waterfall|Whirlpool/i.test(access(e)?.requirement??'')||
      method==='ordinary'&&!e.horde&&!e.lure);
    const item=(p:Pokemon)=>({p,a:availability(p,region,badge,cap,run,index,encounterMatches),issues:eligibility(p,run,region,index)});
    const result=data.pokemon.filter(p=>{
      if(p.battleOnly) return false;
      if (query&&!normalize(p.name).includes(normalize(query))&&String(p.base)!==query) return false;
      if (primary&&!p.types.includes(primary)||secondary&&(!p.types.includes(secondary)||p.types.length!==2)||monotype&&p.types.length!==1) return false;
      if (stage==='basic'&&(p.parents.length||!p.evolves.length)||stage==='middle'&&(!p.parents.length||!p.evolves.length)||
        stage==='final'&&(!p.parents.length||p.evolves.length)||stage==='single'&&(p.parents.length||p.evolves.length)) return false;
      if(!(origin||route||method)) return true;
      const atLocation=p.encounters.filter(inLocation);
      if(method==='horde-only'&&atLocation.some(e=>!e.horde)||method==='lure-only'&&atLocation.some(e=>!e.lure))return false;
      return atLocation.some(encounterMatches);
    }).map(item).filter(row=>(!onlyAllowed||!row.issues.length)&&(!onlyBefore||['local','transfer'].includes(row.a.kind)));
    if(!family) return result;
    for(const row of result){
      const previous=byFamily.get(row.p.family);
      const includesEvolution=(base:number,target:number):boolean=>{
        const next=index.pokemon.get(base)?.evolves??[];
        return next.some(e=>e.id===target||includesEvolution(e.id,target));
      };
      if(!previous||includesEvolution(previous.p.base,row.p.base)||
        (!includesEvolution(row.p.base,previous.p.base)&&row.p.bst>previous.p.bst)) byFamily.set(row.p.family,row);
    }
    return [...byFamily.values()];
  },[data,index,run,region,badge,cap,query,primary,secondary,monotype,family,onlyAllowed,onlyBefore,origin,route,method,stage]);
  const pages=Math.max(1,Math.ceil(all.length/30));
  const activePage=Math.min(page,pages-1);
  const changed=(setter:(s:string)=>void)=>(e:React.ChangeEvent<HTMLInputElement|HTMLSelectElement>)=>{setter(e.target.value);setPage(0);};
  return <section className="section catalog"><div className="section-head"><div><p className="eyebrow">Catálogo</p><h2>Pokédex de {region}</h2></div><strong className="count">{all.length} {family?'linhagens':'formas'}</strong></div>
    <div className="filters">
      <Field label="Buscar Pokémon"><input placeholder="Nome ou número" value={query} onChange={changed(setQuery)}/></Field>
      <Field label="Primeiro tipo"><select value={primary} onChange={changed(setPrimary)}><option value="">Qualquer</option>{types.filter(t=>t!==secondary).map(t=><option key={t} value={t}>{typeLabels[t]}</option>)}</select></Field>
      <Field label="Segundo tipo"><select disabled={monotype} value={secondary} onChange={changed(setSecondary)}><option value="">Qualquer</option>{types.filter(t=>t!==primary).map(t=><option key={t} value={t}>{typeLabels[t]}</option>)}</select></Field>
      <Field label="Estágio"><select value={stage} onChange={changed(setStage)}><option value="">Todos</option><option value="basic">Básico</option><option value="middle">Intermediário</option><option value="final">Evolução final</option><option value="single">Estágio único</option></select></Field>
      <Field label="Região de encontro"><select value={origin} onChange={changed(s=>setOrigin(s as Region|''))}><option value="">Todas</option>{regions.map(r=><option key={r}>{r}</option>)}</select></Field>
      <Field label="Rota ou local"><input placeholder="Ex. Route 22" value={route} onChange={changed(setRoute)}/></Field>
      <Field label="Método"><select value={method} onChange={changed(setMethod)}><option value="">Todos</option><option value="lure">Encontro com Lure</option><option value="lure-only">Exclusivo de Lure nos locais filtrados</option><option value="horde">Em horda</option><option value="horde-only">Exclusivo de horda nos locais filtrados</option><option value="hm">Com requisito de HM ou golpe de campo</option><option value="ordinary">Sem Lure e sem horda</option></select></Field>
    </div>
    <div className="switches">
      <Check checked={monotype} onChange={v=>{setMonotype(v);setPage(0);if(v)setSecondary('');}}>Monotipo</Check>
      <Check checked={family} onChange={v=>{setFamily(v);setPage(0);}}>Uma por linhagem</Check>
      <Check checked={onlyAllowed} onChange={v=>{setOnlyAllowed(v);setPage(0);}}>Só elegíveis pelas regras</Check>
      <Check checked={onlyBefore} onChange={v=>{setOnlyBefore(v);setPage(0);}}>Só disponíveis neste marco</Check>
    </div>
    <div className="table-wrap"><table><thead><tr><th>Pokémon</th><th>Tipos</th><th>BST</th><th>Obtenção</th><th>Time</th></tr></thead>
    <tbody>{all.slice(activePage*30,(activePage+1)*30).map(({p,a,issues})=><tr key={p.id}>
      <td><div className="pokemon-cell"><Sprite pokemon={p}/><div><small className="dex-no">#{String(p.base).padStart(3,'0')}</small><button className="link" onClick={()=>open(p)}>{p.name}</button></div></div></td>
      <td><div className="tags">{p.types.map(t=><Tag key={t} type={t}/>)}</div></td><td className="num">{p.bst}</td>
      <td><span className={`status ${a.kind}`}>{labels[a.kind]}</span><small className="route-note">{a.detail}</small></td>
      <td><button className="secondary compact" disabled={!!issues.length||run.teams[region].length===6} title={issues.join('. ')} onClick={()=>add(p)} aria-label={`Adicionar ${p.name}`}>Adicionar</button>{issues.length>0&&<small className="route-note">{issues[0]}</small>}</td>
    </tr>)}</tbody></table>
    {!all.length&&<p className="empty">Nenhuma forma encontrada para estes filtros. Amplie a busca ou inclua encontros a conferir.</p>}</div>
    <div className="pagination"><button className="secondary" disabled={!activePage} onClick={()=>setPage(activePage-1)}>Anterior</button><span>{activePage+1} de {pages}</span><button className="secondary" disabled={activePage+1>=pages} onClick={()=>setPage(activePage+1)}>Próxima</button></div>
  </section>;
}

function DexDetail({pokemon:p,index,run,region,badge,cap,onClose,add}:{pokemon:Pokemon;index:Index;run:Run;region:Region;badge:number;cap:number|null;onClose:()=>void;add:(p:Pokemon)=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{dialog.current?.showModal();},[]);
  const [learn,setLearn]=useState('all');
  const [local,setLocal]=useState<Region>(region);
  const a=availability(p,region,badge,cap,run,index);
  const failures=eligibility(p,run,region,index);
  const encounters=[...new Map(p.encounters.filter(e=>e.region===local).map(e=>[JSON.stringify([e.place,e.method,e.min,e.max,e.season,e.lure,e.horde,e.rarity]),e])).values()];
  const methods=[...new Set(p.learn.map(m=>m.type))];
  const methodLabel:Record<string,string>={level:'Nível',tm:'MT/MO',tutor:'Tutor',egg:'Criação',special:'Especial'};
  const learnset=p.learn.filter(m=>learn==='all'||m.type===learn);
  return <dialog ref={dialog} onCancel={e=>{e.preventDefault();onClose();}}><div className="dialog-head"><div className="pokemon-cell"><Sprite pokemon={p} large/><div><p className="eyebrow">#{p.base} · {p.bst} BST</p><h2>{p.name}</h2></div></div><button className="secondary" aria-label="Fechar ficha" onClick={onClose}>Fechar</button></div>
    <div className="tags">{p.types.map(t=><Tag key={t} type={t}/>)}</div>
    <p className="route-note">{a.detail}</p>
    <div className="stats">{Object.entries(p.stats).map(([k,v])=><div key={k}><small>{({hp:'HP',attack:'Ataque',defense:'Defesa',sp_attack:'Atq. esp.',sp_defense:'Def. esp.',speed:'Velocidade'} as Record<string,string>)[k]}</small><strong>{v}</strong></div>)}</div>
    <p><strong>Habilidades</strong> {p.abilities.join(', ')||'A conferir'}</p>
    <h3>Evolução</h3>{p.parents.length>0&&<p>Vem de {p.parents.map(id=>index.pokemon.get(id)?.name).filter(Boolean).join(', ')}.</p>}
    {p.evolves.length?<ul>{p.evolves.map(e=><li key={e.id}>{e.name} · {evolutionLabel(e)}</li>)}</ul>:<p>Sem evolução disponível para esta forma.</p>}
    <h3>Encontros</h3><Field label="Região"><select value={local} onChange={e=>setLocal(e.target.value as Region)}>{regions.map(r=><option key={r}>{r}</option>)}</select></Field>
    <div className="inner-list">{encounters.length?encounters.map((e,i)=><div key={i}><strong>{e.place}</strong><small>{[e.method,e.min===null?null:`nv. ${e.min}${e.max&&e.max!==e.min?`–${e.max}`:''}`,e.season==='Any'?null:e.season,e.lure?'Lure':null,e.horde?'Horda':null,access(e)?.requirement,[...new Set(e.rarity.filter(r=>r&&r!=='--'))].join(' / ')].filter(Boolean).join(' · ')}</small></div>):<p>Sem encontro direto documentado nesta região. Confira as pré-evoluções ou outras regiões.</p>}</div>
    <h3>Learnset</h3><Field label="Método"><select value={learn} onChange={e=>setLearn(e.target.value)}><option value="all">Todos</option>{methods.map(m=><option key={m} value={m}>{methodLabel[m]??m}</option>)}</select></Field>
    <div className="inner-list">{learnset.map((m,i)=><div key={i}><strong>{m.name}</strong><small>{methodLabel[m.type]??m.type}{m.type==='level'&&m.level!==undefined?` · nv. ${m.level}${cap&&m.level<=cap?' · dentro do teto':cap?' · acima do teto':''}`:' · acesso ao recurso a conferir'}</small></div>)}</div>
    <div className="actions"><button disabled={!!failures.length||run.teams[region].length===6} onClick={()=>{add(p);onClose();}}>Adicionar ao time</button>{failures.length>0&&<small>{failures.join(' · ')}</small>}</div>
  </dialog>;
}

function Settings({run,setRun}:{run:Run;setRun:React.Dispatch<React.SetStateAction<Run>>}){
  const rules=run.rules;
  function rule<K extends keyof Run['rules']>(key:K,value:Run['rules'][K]){
    setRun(s=>({...s,rules:{...s.rules,[key]:value},redBudget:key==='total'&&!s.redBudgetCustom?Number(value):s.redBudget}));
  }
  function reorder(i:number,j:number){
    setRun(s=>{const order=[...s.order];[order[i],order[j]]=[order[j],order[i]];return {...s,order};});
  }
  return <div className="settings-grid">
    <div className="panel"><h3>Modos combináveis</h3>
      <Check checked={rules.individual} onChange={v=>rule('individual',v)}>Limitar BST por Pokémon</Check>
      <Field label="BST máximo inclusivo"><input type="number" min="1" max="1000" value={rules.max} onChange={e=>rule('max',Math.min(1000,Math.max(1,Math.trunc(+e.target.value)||1)))}/></Field>
      <Check checked={rules.wholeFamily} onChange={v=>rule('wholeFamily',v)}>Exigir que todas as formas finais da linhagem caibam</Check>
      <Check checked={rules.budget} onChange={v=>rule('budget',v)}>Limitar a soma de BST do time</Check>
      <Field label="Orçamento regional"><input type="number" min="1" max="6000" value={rules.total} onChange={e=>rule('total',Math.min(6000,Math.max(1,Math.trunc(+e.target.value)||1)))}/></Field>
      <Check checked={rules.unevolved} onChange={v=>rule('unevolved',v)}>Só formas que ainda podem evoluir</Check>
    </div>
    <div className="panel"><h3>Regras comuns</h3>
      <Field label="Repetição entre escolhas"><select value={rules.repeat} onChange={e=>rule('repeat',e.target.value as typeof rules.repeat)}><option value="allow">Pode repetir</option><option value="species">Bloquear espécies repetidas</option><option value="family">Bloquear linhagens repetidas</option></select></Field>
      <Check checked={rules.outsideDex} onChange={v=>rule('outsideDex',v)}>Permitir fora da Dex regional</Check>
      <Check checked={rules.transfer} onChange={v=>rule('transfer',v)}>Permitir transferências de campanhas anteriores</Check>
      <Check checked={rules.market} onChange={v=>rule('market',v)}>Permitir consultar compras no GTL</Check>
      <h3>Ordem das regiões</h3>
      <ol className="order">{run.order.map((r,i)=><li key={r}><strong>{r}</strong><span><button className="secondary compact" disabled={i===0} aria-label={`Subir ${r}`} onClick={()=>reorder(i,i-1)}>↑</button><button className="secondary compact" disabled={i===4} aria-label={`Descer ${r}`} onClick={()=>reorder(i,i+1)}>↓</button></span></li>)}</ol>
    </div>
  </div>;
}

function Teams({region,index,run,setRun,onCalc}:{region:Region;index:Index;run:Run;setRun:React.Dispatch<React.SetStateAction<Run>>;onCalc:(e:Entry)=>void}){
  const entries=run.teams[region];
  const selected=redTeam(run);
  const failures=redIssues(run,index);
  const count=total(entries,index);
  function change(entry:Entry,patch:Partial<Entry>){
    setRun(s=>({...s,teams:{...s.teams,[region]:s.teams[region].map(e=>e.uid===entry.uid?{...e,...patch}:e)}}));
  }
  function remove(uid:string){
    setRun(s=>({...s,red:s.red.filter(id=>id!==uid),teams:{...s.teams,[region]:s.teams[region].filter(e=>e.uid!==uid)}}));
  }
  function toggle(region:Region,uid:string){
    setRun(s=>{
      if(s.red.includes(uid))return {...s,red:s.red.filter(id=>id!==uid)};
      const next={...s,red:[...s.red,uid]};
      const picks=redTeam(next);
      const n=picks.filter(p=>p.region===region).length;
      const two=s.order.filter(r=>picks.filter(p=>p.region===r).length===2).length;
      return picks.length<=6&&n<=2&&two<=1?next:s;
    });
  }
  return <section className="section"><div className="section-head"><div><p className="eyebrow">Equipes planejadas</p><h2>Time de {region}</h2></div><strong className="count">{count}{run.rules.budget?` / ${run.rules.total}`:''} BST · {entries.length}/6</strong></div>
    {run.rules.budget&&<p>{count>run.rules.total?`${count-run.rules.total} BST acima do teto`:`${run.rules.total-count} BST restantes`}</p>}
    {entries.length?<div className="team-grid">{entries.map(e=>{
      const p=index.pokemon.get(e.id);
      if(!p) return <article className="panel" key={e.uid}><h3>Forma {e.id} indisponível nesta base</h3><button onClick={()=>remove(e.uid)}>Remover</button></article>;
      const issues=eligibility(p,run,region,index,e.uid);
      return <article className="panel" key={e.uid}><div className="card-head"><div className="pokemon-cell"><Sprite pokemon={p}/><h3>{p.name}</h3></div><strong>{p.bst} BST</strong></div>
        <div className="tags">{p.types.map(t=><Tag key={t} type={t}/>)}</div>
        <Field label="Forma da linhagem"><select value={e.id} onChange={event=>change(e,{id:+event.target.value,moves:[]})}>{index.families.get(p.family)?.map(f=><option key={f.id} value={f.id}>{f.name} · {f.bst} BST</option>)}</select></Field>
        <Field label="Origem anotada"><select value={e.origin} onChange={event=>change(e,{origin:event.target.value as Region})}>{regions.map(r=><option key={r}>{r}</option>)}</select></Field>
        <Field label="Nível planejado"><input type="number" min="1" max="100" value={e.level} onChange={event=>change(e,{level:Math.min(100,Math.max(1,Math.trunc(+event.target.value)||1))})}/></Field>
        <div className="moves-grid">{Array.from({length:4},(_,i)=><Field key={i} label={`Golpe ${i+1}`}><select value={e.moves[i]??0} onChange={event=>{
          const moves=Array.from({length:4},(_,j)=>e.moves[j]??0);moves[i]=+event.target.value;
          while(moves.length&&!moves.at(-1))moves.pop();
          change(e,{moves});
        }}><option value={0}>Escolher</option>{[...new Map(p.learn.map(m=>[m.id,m.name])).entries()].filter(([id])=>index.moves.has(id)).sort((a,b)=>a[1].localeCompare(b[1])).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></Field>)}</div>
        {issues.map(message=><small className="warning" key={message}>{message}</small>)}
        <div className="actions"><button className="secondary compact" onClick={()=>onCalc(e)}>Calcular dano</button><button className="quiet compact" onClick={()=>remove(e.uid)}>Remover</button></div>
      </article>;
    })}</div>:<p className="empty">Adicione Pokémon pela Pokédex para preencher este time.</p>}
    <div className="split-line"/><div className="section-head"><div><p className="eyebrow">Mt. Silver</p><h2>Time do Red</h2></div><strong className="count">{selected.length}/6 · {total(selected.map(x=>x.entry),index)} BST</strong></div>
    {run.rules.budget&&<Field label="Orçamento próprio do Red"><input type="number" min="1" max="6000" value={run.redBudget} onChange={e=>setRun(s=>({...s,redBudgetCustom:true,redBudget:Math.min(6000,Math.max(1,Math.trunc(+e.target.value)||1))}))}/></Field>}
    {failures.length?<div className="warning">{failures.join(' ')}</div>:<p className="status local">Distribuição válida</p>}
    <div className="red-grid">{run.order.map(r=><div className="panel" key={r}><h3>{r}</h3>{!run.teams[r].length&&<small>Time vazio</small>}{run.teams[r].map(e=>{
      const picked=run.red.includes(e.uid);
      const same=selected.filter(p=>p.region===r).length;
      const otherDouble=run.order.some(other=>other!==r&&selected.filter(p=>p.region===other).length===2);
      const p=index.pokemon.get(e.id);
      return <label className="check" key={e.uid}><input type="checkbox" checked={picked} disabled={!picked&&(selected.length>=6||same===2||same===1&&otherDouble)} onChange={()=>toggle(r,e.uid)}/>{p&&<Sprite pokemon={p}/>}<span>{p?.name??e.id}</span></label>;
    })}</div>)}</div>
  </section>;
}

function Battles({data,region,onCalc}:{data:Catalog;region:Region;onCalc:(p:Fighter|undefined,b:Battle)=>void}){
  const [kind,setKind]=useState('all');
  const matches=data.battles.filter(b=>(b.region===region||b.id==='red-0')&&
    (kind==='all'||kind==='gym'&&b.gym!==null||kind==='boss'&&b.gym===null));
  return <section className="section"><div className="section-head"><div><p className="eyebrow">Campanha</p><h2>Combates em {region}</h2></div><Field label="Mostrar"><select value={kind} onChange={e=>setKind(e.target.value)}><option value="all">Todos</option><option value="gym">Ginásios</option><option value="boss">Chefes e Red</option></select></Field></div>
    <div className="battles-grid">{matches.map(b=><article key={b.id} className="panel">
      <p className="eyebrow">{b.gym?`Ginásio ${b.gym}`:'Luta da história'}</p><h3>{b.name}</h3><p>{b.detail}</p>
      {b.party.length?<ul className="fighters">{b.party.map((f,i)=>{
        const p=data.pokemon.find(p=>p.name.toLowerCase()===f.name.toLowerCase());
        return <li key={i}><div className="pokemon-cell">{p&&<Sprite pokemon={p}/>}<div><strong>{f.name}</strong><small> Nível {f.level}{f.moves.length?` · ${f.moves.join(', ')}`:''}</small></div></div><button className="secondary compact" onClick={()=>onCalc(f,b)}>Testar dano</button></li>;
      })}</ul>:<button className="secondary" onClick={()=>onCalc(undefined,b)}>Abrir defensor manual</button>}
      {b.note&&<p className="warning">{b.note}</p>}
      {b.source&&<a href={b.source} target="_blank" rel="noreferrer">Fonte da luta</a>}
    </article>)}</div>
  </section>;
}

createRoot(document.getElementById('root')!).render(<App/>);
if(import.meta.env.PROD&&'serviceWorker' in navigator) window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
