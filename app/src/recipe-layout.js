// Shared geometry-based reading order for PDF text and OCR word boxes.
function rowsFrom(tokens){
 const rows=[];
 for(const token of [...tokens].sort((a,b)=>(a.y+a.height)-(b.y+b.height)||a.x-b.x)){
  if(!token.text?.trim())continue;
  const baseline=token.y+token.height;
  let row=rows.find(r=>Math.abs(r.baseline-baseline)<=Math.max(3,Math.min(r.height,token.height)*.55));
  if(!row){row={baseline,height:token.height,y:token.y,items:[]};rows.push(row);}
  row.items.push(token);row.height=Math.max(row.height,token.height);row.y=Math.min(row.y,token.y);
 }
 return rows.sort((a,b)=>a.y-b.y).map(row=>{
  const segments=[];let segment;
  for(const item of row.items.sort((a,b)=>a.x-b.x)){
   if(!segment||item.x-segment.right>Math.max(16,row.height*1.5)){segment={text:'',x:item.x,y:row.y,height:row.height,right:item.x,confidence:100};segments.push(segment);}
   segment.confidence=Math.min(segment.confidence,item.confidence??100);segment.text+=(segment.text?' ':'')+item.text;segment.right=Math.max(segment.right,item.x+item.width);
  }
  return {...row,segments,text:segments.map(s=>s.text.trim()).join('    ')};
 });
}
const ingredientHeading=/^ingredients?\s*:?$/i,methodHeading=/^(?:directions?|instructions?|method)\s*:?$/i;
export function textFromLayout(tokens,pageWidth){
 let rows=rowsFrom(tokens);
 const nutrition=rows.flatMap(r=>r.segments).find(s=>/^nutrition facts$/i.test(s.text)&&s.x>pageWidth*.45);
 if(nutrition){tokens=tokens.filter(t=>t.x<nutrition.x-8);rows=rowsFrom(tokens);}
 const sections=rows.flatMap(r=>r.segments);
 const ingredient=sections.find(s=>ingredientHeading.test(s.text)),method=sections.find(s=>methodHeading.test(s.text));
 // Without headings there is no reliable font-size boundary between title
 // and method. Let the parser decide using the original reading order.
 if(!ingredient)return rows.map(row=>row.text).join('\n');
 const candidates=sections.filter(s=>(!ingredient||s.y<ingredient.y)&&/[a-z]{3}/i.test(s.text)&&s.text.length<150&&(s.confidence??100)>=65&&!/^(?:yield|cost|serv|makes|prep|cook|ingredients|directions|nutrition|united states|food and nutrition|cacfp|usda|\d)/i.test(s.text));
 const title=candidates.sort((a,b)=>b.height-a.height||a.y-b.y)[0];
 const withoutTitle=items=>rowsFrom(items).map(r=>r.text).filter(t=>t.trim()!==title?.text.trim()).join('\n');
 if(ingredient&&method&&method.x>ingredient.x+pageWidth*.25&&Math.abs(method.y-ingredient.y)<Math.max(method.height,ingredient.height)*3){
  const boundary=method.x-12,start=Math.min(ingredient.y,method.y);
  const before=tokens.filter(t=>t.y+ t.height<start+2);
  const left=tokens.filter(t=>t.y>ingredient.y+ingredient.height*.6&&t.x<boundary);
  const right=tokens.filter(t=>t.y>method.y+method.height*.6&&t.x>=boundary);
  return [title?.text,withoutTitle(before),'Ingredients',withoutTitle(left),'Directions',withoutTitle(right)].filter(Boolean).join('\n');
 }
 return [title?.text,withoutTitle(tokens)].filter(Boolean).join('\n');
}
export function pdfTextLayout(content,viewport){
 const tokens=content.items.filter(x=>typeof x.str==='string'&&x.str.trim()).map(x=>({text:x.str,x:x.transform[4],y:viewport.height-x.transform[5]-Math.abs(x.height),width:x.width,height:Math.abs(x.height)||12}));
 return textFromLayout(tokens,viewport.width);
}
export function ocrTextLayout(data,width){
 const tokens=(data.blocks||[]).flatMap(block=>block.paragraphs||[]).flatMap(p=>p.lines||[]).flatMap(line=>line.words||[]).filter(word=>word.confidence>=0&&word.text.trim()).map(word=>({text:word.text,confidence:word.confidence,x:word.bbox.x0,y:word.bbox.y0,width:word.bbox.x1-word.bbox.x0,height:word.bbox.y1-word.bbox.y0}));
 return tokens.length?textFromLayout(tokens,width):data.text;
}
