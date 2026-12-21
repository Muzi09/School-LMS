export function alignSections(bed) {
 bed.classList.remove("aligned")
 bed.style.gridTemplateColumns = ""
 for (const el of bed.querySelectorAll(".liveTile")) {
   el.style.gridArea = ""
   el.classList.remove("startGrade")
 }
 const css=getComputedStyle(bed)
 const width=bed.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight)
 const gap=parseFloat(css.columnGap)
 const grades=Array.from(bed.children,group=>Array.from(group.children,el=>{
   // CSS grid tracks use layout pixels, even when the board is zoomed.
   const fields=['.code','b','.personName','.location'].map(selector=>el.querySelector(selector)?.offsetWidth||0)
   const natural=el.offsetWidth+1
   return {el,fields,natural,row:0,col:0,start:false,teach:!el.querySelector('.parallel') && !!el.querySelector('.personName')}
 }))
 const items=grades.flat()
 if(!items.length||!(width>0)){bed.classList.add("aligned");return}
 // Never split a class if it fits on its own. Try the widest viable row first.
 const whole=Math.max(1,...grades.map(group=>group.reduce((sum,t)=>sum+t.natural+gap,-gap)<=width?group.length:0))
 const max=Math.min(items.length,Math.floor((width+gap)/(Math.min(...items.map(t=>t.natural))+gap)))
 for(let count=Math.max(whole,max);count>=whole;count--){
   const columns=[]
   let row=1,col=0
   for(const grade of grades){
     if(col&&col+grade.length>count){row++;col=0}
     for(const t of grade){
       if(col===count){row++;col=0}
       const c=columns[col]??={width:0,sizes:[0,0,0,0],extra:0}
       t.row=row;t.col=col++;t.start=t===grade[0]&&t.col>0
       c.width=Math.max(c.width,t.natural)
       if(t.teach){
         c.sizes=c.sizes.map((n,i)=>Math.max(n,t.fields[i]))
         c.extra=Math.max(c.extra,t.natural-t.fields.reduce((a,b)=>a+b,0)+3)
       }
     }
   }
   const room=width-gap*(columns.length-1)
   const minima=columns.map(c=>Math.max(c.width,c.sizes.reduce((a,b)=>a+b,0)+c.extra))
   const sum=minima.reduce((a,b)=>a+b,0)
   if(sum>room&&count>whole)continue
   const tracks=sum>room?minima.map(n=>n/sum*room):minima
   {
     bed.style.gridTemplateColumns=tracks.map(n=>'minmax(0,'+n+'px)').join(' ')
     bed.classList.add('aligned')
     for(const t of items){
       t.el.style.gridArea=t.row+' / '+(t.col+1)
       if(t.start)t.el.classList.add('startGrade')
       if(t.teach){
         const [badge,subject,,location]=columns[t.col].sizes
         t.el.style.setProperty('--badge',badge+'px')
         t.el.style.setProperty('--subject',subject+'px')
         t.el.style.setProperty('--room',location+'px')
       }
     }
     return
   }
 }
}
