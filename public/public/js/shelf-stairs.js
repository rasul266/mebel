const sum=values=>values.reduce((a,b)=>a+b,0)
const check=(condition,message)=>{
    if(!condition) throw new RangeError(message)
}

// Rounded cumulative positions keep the last board flush with the specified height.
export function equalGaps(height,t,count) {
    const free=height-t*(count+1)
    check(count>=1 && count<=13 && free>=count,'Недостаточно высоты. Уменьшите число полок или увеличьте высоту секции.')
    const at=i=>Math.round(free*i/count)
    return Array.from({length:count},(_,i)=>at(i+1)-at(i))
}

export function stairSections(r) {
    if(r.stairSections) return r.stairSections
    const {columns:n,thickness:t,width,height,low,rows}=r
    const free=width-(n+1)*t
    check(free>=n && height>2*t && (n===1 || (low>2*t && low<=height)),
        'Проверьте ширину и высоты стеллажа. Низкая сторона должна быть ниже высокой.')
    const edge=i=>Math.round(free*i/n)
    return Array.from({length:n},(_,i)=>{
        const h=n===1?height:low+Math.round((height-low)*i/(n-1))
        const count=Math.min(Math.floor((h-t)/(t+1)),Math.max(1,Math.round(rows*h/height)))
        return {width:edge(i+1)-edge(i),height:h,gaps:equalGaps(h,t,count)}
    })
}

function checkSections(sections,t,back) {
    const n=sections.length
    check(n>=1 && n<=10,'Допустимо от 1 до 10 секций.')
    let count=n+1+(back?n:0)
    for(const {width,height,gaps} of sections) {
        check(width>=1 && height<=10000 && gaps.length>=1 && gaps.length<=13 && gaps.every(g=>g>=1) &&
            height===sum(gaps)+t*(gaps.length+1),'Проверьте размеры секции и расстояния между полками.')
        count+=gaps.length+1
    }
    check(count<=160,'На стороне может быть до 160 деталей. Уберите полку или заднюю стенку.')
    check(sum(sections.map(s=>s.width))+(n+1)*t<=10000,'Общая ширина с учётом стоек не может превышать 10 000 мм.')
}

export function stairRecipe(recipe,sections) {
    const t=recipe.thickness
    checkSections(sections,t,recipe.back)
    return {...recipe,stairSections:sections,columns:sections.length,
        width:sum(sections.map(s=>s.width))+(sections.length+1)*t,
        height:Math.max(...sections.map(s=>s.height)),low:Math.min(...sections.map(s=>s.height))}
}

function distribute(values,total) {
    check(total>=values.length,'Недостаточно места для всех деталей. Увеличьте габарит или уменьшите число полок.')
    const free=total-values.length,weight=sum(values)
    let before=0,used=0
    return values.map(value=>{
        used+=value
        const after=Math.round(free*used/weight),size=after-before+1
        before=after
        return size
    })
}

function resizeHeight(section,height,t) {
    const {gaps}=section
    const free=height-t*(gaps.length+1)
    const last=free-sum(gaps.slice(0,-1))
    if(last>0) gaps[gaps.length-1]=last
    else section.gaps=distribute(gaps,free)
    section.height=height
}

export function editStairSection(recipe,index,key,value,grow=false) {
    const sections=structuredClone(stairSections(recipe))
    const section=sections[index],t=recipe.thickness
    const {gaps}=section
    if(key==='width') section.width=value
    else if(key==='height') resizeHeight(section,value,t)
    else if(key==='count') section.gaps=equalGaps(section.height,t,value+1)
    else {
        const delta=value-gaps[key]
        if(grow || gaps.length===1) section.height+=delta
        else {
            const balance=key===gaps.length-1?key-1:gaps.length-1
            check(gaps[balance]>delta,'Не хватает места. Максимальный просвет '+(gaps[key]+gaps[balance]-1)+' мм. Можно снять ограничение высоты.')
            gaps[balance]-=delta
        }
        gaps[key]=value
    }
    return stairRecipe(recipe,sections)
}

// Whole-rack edits preserve individual sections unless the user changes total dimensions.
export function resizeStairs(recipe,next) {
    const sections=structuredClone(recipe.stairSections)
    const t=next.thickness
    const n=next.columns
    check(n>=1 && n<=10,'Допустимо от 1 до 10 секций.')
    while(sections.length<n) sections.push(structuredClone(sections.at(-1)))
    sections.length=n
    if(next.width!==recipe.width) {
        const widths=distribute(sections.map(s=>s.width),next.width-(n+1)*t)
        sections.forEach((s,i)=>s.width=widths[i])
    }
    for(const section of sections) {
        if(next.height!==recipe.height) {
            const h=Math.round(section.height*next.height/recipe.height)
            section.gaps=distribute(section.gaps,h-(section.gaps.length+1)*t)
            section.height=h
        } else if(t!==recipe.thickness) resizeHeight(section,section.height,t)
    }
    return stairRecipe(next,sections)
}

export function buildStairs(recipe,{post,shelf,rear}) {
    const sections=stairSections(recipe),t=recipe.thickness
    checkSections(sections,t,recipe.back)
    let x=0,previous=0
    for(const [i,{width,height,gaps}] of sections.entries()) {
        post(x,Math.max(previous,height))
        let y=0
        shelf(x+t,y,width)
        for(const gap of gaps) {
            y+=t+gap
            shelf(x+t,y,width)
        }
        const start=x+(previous>height?t:0)
        const end=x+t+width+(height>(sections[i+1]?.height??0)?t:0)
        rear(start,0,end-start,height)
        x+=t+width
        previous=height
    }
    post(x,previous)
}
