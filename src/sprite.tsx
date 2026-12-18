import {useState} from 'react';
import type {Pokemon} from './types';

const source='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white';
const forms:Record<number,number>={653:10004,654:10005,656:10007,657:10008,658:10009,659:10010,660:10011,661:10012,665:10016};

export function battleSprite(pokemon:Pick<Pokemon,'id'|'base'>){
  return `${source}/${forms[pokemon.id]??pokemon.base}.png`;
}

export function Sprite({pokemon,large=false}:{pokemon:Pick<Pokemon,'id'|'base'>;large?:boolean}){
  // The adjacent species name is already announced by assistive technology.
  const src=battleSprite(pokemon);
  const [failed,setFailed]=useState('');
  const size=large?78:42;
  return src!==failed
    ? <img className="pokemon-sprite" src={src} width={size} height={size} loading={large?'eager':'lazy'} decoding="async" alt="" onError={()=>setFailed(src)}/>
    : <span className="sprite-fallback" aria-hidden="true" style={{width:size,height:size}}>#{pokemon.base}</span>;
}
