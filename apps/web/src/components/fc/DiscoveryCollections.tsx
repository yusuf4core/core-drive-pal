import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { LayoutGrid, List } from "lucide-react";
import { Sheet } from "./ui";
import { EXERCISE_COLLECTIONS, FOOD_COLLECTIONS, collectionExercises, collectionFoods, type Collection } from "@4core/core/discovery";
import { nutrientsForItem } from "@/lib/fc/foods";
import { useDemo } from "@/lib/fc/store";

function CollectionArt({ id, title }: { id: string; title: string }) {
  return (
    <svg className="fc-food-art" viewBox="0 0 240 120" role="img" aria-label={`${title} illustration`}>
      {id === "no-equipment" && (
        <>
          <rect className="fc-art-plate" x="34" y="88" width="172" height="14" rx="7" />
          <circle className="fc-art-food" cx="120" cy="30" r="13" />
          <path className="fc-art-line" d="M84 56h72M120 44v28M104 88l16-16 16 16" strokeWidth="4" />
        </>
      )}
      {id === "20min" && (
        <>
          <circle className="fc-art-plate" cx="120" cy="64" r="38" />
          <path className="fc-art-food" d="M120 26a38 38 0 0 1 33 19l-33 19Z" />
          <path className="fc-art-line" d="M106 16h28M120 16v10M120 64V42M120 64l18 10" strokeWidth="3" />
        </>
      )}
      {id === "glutes" && (
        <>
          <rect className="fc-art-plate" x="48" y="60" width="144" height="10" rx="5" />
          <rect className="fc-art-food" x="58" y="34" width="18" height="62" rx="7" />
          <rect className="fc-art-food" x="164" y="34" width="18" height="62" rx="7" />
          <rect className="fc-art-plate" x="92" y="76" width="56" height="22" rx="10" />
          <path className="fc-art-line" d="M102 60c6-14 30-14 36 0" strokeWidth="3" />
        </>
      )}
      {id === "dumbbells" && (
        <>
          <rect className="fc-art-plate" x="52" y="42" width="76" height="10" rx="5" />
          <rect className="fc-art-food" x="44" y="26" width="16" height="42" rx="6" />
          <rect className="fc-art-food" x="120" y="26" width="16" height="42" rx="6" />
          <rect className="fc-art-plate" x="112" y="74" width="76" height="10" rx="5" />
          <rect className="fc-art-food" x="104" y="58" width="16" height="42" rx="6" />
          <rect className="fc-art-food" x="180" y="58" width="16" height="42" rx="6" />
        </>
      )}
      {id === "recovery" && (
        <>
          <rect className="fc-art-food" x="44" y="46" width="110" height="36" rx="18" />
          <ellipse className="fc-art-plate" cx="154" cy="64" rx="12" ry="18" />
          <circle className="fc-art-plate" cx="192" cy="72" r="14" />
          <path className="fc-art-line" d="M62 64h70" strokeWidth="3" />
        </>
      )}
      {id === "protein" && (
        <>
          <rect className="fc-art-plate" x="82" y="24" width="76" height="78" rx="18" />
          <rect className="fc-art-food" x="96" y="46" width="48" height="34" rx="10" />
          <path className="fc-art-line" d="M94 24v-8h52v8M112 63h16M120 55v16" strokeWidth="3" />
        </>
      )}
      {id === "before" && (
        <>
          <path className="fc-art-plate" d="M58 66h124a54 44 0 0 1-124 0Z" />
          <circle className="fc-art-food" cx="96" cy="54" r="14" />
          <circle className="fc-art-food" cx="128" cy="48" r="16" />
          <path className="fc-art-line" d="M150 32l12 24" strokeWidth="3" />
        </>
      )}
      {id === "after" && (
        <>
          <circle className="fc-art-plate" cx="96" cy="64" r="36" />
          <ellipse className="fc-art-food" cx="88" cy="58" rx="16" ry="12" />
          <ellipse className="fc-art-food" cx="110" cy="72" rx="13" ry="10" />
          <rect className="fc-art-plate" x="150" y="30" width="38" height="66" rx="12" />
          <path className="fc-art-line" d="M158 52h22M158 66h22" strokeWidth="3" />
        </>
      )}
      {id === "under400" && (
        <>
          <circle className="fc-art-plate" cx="120" cy="64" r="38" />
          <circle className="fc-art-food" cx="120" cy="64" r="22" />
          <path className="fc-art-line" d="M52 30v68M46 30v22h12V30M188 30v68" strokeWidth="3" />
        </>
      )}
      {id === "halal" && (
        <>
          <path className="fc-art-food" d="M74 64c24-28 68-28 92 0-24 28-68 28-92 0Z" />
          <path className="fc-art-plate" d="M166 64l24-18v36Z" />
          <circle className="fc-art-plate" cx="102" cy="58" r="5" />
        </>
      )}
      {id === "vegetarian" && (
        <>
          <path className="fc-art-food" d="M78 88c0-42 36-62 84-62 0 44-24 66-66 66Z" />
          <path className="fc-art-line" d="M78 88c24-22 50-38 74-52" strokeWidth="3" />
        </>
      )}
    </svg>
  );
}

export function DiscoveryCollections({ kind }: { kind: "exercise" | "food" }) {
 const [selected,setSelected]=useState<Collection|null>(null),[grid,setGrid]=useState(true);const s=useDemo(),nav=useNavigate();
 const collections=kind==="exercise"?EXERCISE_COLLECTIONS:FOOD_COLLECTIONS;
 return <section className="fc-discovery"><header><h3>Find your focus</h3><div className="fc-view-toggle"><Button variant="ghost" size="icon" aria-label="Grid view" aria-pressed={grid} onClick={()=>setGrid(true)}><LayoutGrid size={20}/></Button><Button variant="ghost" size="icon" aria-label="List view" aria-pressed={!grid} onClick={()=>setGrid(false)}><List size={20}/></Button></div></header><div className={grid?"fc-collection-grid":"fc-collection-list"}>{collections.map(c=><Button key={c.id} variant="ghost" className="fc-collection-card" onClick={()=>setSelected(c)}><CollectionArt id={c.id} title={c.title} /><span><strong>{c.title}</strong><small>{c.detail}</small></span><span aria-hidden>›</span></Button>)}</div><Sheet open={!!selected} onClose={()=>setSelected(null)} title={selected?.title??"Collection"}>{selected&&<><p className="fc-muted">{selected.detail}</p>{kind==="exercise"?<><Button className="fc-btn" onClick={()=>{setSelected(null);void nav({to:"/workout/$dayId",params:{dayId:`discovery-${selected.id}`}});}}>Start session</Button><div className="fc-grouped-list">{collectionExercises(selected.id).map(ex=><Link key={ex.id} className="fc-row-btn" to="/exercise/$id" params={{id:ex.id}}><span>{ex.name}</span><span aria-hidden>›</span></Link>)}</div></>:<div className="fc-grouped-list">{collectionFoods(selected.id).map(food=><Button key={food.id} variant="ghost" className="fc-row-btn" onClick={()=>{s.logFood({kind:"food",name:food.name,servingLabel:food.servingLabel,qty:1,meal:selected.id==="before"?"before-training":selected.id==="after"?"after-training":"snacks",nutrients:nutrientsForItem(food,"serving",1),source:"search"},food);setSelected(null);}}><span><strong>{food.name}</strong><small className="fc-search-detail">{nutrientsForItem(food,"serving",1).kcal} kcal · {Math.round(nutrientsForItem(food,"serving",1).protein)} g protein</small></span><span>Log</span></Button>)}</div>}</>}</Sheet></section>;
}