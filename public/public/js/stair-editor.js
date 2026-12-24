import {editStairSection,resizeStairs,stairSections} from './shelf-stairs.js'

const el=id=>document.getElementById(id)
export function bindStairs({getRecipe,apply}) {
    let index=0,sections=[]
    const lock=el('stair-lock')
    const map=el('stair-map')
    const gaps=el('stair-gaps')
    const field=key=>el('stair-'+key)
    const error=message=>el('stair-error').textContent=message
    const visualIndex=(recipe,i)=>recipe.flipped?recipe.columns-1-i:i

    function edit(key,value) {
        const recipe=getRecipe()
        try {
            let next
            if(key==='columns') {
                next={...recipe,columns:value}
                if(recipe.stairSections) next=resizeStairs(recipe,next)
            } else if(key==='auto') {
                next={...recipe}
                delete next.stairSections
            } else next=editStairSection(recipe,index,key,value,!lock.checked)
            apply(next)
        } catch(e) {
            sync()
            error(e.message)
        }
    }

    function bind(input,key) {
        input.onkeydown=e=>{if(e.key==='Enter') input.blur()}
        input.onchange=()=>{
            if(input.validity.valid) edit(key,input.valueAsNumber)
            else {
                const message='Введите целое число от '+input.min+' до '+input.max+'.'
                sync()
                error(message)
            }
        }
    }
    for(const key of ['columns','width','height','count']) bind(field(key),key)
    el('stair-even').onclick=()=>edit('count',sections[index].gaps.length-1)
    el('stair-auto').onclick=()=>edit('auto')
    el('edit-stairs').onclick=()=>el('stair-editor').scrollIntoView({block:'start'})
    lock.onchange=hint

    function hint() {
        const single=sections[index].gaps.length===1
        el('stair-lock-label').hidden=single
        el('stair-hint').textContent=single || !lock.checked?'Высота секции меняется вместе с просветом.':
            'При изменении просвета пересчитается верхний проём. Если меняете верхний, пересчитается проём под ним.'
    }

    function sync(manual=false) {
        const recipe=getRecipe()
        const hidden=recipe.layout!=='stairs' || manual
        el('stair-editor').hidden=el('edit-stairs').hidden=hidden
        if(hidden) return
        sections=stairSections(recipe)
        index=Math.min(index,sections.length-1)
        const section=sections[index]
        error('')
        field('columns').value=sections.length
        field('width').value=section.width
        field('height').value=section.height
        field('height').min=(section.gaps.length+1)*recipe.thickness+section.gaps.length
        field('count').value=section.gaps.length-1
        el('stair-title').textContent='Секция №'+(visualIndex(recipe,index)+1)
        // Keep click targets in place when leaving a number field triggers a rebuild.
        while(map.childElementCount>sections.length) map.lastElementChild.remove()
        sections.forEach((s,i)=>{
            const number=visualIndex(recipe,i)+1
            while(map.childElementCount<number) map.append(document.createElement('button'))
            const button=map.children[number-1]
            button.replaceChildren()
            button.title='Секция №'+number+' · '+s.width+' × '+s.height+' мм'
            button.setAttribute('aria-label',button.title)
            button.setAttribute('aria-pressed',String(i===index))
            button.style.flexGrow=s.width+recipe.width/sections.length*.5
            button.style.height=(s.height/recipe.height*100)+'%'
            let level=recipe.thickness
            for(const gap of s.gaps.slice(0,-1)) {
                level+=gap+recipe.thickness
                const line=document.createElement('i')
                line.style.bottom=(level/s.height*100)+'%'
                button.append(line)
            }
            const label=document.createElement('span')
            label.textContent=number
            button.append(label)
            button.onclick=()=>{index=i;sync()}
        })
        hint()
        while(gaps.childElementCount>section.gaps.length) gaps.lastElementChild.remove()
        section.gaps.forEach((value,i)=>{
            if(!gaps.children[i]) {
                const label=document.createElement('label')
                label.textContent='№'+(i+1)
                const input=document.createElement('input')
                input.type='number'
                input.min=1
                input.max=10000
                input.required=true
                input.setAttribute('aria-label','Просвет №'+(i+1)+' снизу, мм')
                bind(input,i)
                label.append(input)
                gaps.append(label)
            }
            gaps.children[i].lastElementChild.value=value
        })
        el('stair-even').hidden=section.gaps.length<2
        el('stair-auto').hidden=!recipe.stairSections
        el('stair-summary').textContent='Корпус '+recipe.width+' × '+recipe.height+' мм · стойки '+recipe.thickness+' мм'
    }
    return sync
}
