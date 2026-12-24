// Cards are in reading order. The last card to cross the marker is the active stage.
export function stageAtMarker(tops:readonly number[],marker:number):number{
  let index=0;
  for(let i=0;i<tops.length;i++)if(tops[i]<=marker)index=i;
  return index;
}
