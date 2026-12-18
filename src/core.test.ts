import {describe,expect,it} from 'vitest';
import catalogFile from '../public/data/catalog.json';
import {initialRun,indexCatalog,eligibility,redIssues,total,access,capFor,availability,validateRun} from './planner';
import {damage,defaultBuild,effectiveness,finalStat} from './damage';
import {battleSprite} from './sprite';
import type {Catalog,Run} from './types';

const catalog=catalogFile as Catalog;
const dex=indexCatalog(catalog);
const p=(id:number)=>dex.pokemon.get(id)!;
const fresh=()=>structuredClone(initialRun);

describe('planejamento da campanha',()=>{
  it('distingue corte inclusivo por forma de corte pela linhagem',()=>{
    const run=fresh();
    expect(eligibility(p(286),run,'Hoenn',dex)).toEqual([]);
    expect(eligibility(p(356),run,'Hoenn',dex)).toEqual([]);
    run.rules.wholeFamily=true;
    expect(eligibility(p(356),run,'Hoenn',dex)).toContain('Uma forma final da linhagem excede o teto');
    expect(eligibility(p(286),run,'Hoenn',dex)).toEqual([]);
  });
  it('combina orçamento, regra de evolução e bloqueio por linhagem',()=>{
    const run=fresh();
    run.rules.budget=true;
    run.rules.total=390;
    run.rules.unevolved=true;
    run.teams.Kanto=[{uid:'z',id:41,origin:'Kanto',level:7,moves:[]}];
    expect(eligibility(p(42),run,'Kanto',dex)).toContain('Linhagem já escolhida');
    expect(eligibility(p(42),run,'Kanto',dex)).toContain('Ultrapassa o orçamento regional');
    expect(eligibility(p(12),run,'Kanto',dex)).toContain('Esta forma não evolui no PokeMMO');
  });
  it('conta o Red pelo time planejado, com seis e distribuição 2–1–1–1–1',()=>{
    const run=fresh();
    run.rules.repeat='allow';
    run.rules.budget=true;
    const picks=[12,20,22,25,27,41];
    let i=0;
    for(const region of run.order){
      const size=region==='Kanto'?2:1;
      run.teams[region]=Array.from({length:size},()=>{const id=picks[i++];return {uid:String(id),id,origin:region,level:100,moves:[]};});
    }
    run.red=picks.map(String);
    run.redBudget=total(Object.values(run.teams).flat(),dex);
    expect(redIssues(run,dex)).toEqual([]);
    run.redBudget--;
    expect(redIssues(run,dex)).toContain('O total excede o orçamento do Red.');
    run.red.pop();
    expect(redIssues(run,dex)[0]).toContain('Escolha seis');
  });
  it('audita o estoque de lutas e usa o nível do ás',()=>{
    expect(new Set(catalog.battles.filter(b=>b.gym).map(b=>b.region+':'+b.gym)).size).toBe(40);
    expect(capFor(catalog,'Kanto',0)).toBe(12);
    expect(capFor(catalog,'Johto',2)).toBe(25);
    expect(capFor(catalog,'Unova',1)).toBe(18);
    expect(catalog.battles.find(b=>b.id==='red-0')?.party.length).toBe(6);
  });
  it('aplica HM, acesso pós-Liga e ordem de transferência',()=>{
    const run=fresh();
    const area={region:'Hoenn',area:'Route 118',place:'Route 118',method:'Water',min:10,max:12,season:'Any',rarity:[],horde:false,lure:false} as const;
    const encounter={...area,rarity:[]};
    expect(access(encounter)?.badge).toBe(5);
    expect(access({...encounter,area:'Battle Frontier',place:'Battle Frontier'})?.badge).toBe(9);
    expect(availability(p(19),'Johto',0,14,run,dex,e=>e.region==='Kanto').kind).toBe('transfer');
    run.order=['Johto','Kanto','Hoenn','Sinnoh','Unova'];
    expect(availability(p(19),'Johto',0,14,run,dex,e=>e.region==='Kanto').kind).not.toBe('transfer');
  });
  it('faz o arquivo da run voltar ao mesmo estado, inclusive slots vazios de golpes',()=>{
    const run:Run=fresh();
    run.teams.Kanto=[{uid:'p',id:25,origin:'Kanto',level:10,moves:[0,33]}];
    expect(validateRun(JSON.parse(JSON.stringify(run)),dex)).toEqual(run);
    run.teams.Johto=run.teams.Kanto;
    expect(()=>validateRun(run,dex)).toThrow();
  });
});

describe('calculadora',()=>{
  it('mapeia as formas alternativas para a sprite de batalha correspondente',()=>{
    expect(battleSprite(p(25))).toMatch(/black-white\/25\.png$/);
    expect(battleSprite(p(658))).toMatch(/black-white\/10009\.png$/);
  });
  it('aplica IVs, nature e imunidade de tipo',()=>{
    const build={...defaultBuild(50),nature:'Modest'};
    expect(finalStat(p(25),build,'sp_attack')).toBe(77);
    const move=dex.moves.get(85)!;
    const result=damage(p(25),build,p(74),defaultBuild(50),move,{weather:'none',critical:false,screen:false,spread:false});
    expect(result.max).toBe(0);
    expect(effectiveness('WATER',['ROCK','GROUND'])).toBe(4);
    expect(effectiveness('GHOST',['STEEL','PSYCHIC'])).toBe(1);
    expect(p(25).types).toEqual(['ELECTRIC']);
  });
  it('devolve uma faixa normal e impede OHKO com Sturdy em HP cheio',()=>{
    const a=defaultBuild(50);
    const d=defaultBuild(12);
    const move=dex.moves.get(57)!;
    const c={weather:'none',critical:false,screen:false,spread:false};
    const normal=damage(p(9),a,p(74),d,move,c);
    expect(normal.min).toBeGreaterThan(normal.defHp);
    expect(normal.ohko).toBe(100);
    const sturdy=damage(p(9),a,p(74),{...d,ability:'Sturdy'},move,c);
    expect(sturdy.max).toBe(sturdy.defHp-1);
    expect(sturdy.ohko).toBe(0);
  });
});
