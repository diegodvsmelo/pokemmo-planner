import atlas from './assets/pokemmo-atlas.png';
import {typeLabels} from './damage';

// data/sprites/atlas/main.atlas from the 16 Dec 2026 client (https://pokemmo.com/en/downloads/).
const typeCoordinates:Record<string,[number,number]>={
  NORMAL:[2,4],FIGHTING:[430,277],FLYING:[787,277],POISON:[414,245],GROUND:[516,245],
  ROCK:[414,181],BUG:[465,181],GHOST:[465,165],STEEL:[465,149],UNKNOWN:[771,245],
  FIRE:[536,341],WATER:[893,341],GRASS:[689,325],ELECTRIC:[226,310],PSYCHIC:[583,309],
  ICE:[940,309],DRAGON:[532,293],DARK:[838,293],
};
const categories:Record<string,{label:string;coordinates:[number,number]}>={
  PHYSICAL:{label:'Físico',coordinates:[516,149]},
  SPECIAL:{label:'Especial',coordinates:[873,261]},
  STATUS:{label:'Status',coordinates:[873,245]},
};

function Badge({label,coordinates:[x,y]}:{label:string;coordinates:[number,number]}){
  return <span className="battle-icon" role="img" aria-label={label} title={label} style={{backgroundImage:`url(${atlas})`,backgroundPosition:`-${x}px -${y}px`}}/>;
}

export function TypeIcon({type}:{type:string}){
  return <Badge label={typeLabels[type]??type} coordinates={typeCoordinates[type]??typeCoordinates.UNKNOWN}/>;
}

export function CategoryIcon({category}:{category:string}){
  const badge=categories[category];
  return badge?<Badge {...badge}/>:null;
}
