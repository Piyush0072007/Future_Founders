// Each complete round contains every brief. The first draw never repeats
// the displayed example or the last brief of the previous round.
export function createBriefDraw(count:number,initial=0,random=Math.random){
  if(!Number.isInteger(count)||count<2)throw new Error('At least two briefs required');
  let previous=initial;
  let bag:number[]=[];
  return ()=>{
    if(!bag.length)bag=Array.from({length:count},(_,i)=>i);
    const eligible=bag.filter(i=>i!==previous);
    const choices=eligible.length?eligible:bag;
    const index=choices[Math.min(choices.length-1,Math.floor(random()*choices.length))];
    bag.splice(bag.indexOf(index),1);
    previous=index;
    return index;
  };
}
