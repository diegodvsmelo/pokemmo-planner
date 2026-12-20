export const regions = ['Kanto','Johto','Hoenn','Sinnoh','Unova'] as const;
export type Region = typeof regions[number];
export const statKeys = ['hp','attack','defense','sp_attack','sp_defense','speed'] as const;
export type StatKey = typeof statKeys[number];
export type Stats = Record<StatKey,number>;
export type Evolution = {id:number; name:string; type:string; val:number; item_name?:string};
export type Encounter = {region:Region; area:string; place:string; method:string; min:number|null; max:number|null; season:string; rarity:string[]; horde:boolean; lure:boolean};
export type Learn = {id:number; name:string; type:string; level?:number};
export type Pokemon = {id:number; base:number; family:number; name:string; types:string[]; stats:Stats; bst:number; dex:Region[]; abilities:string[]; defaultAbility?:string; hiddenAbility?:string; parents:number[]; evolves:Evolution[]; encounters:Encounter[]; learn:Learn[]; battleOnly?:boolean; unavailable?:boolean};
export type Move = {id:number; name:string; type:string; category:string; power:number; accuracy:number; priority:number; fixed:boolean; description?:string};
export type HeldItem = {id:number; name:string; category:'Equipamento'|'Berry'|'Gem'; description:string};
export type Fighter = {name:string; level:number; moves:string[]; ability?:string|null; item?:string|null};
export type Battle = {
  id:string; name:string; region:Region; gym:number|null; detail:string; party:Fighter[]; source:string; note?:string;
  kind?:'rival'|'required'|'boss'|'gym-trainer'; group?:string; variant?:string; variantBy?:'route'|'trainer'; phase?:'optional'|'postgame';
  gymTrainer?:number; passage?:'required'|'choice'|'avoidable'; league?:'elite-four'|'champion'; guide?:string;
};
export type Catalog = {schema:1; version:string; checkedAt:string; pokemon:Pokemon[]; moves:Move[]; battles:Battle[]; heldItems?:HeldItem[]; battlesReviewedOn?:string};
export type Entry = {uid:string; id:number; origin?:Region; level?:number; moves:number[]; position?:number; ability?:string; item?:string};
export type Rules = {individual:boolean; max:number; wholeFamily:boolean; budget:boolean; total:number; unevolved:boolean; repeat:'allow'|'species'|'family'; outsideDex:boolean; transfer:boolean; market:boolean};
export type Run = {schema:1; order:Region[]; rules:Rules; teams:Record<Region,Entry[]>; red:string[]; redBudget:number; redBudgetCustom?:boolean};
export type SaveSlot = Region|'Red';
export type TeamSave = {id:string;name:string}&(
  {slot:Region;entries:Entry[]}|{slot:'Red';picks:string[];budget?:number}
);
export type SaveBook = {active?:string;run:Run;extras:TeamSave[]};
