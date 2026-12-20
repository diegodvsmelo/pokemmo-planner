import {describe,expect,it} from 'vitest';
import catalogFile from '../public/data/catalog.json';
import {initialRun,indexCatalog,eligibility,redIssues,total,access,capFor,availability,teamAbility,validateRun} from './planner';
import {damage,defaultBuild,effectiveness,finalStat,itemName,matchup} from './damage';
import {coverage} from './team-builder';
import {teamSlots} from './planner';
import {battleSprite} from './sprite';
import {byLevel,filterSources,learnByMove,learnLabel,learningMethod,learningMethods,matchesSource} from './learning';
import {compareTypes,groupCounts} from './move-picker';
import type {Catalog,Run} from './types';

const catalog=catalogFile as Catalog;
const dex=indexCatalog(catalog);
const p=(id:number)=>dex.pokemon.get(id)!;
const fresh=()=>structuredClone(initialRun);

describe('aprendizado',()=>{
  it('combina métodos sem eliminar uma TM quando o nível excede o limite',()=>{
    const entries=learnByMove(p(1).learn).get(133)!;
    expect(filterSources(entries,[])).toEqual(entries);
    expect(filterSources(entries,['level','tutor'],12)).toEqual([]);
    expect(filterSources(entries,['level','machine'],12).map(e=>e.type)).toEqual(['TM??']);
    expect(filterSources(entries,['level','machine'],40)).toEqual(entries);
  });
  it('oferece quatro filtros e ordena cada golpe pelo primeiro nível conhecido',()=>{
    expect(learningMethods.map(m=>m.value)).toEqual(['level','machine','breed','tutor']);
    const level=(id:number,name:string,level:number)=>({id,name,type:'level',level});
    const groups=learnByMove([level(1,'Z',20),level(2,'A',10),level(1,'Z',2),level(3,'B',10)]);
    expect([...groups.values()].map(s=>s[0]).sort(byLevel).map(m=>m.name)).toEqual(['Z','A','B']);
  });
  it('prioriza os tipos mais frequentes e desempata pelo nome em português',()=>{
    const types=['FIRE','GRASS','WATER','GRASS'];
    const counts=groupCounts(types.map(type=>({type})));
    expect([...counts.keys()].sort((a,b)=>compareTypes(a,b,counts))).toEqual(['GRASS','WATER','FIRE']);
  });
  it('normaliza métodos do catálogo sem perder os casos especiais',()=>{
    expect(['TM??','TM01','HM','HM03','EGG','EGG & ITEM','TUTOR','EVOLVE','PREVO','SPECIAL'].map(learningMethod))
      .toEqual(['machine','machine','machine','machine','breed','breed','tutor','evolve','prevo','special']);
    const volt=p(25).learn.find(e=>e.id===344)!;
    expect(matchesSource(volt,'breed')).toBe(true);
    expect(learnLabel(volt)).toBe('Criação com item');
  });
  it('mantém os métodos de um mesmo golpe sem aplicar o limite de nível à TM',()=>{
    const entries=learnByMove(p(1).learn).get(133)!;
    expect(entries.filter(e=>matchesSource(e,'level',39))).toHaveLength(0);
    expect(entries.filter(e=>matchesSource(e,'level',40))).toHaveLength(1);
    expect(entries.filter(e=>matchesSource(e,'machine'))).toHaveLength(1);
    expect(entries.some(e=>matchesSource(e,'breed'))).toBe(false);
  });
});

describe('lutas de campanha',()=>{
  it('carrega as equipes da wiki sem promover todo treinador a obrigatório',()=>{
    for(const [city,count] of [['viridian',8],['driftveil',5],['mistralton',5],['opelucid',8]] as const){
      const trainers=catalog.battles.filter(b=>b.id.startsWith(`gym-trainer-${city}-`));
      expect(trainers).toHaveLength(count);
      expect(trainers.every(b=>b.party.length&&b.gym===null&&b.source.includes('pokemmo.shoutwiki.com'))).toBe(true);
    }
    expect(catalog.battles.find(b=>b.name==='Veteran Kim')?.party.map(p=>[p.name,p.level])).toEqual([['Fraxure',40],['Fraxure',41]]);
  });
  it('carrega rivais e NPCs obrigatórios nas cinco regiões sem duplicar identificadores',()=>{
    const battles=catalog.battles;
    expect(new Set(battles.map(battle=>battle.id)).size).toBe(battles.length);
    for(const region of initialRun.order){
      expect(battles.some(battle=>battle.region===region&&battle.kind==='rival')).toBe(true);
      expect(battles.some(battle=>battle.region===region&&battle.kind==='required')).toBe(true);
    }
    expect(battles.find(battle=>battle.id==='viridian-forest-sammy')?.kind).toBe('required');
    expect(battles.find(battle=>battle.id==='silph-card-key-rocket')?.detail).toContain('Silph Co.');
  });
  it('mantém as variantes por inicial nas lutas das cinco regiões',()=>{
    for(const [group,starters] of [
      ['gary-1',['Bulbasaur','Charmander','Squirtle']],['barry-1',['Chimchar','Piplup','Turtwig']],
      ['silver-1',['Chikorita','Cyndaquil','Totodile']],['brendan-may-1',['Mudkip','Torchic','Treecko']],
      ['bianca-1',['Oshawott','Snivy','Tepig']],['cheren-1',['Oshawott','Snivy','Tepig']],
    ] as const){
      const variants=catalog.battles.filter(battle=>battle.group===group);
      expect(variants.map(battle=>battle.variant).sort()).toEqual(starters);
      expect(variants.every(battle=>battle.party.length===1&&battle.party[0].level===5)).toBe(true);
    }
    expect(catalog.battles.filter(battle=>battle.group==='gary-8').every(battle=>battle.league==='champion'&&battle.party.length===6)).toBe(true);
  });
  it('mantém o cap do líder separado dos treinadores do ginásio e aplica a variante de Johto',()=>{
    const mandatory=catalog.battles.filter(battle=>battle.region==='Unova'&&battle.gymTrainer===1);
    expect(mandatory.map(battle=>[battle.name,battle.passage,battle.gym])).toEqual([
      ['Waiter Maxwell','required',null],['Waiter Tia','required',null],
    ]);
    expect(capFor(catalog,'Unova',0)).toBe(12);
    expect(capFor(catalog,'Johto',4,'chuck-0')).toBe(34);
    expect(capFor(catalog,'Johto',4,'chuck-after-lake-of-rage')).toBe(37);
  });
  it('confere espécies e níveis das equipes carregáveis, incluindo formas e Nidoran',()=>{
    const available=new Set(catalog.pokemon.map(pokemon=>pokemon.name));
    for(const battle of catalog.battles)for(const fighter of battle.party){
      expect(available.has(fighter.name),`${battle.id} · ${fighter.name}`).toBe(true);
      expect(fighter.level).toBeGreaterThanOrEqual(1);
      expect(fighter.level).toBeLessThanOrEqual(100);
    }
    const giratina=catalog.battles.find(battle=>battle.id==='giratina');
    expect(giratina?.party[0]?.name).toBe('Giratina (Origin Form)');
    expect(catalog.battles.find(battle=>battle.id==='viridian-forest-sammy')?.party[0]).toMatchObject({name:'Weedle',level:9});
  });
  it('mantém os adversários da primeira Liga de Johto separados dos de Kanto',()=>{
    const ace=(id:string)=>Math.max(...(catalog.battles.find(battle=>battle.id===id)?.party.map(fighter=>fighter.level)??[]));
    expect(['koga','bruno','lance'].map(name=>ace(`league-johto-${name}`))).toEqual([49,49,51]);
    expect(ace('league-kanto-lance')).toBe(56);
    const wally=catalog.battles.find(battle=>battle.id==='wally-3');
    expect(wally?.phase).toBe('postgame');
    expect(wally?.party.map(fighter=>fighter.level)).toEqual([53,53,53,54,54,55]);
  });
  it('mantém as duas equipes conhecidas por andar da Silph Co. com a ressalva do guarda',()=>{
    const cardKey=catalog.battles.filter(battle=>battle.group==='silph-card-key-rocket');
    expect(cardKey.map(battle=>battle.party.map(fighter=>`${fighter.name} ${fighter.level}`))).toEqual([['Hypno 33'],['Arbok 33']]);
    expect(cardKey.every(battle=>battle.variantBy==='trainer'&&battle.note?.includes('passagem'))).toBe(true);
  });
});

describe('slots e cobertura defensiva',()=>{
  it('mantém vagas vazias e posiciona membros gravados na versão anterior',()=>{
    const older={uid:'antigo',id:1,level:12,origin:'Kanto' as const,moves:[]};
    const later={...older,uid:'novo',id:7,position:4};
    expect(teamSlots([older,later]).map(e=>e?.uid)).toEqual(['antigo',undefined,undefined,undefined,'novo',undefined]);
    expect(teamSlots([later])[4]?.uid).toBe('novo');
  });
  it('prefere a habilidade normal e preserva uma habilidade oculta escolhida',()=>{
    expect(p(1).hiddenAbility).toBe('Chlorophyll');
    expect(teamAbility(p(1))).toBe('Overgrow');
    expect(teamAbility(p(1),'Chlorophyll')).toBe('Chlorophyll');
    expect(teamAbility(p(1),'Levitate')).toBe('Overgrow');
    expect(teamAbility(p(479))).toBe('Levitate');
  });
  it('separa imunidades, resistências e fraquezas e ignora vagas vazias',()=>{
    expect(coverage('GROUND',[p(81),p(12),p(69),undefined],['Levitate',undefined,undefined]))
      .toEqual({factors:[0,0,1,undefined],immune:2,resist:0,weak:0,balance:2});
    expect(coverage('FIRE',[p(1),p(7),p(74),undefined]))
      .toEqual({factors:[2,0.5,0.5,undefined],immune:0,resist:2,weak:1,balance:1});
    expect(coverage('FIRE',[p(1)]).balance).toBe(-1);
  });
  it('calcula imunidade por habilidade, quebra de imunidade e exceções do tipo',()=>{
    expect(matchup('ELECTRIC',p(74).types).multiplier).toBe(0);
    expect(matchup('GRASS',p(74).types).multiplier).toBe(4);
    expect(matchup('WATER',p(170).types,'Water Absorb').multiplier).toBe(0);
    expect(matchup('GROUND',p(81).types,'Levitate','Mold Breaker').multiplier).toBe(4);
    expect(matchup('FIRE',p(143).types,'Thick Fat').multiplier).toBe(0.5);
    expect(matchup('WATER',p(230).types).multiplier).toBe(0.25);
    expect(matchup('FIGHTING',p(94).types,undefined,'Scrappy').multiplier).toBe(0.5);
  });
});

describe('planejamento da campanha',()=>{
  it('mantém na base nacional as espécies sem obtenção e impede adicioná-las ao time',()=>{
    expect(new Set(catalog.pokemon.map(pokemon=>pokemon.base)).size).toBeGreaterThanOrEqual(649);
    const unavailable={...p(1),unavailable:true};
    expect(eligibility(unavailable,fresh(),'Kanto',dex)).toContain('Sem obtenção registrada na base');
    expect(availability(unavailable,'Kanto',null,null,fresh(),dex).kind).toBe('unavailable');
  });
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
    expect(capFor(catalog,'Kanto',null)).toBeNull();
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
    expect(availability(p(8),'Kanto',null,null,run,dex)).toMatchObject({kind:'local',level:16});
    expect(availability(p(19),'Johto',0,14,run,dex,e=>e.region==='Kanto').kind).toBe('transfer');
    run.order=['Johto','Kanto','Hoenn','Sinnoh','Unova'];
    expect(availability(p(19),'Johto',0,14,run,dex,e=>e.region==='Kanto').kind).not.toBe('transfer');
  });
  it('faz o arquivo da run voltar ao mesmo estado, inclusive slots vazios de golpes',()=>{
    const run:Run=fresh();
    run.teams.Kanto=[{uid:'p',id:25,origin:'Kanto',level:10,moves:[0,33]}];
    run.teams.Johto=[{uid:'q',id:163,moves:[],item:'Oran Berry'}];
    expect(itemName('Assault Vest')).toBe('Assault Gear');
    expect(validateRun(JSON.parse(JSON.stringify(run)),dex)).toEqual(run);
    run.teams.Johto=run.teams.Kanto;
    expect(()=>validateRun(run,dex)).toThrow();
  });
});

describe('calculadora',()=>{
  it('exibe a mecânica do PokeMMO para Chople Berry, Hidden Power e Knock Off',()=>{
    const chople=catalog.heldItems?.find(item=>item.name==='Chople Berry');
    expect(chople?.category).toBe('Berry');
    expect(chople?.description).toMatch(/superefetivo.*Lutador.*metade/);
    expect(chople?.description).not.toContain('Ripen');
    expect(dex.moves.get(237)?.description).toContain('potência fixa de 60');
    const move=dex.moves.get(282)!;
    const build=defaultBuild(50);
    const context={weather:'none',critical:false,screen:false,spread:false};
    expect(move.power).toBe(20);
    expect(damage(p(19),build,p(74),{...build,item:'Leftovers'},move,context).max)
      .toBe(damage(p(19),build,p(74),build,move,context).max);
  });
  it('consome Chople no primeiro acerto e calcula o segundo com dano integral',()=>{
    const attacker=p(66);
    const defender=p(133);
    const move=dex.moves.get(24)!;
    const build=defaultBuild(35);
    const context={weather:'none',critical:false,screen:false,spread:false};
    const normal=damage(attacker,build,defender,build,move,context);
    const held={...build,item:'chople berry'};
    const first=damage(attacker,build,defender,held,move,context);
    expect(first.type).toBe(2);
    expect(first.activatedBerry).toEqual({name:'Chople Berry',nextMin:normal.min,nextMax:normal.max});
    expect(first.min).toBe(Math.floor(normal.min/2));
    expect(first.max).toBe(Math.floor(normal.max/2));
    const hp=first.min+normal.min;
    expect(hp).toBeGreaterThan(2*first.max);
    expect(damage(attacker,build,defender,held,move,{...context,currentHp:hp}).two).toBe(100);
  });
  it('usa o tipo efetivo do golpe e respeita Chilan, imunidades e bloqueios ao consumo',()=>{
    const build=defaultBuild(50);
    const context={weather:'none',critical:false,screen:false,spread:false};
    const fighting=dex.moves.get(2)!;
    const chople={...build,item:'Chople Berry'};
    const chilan={...build,item:'Chilan Berry'};
    const tackle=dex.moves.get(33)!;
    expect(damage(p(66),build,p(1),chople,fighting,context).activatedBerry).toBeUndefined();
    expect(damage(p(66),build,p(92),chople,fighting,context).max).toBe(0);
    expect(damage(p(19),build,p(74),chilan,tackle,context).activatedBerry?.name).toBe('Chilan Berry');
    expect(damage(p(19),build,p(92),chilan,tackle,context).activatedBerry).toBeUndefined();
    expect(damage(p(19),build,p(133),chilan,dex.moves.get(162)!,context).activatedBerry).toBeUndefined();
    expect(damage(p(19),build,p(133),chilan,dex.moves.get(165)!,context).activatedBerry).toBeUndefined();
    expect(damage(p(66),{...build,ability:'Unnerve'},p(133),chople,fighting,context).notes)
      .toContain('Unnerve impede o consumo de Chople Berry.');
    expect(damage(p(66),build,p(133),{...chople,ability:'Klutz'},fighting,context).activatedBerry).toBeUndefined();
    expect(damage(p(25),build,p(1),{...build,item:'Occa Berry',ability:'Thick Fat'},dex.moves.get(311)!,{...context,weather:'sun'}).activatedBerry?.name)
      .toBe('Occa Berry');
  });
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
