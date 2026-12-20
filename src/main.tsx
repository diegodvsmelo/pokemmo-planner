import React,{useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import {regions,type Battle,type Catalog,type Entry,type Pokemon,type Region,type Run,type SaveBook,type SaveSlot,type TeamSave} from './types';
import {access,availability,capFor,eligibility,evolutionLabel,indexCatalog,initialRun,redTeam,teamSlots,total,validateRun,type Index} from './planner';
import {typeLabels,types} from './damage';
import {Calculator,type CalcInput} from './calculator';
import {CategoryIcon,TypeIcon} from './battle-icons';
import {byLevel,learnByMove,learnLabel,learningMethods,matchesSource} from './learning';
import {MoveFacts} from './move-picker';
import {Sprite} from './sprite';
import {TeamBuilder} from './team-builder';
import {load,refreshCatalog,saveTeams} from './storage';
import './style.css';

const tabs=['Pokédex','Times','Combates','Calculadora','Regras'] as const;
type Tab=typeof tabs[number];
const labels={local:'Local',transfer:'Transferência',market:'GTL',later:'Depois do marco',unknown:'A conferir',unavailable:'Sem obtenção'};
const date=(value:string)=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(new Date(value));
const normalize=(x:string)=>x.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'');
export function Field({label,children}:{label:string;children:ReactNode}) {return <label className="field"><span>{label}</span>{children}</label>;}
function Check({children,checked,onChange}:{children:ReactNode;checked:boolean;onChange:(v:boolean)=>void}){
  return <label className="check"><input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/><span>{children}</span></label>;
}

const defaultBook=(run:Run):SaveBook=>({run,extras:[]});
function currentRun(book:SaveBook):Run{
  const extra=book.extras.find(s=>s.id===book.active);
  if(!extra)return book.run;
  const active=extra.slot==='Red'
    ?{...book.run,red:extra.picks,redBudget:extra.budget??book.run.rules.total,redBudgetCustom:extra.budget!==undefined}
    :{...book.run,teams:{...book.run.teams,[extra.slot]:extra.entries}};
  return {...active,red:redTeam(active).map(({entry})=>entry.uid)};
}

function App(){
  const [catalog,setCatalog]=useState<Awaited<ReturnType<typeof refreshCatalog>>>();
  const [startup,setStartup]=useState('');
  const [notice,setNotice]=useState('');
  const [added,setAdded]=useState('');
  useEffect(()=>{
    if(!added)return;
    const timer=setTimeout(()=>setAdded(''),3600);
    return ()=>clearTimeout(timer);
  },[added]);
  const [book,setBook]=useState<SaveBook>(()=>defaultBook(initialRun));
  const run=currentRun(book);
  const setRun:React.Dispatch<React.SetStateAction<Run>>=update=>setBook(b=>{
    const next=typeof update==='function'?update(currentRun(b)):update;
    if(!b.active)return {...b,run:next};
    const base={...b.run,order:next.order,rules:next.rules,redBudget:b.run.redBudgetCustom?b.run.redBudget:next.rules.total};
    return {...b,run:base,extras:b.extras.map(save=>{
      if(save.id!==b.active)return save;
      if(save.slot==='Red')return {...save,picks:next.red,budget:next.redBudgetCustom?next.redBudget:undefined};
      return {...save,entries:next.teams[save.slot]};
    })};
  });
  const [ready,setReady]=useState(false);
  const [tab,setTab]=useState<Tab>('Times');
  useEffect(()=>setAdded(''),[tab]);
  const [region,setRegion]=useState<Region>('Kanto');
  const [badge,setBadge]=useState<number|null>(null);
  const [selectedGym,setSelectedGym]=useState('');
  const [detail,setDetail]=useState<number>();
  const [detailPosition,setDetailPosition]=useState<number>();
  const [viewRed,setViewRed]=useState(false);
  const [dark,setDark]=useState(()=>{
    const saved=localStorage.getItem('atlas-theme');
    return saved?saved==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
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
    async function restore(){
      const stored=await load<SaveBook>('team-saves');
      if(stored?.run&&Array.isArray(stored.extras)){
        setBook({...stored,active:undefined,run:validateRun(stored.run)});
        return;
      }
      const old=await load<unknown>('run');
      if(old)setBook(defaultBook(validateRun(old)));
    }
    restore()
      .catch(()=>setNotice('Não foi possível ler a run salva.')).finally(()=>setReady(true));
  },[]);
  useEffect(()=>{
    if(ready) saveTeams(book).catch(()=>setNotice('Salvamento local indisponível. Exporte a run para guardar uma cópia.'));
  },[ready,book]);
  useEffect(()=>{
    document.documentElement.dataset.theme=dark?'dark':'light';
    localStorage.setItem('atlas-theme',dark?'dark':'light');
  },[dark]);
  useEffect(()=>{
    const id=setInterval(()=>{if(document.visibilityState==='visible')setReload(v=>v+1);},30*60*1000);
    return ()=>clearInterval(id);
  },[]);
  const index=useMemo(()=>catalog?indexCatalog(catalog.data):undefined,[catalog]);
  if(!catalog||!index||!ready) return <main className="loading"><img src="./icon.svg" width="58" alt=""/><h1>Atlas de campanha</h1><p>{startup||'Carregando a Pokédex do PokeMMO…'}</p>{startup&&<button onClick={()=>setReload(n=>n+1)}>Tentar novamente</button>}</main>;
  const data=catalog.data;
  const gymList=badge===null?[]:data.battles.filter(b=>b.region===region&&b.gym===badge+1);
  const gym=gymList.find(b=>b.id===selectedGym)??gymList[0];
  const cap=capFor(data,region,badge,gym?.id);
  const milestone=<div className="milestone-controls">
    <Field label="Marco da campanha"><select value={badge??''} onChange={e=>{setBadge(e.target.value===''?null:+e.target.value);setSelectedGym('');}}>
      <option value="">Sem marco</option>
      {Array.from({length:8},(_,i)=>{const b=data.battles.find(x=>x.region===region&&x.gym===i+1);return <option key={i} value={i}>Antes de {b?.name??`ginásio ${i+1}`}</option>;})}
      <option value={8}>Antes da Liga</option>
    </select></Field>
    {gymList.length>1&&<Field label={gym.variantBy==='route'?'Ordem da campanha':'Líder de Striaton'}><select value={gym.id} onChange={e=>setSelectedGym(e.target.value)}>{gymList.map(g=><option key={g.id} value={g.id}>{g.variant??g.name}</option>)}</select></Field>}
    {badge!==null&&<div className="cap"><small>{badge===8?'Limite regional':'Nível do ás'}</small><strong>{cap??'A conferir'}</strong></div>}
  </div>;
  const openCalc=(input:Pick<CalcInput,'attacker'|'battle'>)=>{
    setCalc({...input,level:cap??50});
    setTab('Calculadora');
    window.scrollTo(0,0);
  };
  function selectSlot(slot:SaveSlot,id?:string){
    setBook(b=>({...b,active:id}));
    setViewRed(slot==='Red');
    if(slot!=='Red'&&slot!==region){setRegion(slot);setBadge(null);setSelectedGym('');}
  }
  function createSave(name:string){
    const id=crypto.randomUUID();
    const save:TeamSave=viewRed?{id,name,slot:'Red',picks:[]}:{id,name,slot:region,entries:[]};
    setBook(b=>({...b,active:id,extras:[...b.extras,save]}));
  }
  function add(p:Pokemon,preferred?:number){
    const errors=eligibility(p,run,region,index!);
    if(run.teams[region].length>=6) errors.push('O time planejado já tem seis vagas preenchidas.');
    if(errors.length){setNotice(errors.join('. '));return;}
    const entry:Entry={uid:crypto.randomUUID(),id:p.id,moves:[]};
    setRun(s=>{
      const slots=teamSlots(s.teams[region]);
      const position=preferred!==undefined&&!slots[preferred]?preferred:slots.indexOf(undefined);
      const stabilized=slots.flatMap((member,i)=>member?[{...member,position:i}]:[]);
      if(position<0)return s;
      return {...s,teams:{...s.teams,[region]:[...stabilized,{...entry,position}]}};
    });
    const save=book.extras.find(s=>s.id===book.active);
    setAdded(save?`${p.name} adicionado ao time “${save.name}”.`:`${p.name} adicionado ao time de ${region}.`);
  }
  function exportRun(){
    const url=URL.createObjectURL(new Blob([JSON.stringify(run,null,2)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download='atlas-run.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <div className={`app${tab==='Times'?' team-page':''}`}>
    <header className="top">
      <div className="brand"><img src="./icon.svg" alt=""/><div><strong>Atlas de campanha</strong><small>Planejador PokeMMO</small></div></div>
      <nav aria-label="Seções">{tabs.map(t=><button key={t} aria-current={tab===t?'page':undefined} onClick={()=>{setTab(t);window.scrollTo(0,0);}}>{t}</button>)}</nav>
      <button className="secondary theme-toggle" aria-pressed={dark} onClick={()=>setDark(v=>!v)}>{dark?'☀ Tema claro':'☾ Tema escuro'}</button>
    </header>
    <main>
      {tab==='Pokédex'&&<section className="hero">
        <div><p className="eyebrow">Kanto a Unova</p><h1>Planeje a sua campanha.</h1><p>Encontre opções para o próximo ginásio e monte o time que vai enfrentar o Red.</p></div>
        <div className="hero-data"><span>{catalog.offline?'Base em cache':'Base PokeMMO'}</span><strong>{data.pokemon.length} formas</strong><small>Verificada em {date(catalog.manifest.checkedAt)}</small><small>Versão {data.version}</small><button className="quiet" disabled={refreshing} onClick={()=>setReload(n=>n+1)}>{refreshing?'Verificando…':'Verificar atualização'}</button></div>
      </section>}
      {(tab==='Pokédex'||tab==='Combates')&&<section className="route-bar" aria-label="Região">
        <div className="region-tabs">{run.order.map((r,i)=><button key={r} aria-pressed={r===region} onClick={()=>selectSlot(r)}><span>{i+1}</span>{r}</button>)}</div>
        {tab==='Pokédex'&&milestone}
      </section>}
      {run.rules.budget&&tab==='Pokédex'&&<p className="budget-line" aria-live="polite"><strong>{total(run.teams[region],index)} / {run.rules.total} BST</strong> · {run.teams[region].length}/6 no time de {region}</p>}
      {notice&&<div className="notice" role="status">{notice}<button aria-label="Dispensar aviso" onClick={()=>setNotice('')}>×</button></div>}
      {added&&<div className="notice success" role="status">{added}<button aria-label="Fechar confirmação" onClick={()=>setAdded('')}>×</button></div>}
      {tab==='Pokédex'&&<Dex {...{data,index,run,region,badge,cap}} open={p=>{setDetailPosition(undefined);setDetail(p.id);}} add={add} />}
      {tab==='Times'&&<TeamBuilder key={`${book.active}:${viewRed?'Red':region}`} {...{index,run,setRun,book,cap}} heldItems={data.heldItems??[]} activeSlot={viewRed?'Red':region}
        milestone={viewRed?undefined:milestone} onCalc={attacker=>openCalc({attacker})} onSlot={selectSlot} onRules={()=>{setTab('Regras');window.scrollTo(0,0);}} onCreate={createSave}
        pool={position=><Dex key={region} embedded {...{data,index,run,region,badge,cap}} open={p=>{setDetailPosition(position);setDetail(p.id);}} add={p=>add(p,position)}/>}/>}
      {tab==='Combates'&&<Battles {...{data,region}} onCalc={battle=>openCalc({battle})} />}
      {tab==='Calculadora'&&<Calculator key={JSON.stringify(calc)} {...{data,index,run}} team={viewRed?'Red':region} initial={calc}/>}
      {tab==='Regras'&&<section className="section"><div className="section-head dex-head"><h2>Regras da campanha</h2><button onClick={()=>{setTab('Times');window.scrollTo(0,0);}}>Voltar ao time</button></div><Settings {...{run,setRun}}/>
        <div className="actions"><button onClick={exportRun}>Exportar run</button><button className="secondary" onClick={()=>importInput.current?.click()}>Importar run</button></div>
      </section>}
      <input ref={importInput} hidden type="file" accept=".json,application/json" onChange={async e=>{
        const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(!file)return;
        try{
          const imported=validateRun(JSON.parse(await file.text()),index);
          if(window.confirm('Substituir a run deste navegador pela run deste arquivo?')){
            setBook(b=>({...b,active:undefined,run:imported}));setNotice('Run importada.');
          }
        }catch(error){setNotice(error instanceof Error?error.message:'Não foi possível importar.');}
      }}/>
      {detail!==undefined&&index.pokemon.has(detail)&&<DexDetail pokemon={index.pokemon.get(detail)!} onClose={()=>setDetail(undefined)} {...{index,run,region,badge,cap}} add={p=>add(p,detailPosition)}/>}
      <footer><span>Projeto comunitário, sem vínculo com o PokeMMO.</span><a href="https://github.com/PokeMMO-Tools/pokemmo-hub" target="_blank" rel="noreferrer">Dados do PokeMMO Hub</a><a href="https://www.pikammo.fr/Pokemmo/en/npcs" target="_blank" rel="noreferrer">Fichas de batalha</a></footer>
    </main>
  </div>;
}

function Dex({data,index,run,region,badge,cap,open,add,embedded=false}:{data:Catalog;index:Index;run:Run;region:Region;badge:number|null;cap:number|null;open:(p:Pokemon)=>void;add:(p:Pokemon)=>void;embedded?:boolean}){
  const [query,setQuery]=useState('');
  const [primary,setPrimary]=useState('');
  const [secondary,setSecondary]=useState('');
  const [monotype,setMonotype]=useState(false);
  const [family,setFamily]=useState(false);
  const [eligibleFilter,setOnlyAllowed]=useState<boolean>();
  const onlyAllowed=eligibleFilter??(badge!==null);
  const [onlyBefore,setOnlyBefore]=useState(true);
  const [scope,setScope]=useState('regional');
  const [origin,setOrigin]=useState<Region|''>('');
  const [route,setRoute]=useState('');
  const [method,setMethod]=useState('');
  const [stage,setStage]=useState('');
  const [page,setPage]=useState(0);
  const [attack,setAttack]=useState('');
  const [source,setSource]=useState('');
  const [sort,setSort]=useState('');
  const results=useRef<HTMLDivElement>(null);
  function resetFilters(){
    setQuery('');setAttack('');setSource('');setSort('');setPrimary('');setSecondary('');
    setMonotype(false);setFamily(false);setOnlyAllowed(badge===null?undefined:false);setOnlyBefore(badge===null);
    setOrigin('');setRoute('');setMethod('');setStage('');setPage(0);
  }
  function goToPage(n:number){
    setPage(n);
    results.current?.scrollIntoView({block:'start'});
  }
  useEffect(()=>setPage(0),[region,badge]);
  const term=normalize(query.trim());
  const number=/^#?\d+$/.test(term)?Number(term.replace('#','')):undefined;
  const attackKey=normalize(attack).replace(/[^a-z0-9]/g,'');
  const all=useMemo(()=>{
    const byFamily=new Map<number,ReturnType<typeof item>>();
    const inLocation=(e:Pokemon['encounters'][number])=>(!origin||e.region===origin)&&
      (!route||normalize(e.place).includes(normalize(route)));
    const encounterMatches=(e:Pokemon['encounters'][number])=>inLocation(e)&&
      (!method||(method==='lure'||method==='lure-only')&&e.lure||(method==='horde'||method==='horde-only')&&e.horde||method==='hm'&&/Surf|Dive|Rock Smash|Cut|Waterfall|Whirlpool/i.test(access(e)?.requirement??'')||
      method==='ordinary'&&!e.horde&&!e.lure);
    const item=(p:Pokemon)=>({p,a:availability(p,region,badge,cap,run,index,encounterMatches),issues:eligibility(p,run,region,index)});
    const result=data.pokemon.filter(p=>{
      if((embedded||scope==='regional')&&(p.battleOnly||p.unavailable))return false;
      if(scope==='regional'&&!p.dex.includes(region))return false;
      if(term&&!(number===undefined?normalize(p.name).includes(term):p.base===number))return false;
      if((source||attackKey)&&!p.learn.some(e=>matchesSource(e,source)&&(!attackKey||normalize(e.name).replace(/[^a-z0-9]/g,'').includes(attackKey))))return false;
      if (primary&&!p.types.includes(primary)||secondary&&(!p.types.includes(secondary)||p.types.length!==2)||monotype&&p.types.length!==1) return false;
      if (stage==='basic'&&(p.parents.length||!p.evolves.length)||stage==='middle'&&(!p.parents.length||!p.evolves.length)||
        stage==='final'&&(!p.parents.length||p.evolves.length)||stage==='single'&&(p.parents.length||p.evolves.length)) return false;
      if(!(origin||route||method)) return true;
      const atLocation=p.encounters.filter(inLocation);
      if(method==='horde-only'&&atLocation.some(e=>!e.horde)||method==='lure-only'&&atLocation.some(e=>!e.lure))return false;
      return atLocation.some(encounterMatches);
    }).map(item).filter(row=>(!onlyAllowed||!row.issues.length)&&(badge===null||!onlyBefore||['local','transfer'].includes(row.a.kind)));
    if(family){
      for(const row of result){
        const previous=byFamily.get(row.p.family);
        const includesEvolution=(base:number,target:number):boolean=>{
          const next=index.pokemon.get(base)?.evolves??[];
          return next.some(e=>e.id===target||includesEvolution(e.id,target));
        };
        if(!previous||includesEvolution(previous.p.base,row.p.base)||
          (!includesEvolution(row.p.base,previous.p.base)&&row.p.bst>previous.p.bst)) byFamily.set(row.p.family,row);
      }
    }
    const rows=family?[...byFamily.values()]:result;
    if(sort==='name')rows.sort((a,b)=>a.p.name.localeCompare(b.p.name,'pt-BR'));
    if(sort==='high'||sort==='low')rows.sort((a,b)=>(sort==='high'?-1:1)*(a.p.bst-b.p.bst));
    return rows;
  },[data,index,run,region,badge,cap,term,number,attackKey,source,sort,primary,secondary,monotype,family,onlyAllowed,onlyBefore,scope,origin,route,method,stage,embedded]);
  const pages=Math.max(1,Math.ceil(all.length/30));
  const activePage=Math.min(page,pages-1);
  const changed=(setter:(s:string)=>void)=>(e:React.ChangeEvent<HTMLInputElement|HTMLSelectElement>)=>{setter(e.target.value);setPage(0);};
  return <section className="section catalog" aria-label={embedded?'Lista de candidatos':'Catálogo'}>
    <div className="section-head dex-head">
      {!embedded&&<h2>{scope==='all'?'Pokédex Nacional':`Pokédex de ${region}`}</h2>}
      {!embedded&&<div className="dex-scope" role="group" aria-label="Escopo da Pokédex">
        <button type="button" className="secondary" aria-pressed={scope==='regional'} onClick={()=>{setScope('regional');setPage(0);}}>Regional</button>
        <button type="button" className="secondary" aria-pressed={scope==='all'} onClick={()=>{setScope('all');setPage(0);}}>Nacional</button>
      </div>}
      <button className="secondary compact" onClick={resetFilters}>Limpar filtros</button>
      <strong className="count" aria-live="polite">{all.length} {family?'linhagens':'formas'}</strong>
    </div>
    <div className="filters">
      <Field label="Buscar Pokémon"><input type="search" placeholder="Nome ou número" value={query} onChange={changed(setQuery)}/></Field>
      {embedded&&<Field label="Pokédex"><select value={scope} onChange={changed(setScope)}><option value="regional">{region}</option><option value="all">Todas as regiões</option></select></Field>}
      <Field label="Primeiro tipo"><select value={primary} onChange={changed(setPrimary)}><option value="">Qualquer</option>{types.filter(t=>t!==secondary).map(t=><option key={t} value={t}>{typeLabels[t]}</option>)}</select></Field>
      <Field label="Segundo tipo"><select disabled={monotype} value={secondary} onChange={changed(setSecondary)}><option value="">Qualquer</option>{types.filter(t=>t!==primary).map(t=><option key={t} value={t}>{typeLabels[t]}</option>)}</select></Field>
      <Field label="Estágio"><select value={stage} onChange={changed(setStage)}><option value="">Todos</option><option value="basic">Básico</option><option value="middle">Intermediário</option><option value="final">Evolução final</option><option value="single">Estágio único</option></select></Field>
      <Field label="Região de encontro"><select value={origin} onChange={changed(s=>setOrigin(s as Region|''))}><option value="">Todas</option>{regions.map(r=><option key={r}>{r}</option>)}</select></Field>
      <Field label="Rota ou local"><input placeholder="Ex. Route 22" value={route} onChange={changed(setRoute)}/></Field>
      <Field label="Método"><select value={method} onChange={changed(setMethod)}><option value="">Todos</option><option value="lure">Encontro com Lure</option><option value="lure-only">Exclusivo de Lure nos locais filtrados</option><option value="horde">Em horda</option><option value="horde-only">Exclusivo de horda nos locais filtrados</option><option value="hm">Com requisito de HM ou golpe de campo</option><option value="ordinary">Sem Lure e sem horda</option></select></Field>
      <Field label="Aprende o golpe"><input type="search" placeholder="Ex. Ice Beam" value={attack} onChange={changed(setAttack)}/></Field>
      <Field label="Aprendizado"><select value={source} onChange={changed(setSource)}><option value="">Todos</option>{learningMethods.map(m=><option key={m.value} value={m.value}>{m.label}</option>)}</select></Field>
      <Field label="Ordenar Pokémon"><select value={sort} onChange={changed(setSort)}><option value="">Nº da Pokédex</option><option value="name">Nome (A–Z)</option><option value="high">Maior BST</option><option value="low">Menor BST</option></select></Field>
    </div>
    <div className="switches">
      <Check checked={monotype} onChange={v=>{setMonotype(v);setPage(0);if(v)setSecondary('');}}>Monotipo</Check>
      <Check checked={family} onChange={v=>{setFamily(v);setPage(0);}}>Uma por linhagem</Check>
      <Check checked={onlyAllowed} onChange={v=>{setOnlyAllowed(v);setPage(0);}}>Só elegíveis pelas regras</Check>
      {badge!==null&&<Check checked={onlyBefore} onChange={v=>{setOnlyBefore(v);setPage(0);}}>Só disponíveis neste marco</Check>}
    </div>
    <div ref={results} className="table-wrap"><table><thead><tr><th>Pokémon</th><th>Tipos</th><th>BST</th><th>Obtenção</th><th>Time</th></tr></thead>
    <tbody>{all.slice(activePage*30,(activePage+1)*30).map(({p,a,issues})=><tr key={p.id}>
      <td><div className="pokemon-cell"><Sprite pokemon={p}/><div><small className="dex-no">#{String(p.base).padStart(3,'0')}</small><button className="link" onClick={()=>open(p)}>{p.name}</button></div></div></td>
      <td><div className="tags">{p.types.map(t=><TypeIcon key={t} type={t}/>)}</div></td><td className="num">{p.bst}</td>
      <td><span className={`status ${a.kind}`}>{labels[a.kind]}</span><small className="route-note">{a.detail}</small>
        {attackKey&&<small className="attack-hit">{p.learn.filter(e=>matchesSource(e,source)&&normalize(e.name).replace(/[^a-z0-9]/g,'').includes(attackKey)).map(e=>`${e.name} · ${learnLabel(e,cap)}`).join(' / ')}</small>}</td>
      <td><button className="secondary compact" disabled={!!issues.length||run.teams[region].length===6} title={issues.join('. ')} onClick={()=>add(p)} aria-label={`Adicionar ${p.name}`}>Adicionar</button>{issues.length>0&&<small className="route-note">{issues[0]}</small>}</td>
    </tr>)}</tbody></table>
    {!all.length&&<p className="empty">Nenhuma forma encontrada para estes filtros. Amplie a busca ou inclua encontros a conferir.</p>}</div>
    <div className="pagination"><button className="secondary" disabled={!activePage} onClick={()=>goToPage(activePage-1)}>Anterior</button><span>{activePage+1} de {pages}</span><button className="secondary" disabled={activePage+1>=pages} onClick={()=>goToPage(activePage+1)}>Próxima</button></div>
  </section>;
}

function DexDetail({pokemon:p,index,run,region,badge,cap,onClose,add}:{pokemon:Pokemon;index:Index;run:Run;region:Region;badge:number|null;cap:number|null;onClose:()=>void;add:(p:Pokemon)=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{dialog.current?.showModal();},[]);
  const [learn,setLearn]=useState('');
  const [search,setSearch]=useState('');
  const [local,setLocal]=useState<Region>(region);
  const a=availability(p,region,badge,cap,run,index);
  const failures=eligibility(p,run,region,index);
  const encounters=[...new Map(p.encounters.filter(e=>e.region===local).map(e=>[JSON.stringify([e.place,e.method,e.min,e.max,e.season,e.lure,e.horde,e.rarity]),e])).values()];
  const learnset=[...learnByMove(p.learn.filter(m=>matchesSource(m,learn)&&normalize(m.name).replace(/[^a-z0-9]/g,'').includes(normalize(search).replace(/[^a-z0-9]/g,''))))];
  if(learn==='level')learnset.sort(([,a],[,b])=>byLevel(a[0],b[0]));
  return <dialog ref={dialog} onClick={e=>{
    if(e.target!==e.currentTarget)return;
    const box=e.currentTarget.getBoundingClientRect();
    if(e.clientX<box.left||e.clientX>=box.right||e.clientY<box.top||e.clientY>=box.bottom)onClose();
  }} onCancel={e=>{e.preventDefault();onClose();}}><div className="dialog-head"><div className="pokemon-cell"><Sprite pokemon={p} large/><div><p className="eyebrow">#{p.base} · {p.bst} BST</p><h2>{p.name}</h2></div></div><button className="secondary" aria-label="Fechar ficha" onClick={onClose}>Fechar</button></div>
    <div className="tags">{p.types.map(t=><TypeIcon key={t} type={t}/>)}</div>
    <p className="route-note">{a.detail}</p>
    <div className="stats">{Object.entries(p.stats).map(([k,v])=><div key={k}><small>{({hp:'HP',attack:'Ataque',defense:'Defesa',sp_attack:'Atq. esp.',sp_defense:'Def. esp.',speed:'Velocidade'} as Record<string,string>)[k]}</small><strong>{v}</strong></div>)}</div>
    <p><strong>Habilidades</strong> {p.abilities.join(', ')||'A conferir'}</p>
    <h3>Evolução</h3>{p.parents.length>0&&<p>Vem de {p.parents.map(id=>index.pokemon.get(id)?.name).filter(Boolean).join(', ')}.</p>}
    {p.evolves.length?<ul>{p.evolves.map(e=><li key={e.id}>{e.name} · {evolutionLabel(e)}</li>)}</ul>:<p>Sem evolução disponível para esta forma.</p>}
    <h3>Encontros</h3><Field label="Região"><select value={local} onChange={e=>setLocal(e.target.value as Region)}>{regions.map(r=><option key={r}>{r}</option>)}</select></Field>
    <div className="inner-list">{encounters.length?encounters.map((e,i)=><div key={i}><strong>{e.place}</strong><small>{[e.method,e.min===null?null:`nv. ${e.min}${e.max&&e.max!==e.min?`–${e.max}`:''}`,e.season==='Any'?null:e.season,e.lure?'Lure':null,e.horde?'Horda':null,access(e)?.requirement,[...new Set(e.rarity.filter(r=>r&&r!=='--'))].join(' / ')].filter(Boolean).join(' · ')}</small></div>):<p>Sem encontro direto documentado nesta região. Confira as pré-evoluções ou outras regiões.</p>}</div>
    <h3>Learnset</h3>
    <div className="moves-grid">
      <Field label="Buscar golpe"><input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Nome do golpe"/></Field>
      <Field label="Aprendizado"><select value={learn} onChange={e=>setLearn(e.target.value)}><option value="">Todos</option>{learningMethods.map(m=><option key={m.value} value={m.value}>{m.label}</option>)}</select></Field>
    </div>
    <div className="inner-list learn-list" key={learn+search}>
    {!learnset.length&&<p className="empty">Nenhum golpe encontrado para estes filtros.</p>}
    {learnset.map(([id,entries])=>{
      const move=index.moves.get(id);
      return <div key={id}><div className="learnset-move"><strong>{move?.name??entries[0].name}</strong>{move&&<><span className="move-icons"><TypeIcon type={move.type}/><CategoryIcon category={move.category}/></span><MoveFacts move={move}/></>}</div>
        <span className="learn-badges">{entries.map(e=><small key={e.type+'-'+e.level}>{learnLabel(e,cap)}</small>)}</span>
        {move?.description&&<p className="effect-description">{move.description}</p>}
      </div>;
    })}</div>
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

function Battles({data,region,onCalc}:{data:Catalog;region:Region;onCalc:(battle:Battle)=>void}){
  const [kind,setKind]=useState('all');
  const [query,setQuery]=useState('');
  const [gymNumber,setGymNumber]=useState('');
  const leaders=new Map(data.battles.filter(b=>b.region===region&&b.gym!==null).map(b=>[b.gym,b.gym===1&&region==='Unova'?'Striaton':b.name]));
  const matches=data.battles.filter(b=>(b.region===region||b.id==='red-0')&&(
    kind==='all'||kind==='gym'&&b.gym!==null||kind==='league'&&!!b.league||
    kind==='gym-trainer'&&b.kind==='gym-trainer'&&(!gymNumber||b.gymTrainer===+gymNumber)||
    kind==='boss'&&(b.kind==='boss'||b.id==='n'||b.gym===null&&!b.kind&&!b.league)||
    kind==='required'&&(b.kind==='required'||b.kind==='gym-trainer'&&b.passage==='required')||
    kind==='rival'&&b.kind==='rival'));
  const groups=new Map<string,Battle[]>();
  for(const battle of matches){
    const key=battle.group??(battle.gym===null?battle.id:`${battle.region}-${battle.gym}`);
    const list=groups.get(key)??[];
    list.push(battle);
    groups.set(key,list);
  }
  const term=normalize(query.trim());
  const visible=[...groups].flatMap(([key,battles])=>{
    const match=term?battles.find(b=>normalize([b.name,b.detail,b.variant,...b.party.map(f=>f.name)].join(' ')).includes(term)):battles[0];
    return match?[{key,battles,match}]:[];
  });
  const reviewed=data.battlesReviewedOn?.split('-').reverse().join('/');
  return <section className="section"><div className="section-head battle-section-head"><div><p className="eyebrow">Campanha</p><h2>Combates em {region}</h2>
    {reviewed&&<p className="subtext">Última revisão de fichas em {reviewed}.</p>}</div><div className="battle-filters">
    <Field label="Buscar luta"><input type="search" value={query} placeholder="Treinador, local ou Pokémon" onChange={e=>setQuery(e.target.value)}/></Field>
    <Field label="Mostrar"><select value={kind} onChange={e=>setKind(e.target.value)}><option value="all">Todos</option><option value="gym">Líderes de ginásio</option><option value="gym-trainer">Treinadores de ginásio</option><option value="league">Liga Pokémon</option><option value="boss">Chefes e Red</option><option value="rival">Rivais</option><option value="required">NPCs obrigatórios</option></select></Field>
    {kind==='gym-trainer'&&<Field label="Ginásio"><select aria-label="Ginásio" value={gymNumber} onChange={e=>setGymNumber(e.target.value)}><option value="">Todos</option>{[...leaders].map(([number,name])=><option key={number} value={number??undefined}>{name}</option>)}</select></Field>}
  </div></div>
    <div className="battle-summary"><small role="status">{visible.length} {visible.length===1?'confronto':'confrontos'} · {visible.filter(v=>v.match.party.length).length} com equipe para simular</small>
      {(kind!=='all'||query)&&<button className="secondary compact" onClick={()=>{setKind('all');setGymNumber('');setQuery('');}}>Limpar filtros</button>}
    </div>
    <div className="battles-grid">{visible.map(({key,battles,match})=><BattleCard key={key+':'+match.id} initial={match.id} {...{battles,data,onCalc}}/>)}</div>
    {!visible.length&&<p className="empty">{kind==='gym-trainer'&&!term&&region==='Johto'&&gymNumber==='6'?'O ginásio de Jasmine tem apenas a luta contra a líder.':
      kind==='gym-trainer'&&!term&&region==='Sinnoh'&&gymNumber==='3'?'O quebra-cabeça de Fantina permite chegar à líder sem lutar contra os treinadores.':
      'Nenhuma luta encontrada.'}</p>}
  </section>;
}

function BattleCard({battles,data,onCalc,initial}:{battles:Battle[];data:Catalog;onCalc:(battle:Battle)=>void;initial:string}){
  const [selected,setSelected]=useState(initial);
  const battle=battles.find(b=>b.id===selected)??battles[0];
  const striaton=battle.region==='Unova'&&battle.gym===1;
  const name=striaton?'Striaton':battle.name;
  const kind=battle.gym!==null?`Ginásio ${battle.gym}`:battle.league==='champion'?'Campeão':battle.league==='elite-four'?'Elite Four':
    battle.kind==='rival'?'Rival':battle.kind==='gym-trainer'?`Treinador · Ginásio ${battle.gymTrainer}`:battle.kind==='required'?'NPC obrigatório':'Luta da história';
  const passage=battle.kind!=='gym-trainer'?'':battle.passage==='required'?'Obrigatório':battle.passage==='choice'?'Uma das rotas':
    battle.passage==='avoidable'?'Evitável':'Obrigatoriedade a confirmar';
  const variantLabel=striaton?'Líder de Striaton':battle.variantBy==='route'?'Ordem da campanha':battle.variantBy==='trainer'?'Equipe documentada no andar':
    battle.variant?'Inicial do jogador':'Variante da luta';
  return <article className="panel battle-card" aria-label={name}>
    <p className="eyebrow">{kind}{battle.phase==='optional'?' · Opcional':battle.phase==='postgame'?' · Pós-Liga':''}</p><h3>{name}</h3><p>{battle.detail}</p>
    {passage&&<p className="subtext">{passage}</p>}
    {battles.length>1&&<Field label={variantLabel}><select value={battle.id} onChange={e=>setSelected(e.target.value)}>
      {battles.map(b=><option key={b.id} value={b.id}>{b.variant??b.name}</option>)}
    </select></Field>}
    {battle.party.length>0&&<ul className="fighters">{battle.party.map((f,i)=>{
      const p=data.pokemon.find(p=>p.name.toLowerCase()===f.name.toLowerCase());
      const equipment=[f.ability,f.item].filter(Boolean).join(' · ');
      return <li key={i}><div className="pokemon-cell">{p&&<Sprite pokemon={p}/>}<div><strong>{f.name}</strong><small>Nível {f.level}{f.moves.length?` · ${f.moves.join(', ')}`:''}</small>{equipment&&<small>{equipment}</small>}</div></div></li>;
    })}</ul>}
    {!battle.party.length&&<p className="subtext">Equipe da primeira luta a confirmar.</p>}
    {battle.party.length>0&&battle.party.some(f=>f.moves.length<1)&&<p className="subtext">Há golpes da equipe a confirmar.</p>}
    {battle.note&&<p className="warning">{battle.note}</p>}
    <div className="battle-card-actions">
      {battle.party.length>0&&<button type="button" onClick={()=>onCalc(battle)}>Simular luta</button>}
      {battle.source&&<a href={battle.source} target="_blank" rel="noreferrer">Fonte da luta</a>}
      {battle.guide&&<a href={battle.guide} target="_blank" rel="noreferrer">Guia do percurso</a>}
    </div>
  </article>;
}

createRoot(document.getElementById('root')!).render(<App/>);
if(import.meta.env.PROD&&'serviceWorker' in navigator) window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
