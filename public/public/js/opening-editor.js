import {emptyModule,keyOf,kinds,finishes,isSlatted,isDoor,setKind,fitModule,moduleRefs,planDoors} from './shelf-openings.js'
import {motionKey} from './shelf-module-view.js'

const el=id=>document.getElementById(id)
const show=(id,visible)=>el(id).hidden=!visible
const press=(button,active)=>button.setAttribute('aria-pressed',String(active))
const label=c=>c.width+' × '+c.height+' мм'
const moving=m=>isDoor(m?.kind)||m?.kind==='drawers'

export function bindOpenings({config,view,catalog,change,selectTab,refresh,draw,divide}) {
    let selectedKey=null,leaf=0,frame=null,picker=null,inside=false
    const active=()=>view.activeCell
    const indexOfActive=()=>inside?active()?.content:active()?.index
    const module=()=>config.modules[indexOfActive()]
    const doorKeys=index=>config.modules[index].fronts.map((_,i)=>motionKey(index,i))
    const open=key=>view.motion.get(key)?.target===1
    function keys() {
        return view.layout.fitted.flatMap(u=>moving(u.m)?u.leaves.map(f=>motionKey(u.index,f.index)):[])
    }
    function syncMovement() {
        const all=keys()
        show('open-all',all.length>0)
        el('open-all').textContent=view.room?(all.every(open)?'Закрыть сторону':'Открыть сторону'):(all.every(open)?'Закрыть все':'Открыть все')
        el('show-fronts').textContent=view.hideFronts?'Показать фасады':'Скрыть фасады'
        const m=module()
        if(!m) return
        const opened=open(motionKey(indexOfActive(),leaf))
        el('move-leaf').textContent=m.kind==='drawers'?(opened?'Задвинуть':'Выдвинуть'):(opened?'Закрыть':'Открыть')
    }
    function animate(now) {
        frame=null
        let running=false
        for(const m of view.motion.values()) {
            const t=Math.min(1,Math.max(0,(now-m.start)/360))
            m.value=m.from+(m.target-m.from)*t*t*(3-2*t)
            if(t<1) running=true
        }
        draw()
        if(running) frame=requestAnimationFrame(animate)
    }
    function move(list,target=list.every(open)?0:1) {
        if(!list.length) return
        if(!target && inside && doorKeys(active().group).some(key=>list.includes(key))) {
            inside=false
            leaf=0
            refresh()
        }
        if(view.mode!=='3d' || view.hideFronts) {
            view.mode='3d'
            view.hideFronts=false
            refresh()
        }
        const now=performance.now()-(matchMedia('(prefers-reduced-motion: reduce)').matches?800:0)
        const schedule=new Map(list.map(key=>[key,0]))
        for(const u of view.layout.fitted) {
            if(!u.inset) continue
            const doors=doorKeys(u.cell.group),drawers=doorKeys(u.index)
            if(target && drawers.some(key=>schedule.has(key)) && doors.some(key=>view.motion.get(key)?.value!==1)) {
                for(const key of doors) schedule.set(key,0)
                for(const key of drawers) if(schedule.has(key)) schedule.set(key,360)
            }
            if(!target && doors.some(key=>schedule.has(key)) && drawers.some(key=>open(key) || view.motion.get(key)?.value)) {
                for(const key of drawers) schedule.set(key,0)
                for(const key of doors) if(schedule.has(key)) schedule.set(key,360)
            }
        }
        for(const [key,delay] of schedule) {
            const from=view.motion.get(key)?.value??0
            view.motion.set(key,{from,value:from,start:now+delay,target})
        }
        syncMovement()
        if(!frame) frame=requestAnimationFrame(animate)
    }
    el('open-all').onclick=()=>move(keys())
    el('move-leaf').onclick=()=>move([motionKey(indexOfActive(),leaf)])
    el('show-fronts').onclick=()=>{
        view.hideFronts=!view.hideFronts
        view.motion.clear()
        refresh()
    }
    el('select-opening').onclick=()=>{
        if(!['front','3d'].includes(view.mode)) view.mode='front'
        selectTab('opening')
    }
    function select(i,which=0,interior=inside) {
        const cell=view.layout.cells[i]
        if(!cell) return
        inside=interior && cell.group!=null
        selectedKey=keyOf(cell.refs)
        leaf=which
        view.hoverCell=null
        selectTab('opening')
    }
    function startPicker(cell) {
        inside=false
        const m=config.modules[cell.index]
        const editing=m?.extraRefs?cell.index:null
        const refs=editing==null?[cell.refs]:moduleRefs(m)
        picker={keys:new Set(refs.map(keyOf)),editing,parts:config.parts,modules:config.modules}
        view.motion.clear()
        selectedKey=keyOf(cell.refs)
    }
    function toggleCell(cell) {
        const key=keyOf(cell.refs)
        if(!picker.keys.delete(key)) picker.keys.add(key)
        refresh()
    }
    function renderPicker() {
        const {cells}=view.layout
        const members=cells.filter(c=>picker.keys.has(keyOf(c.refs)))
        view.picking=new Set(members)
        el('group-cells').replaceChildren(...cells.map((c,i)=>{
            const button=document.createElement('button')
            button.textContent='№'+(i+1)
            button.title=label(c)
            press(button,view.picking.has(c))
            button.onclick=()=>toggleCell(c)
            return button
        }))
        let summary='Выбрано проёмов — '+members.length
        const errors=[]
        const current=config.modules[picker.editing]?.kind
        const single=['right','up'].includes(current)?current:'left'
        for(const [id,kind] of [['group-single',single],['group-pair','pair']]) {
            const button=el(id)
            button.disabled=true
            button.onclick=null
            if(members.length<2) continue
            try {
                const plan=planDoors(config.parts,config.modules,members,kind,picker.editing)
                summary='Проёмы № '+members.map(c=>cells.indexOf(c)+1).join(', ')+' · '+label(plan.span)
                if(plan.replaced) summary+='. Отдельные дверцы будут заменены.'
                button.disabled=false
                button.onclick=()=>{
                    picker=null
                    selectedKey=keyOf(members[0].refs)
                    leaf=0
                    change(()=>{
                        config.modules=plan.modules
                        view.hideFronts=false
                    },false)
                }
            } catch(error) {
                if(!(error instanceof RangeError)) throw error
                errors.push(error.message)
            }
        }
        el('group-summary').textContent=summary
        el('group-error').textContent=errors[0]??''
    }
    el('group-start').onclick=()=>{startPicker(active());refresh()}
    el('group-cancel').onclick=()=>{picker=null;refresh()}
    document.addEventListener('keydown',e=>{
        if(e.key==='Escape' && picker && !document.querySelector('dialog[open]')) el('group-cancel').click()
    })
    function hit({i,leaf:which,interior},multi) {
        const cell=view.layout.cells[i]
        if(!cell) return
        if(picker) return toggleCell(cell)
        if(multi) {
            const first=active()??cell
            startPicker(first)
            if(first!==cell) picker.keys.add(keyOf(cell.refs))
            selectTab('opening')
            return
        }
        const inner=cell.group!=null && (interior??(inside || view.hideFronts || doorKeys(cell.group).some(open)))
        const index=inner?cell.content:cell.index
        const toggle=indexOfActive()===index && which!=null && moving(module())
        select(i,which??0,inner)
        if(toggle) move([motionKey(index,which)])
        if(matchMedia('(max-width:760px)').matches) el('tabs').scrollIntoView({block:'start'})
    }
    el('opening-select').onchange=e=>select(Number(e.target.value))
    function remove(index) {
        change(()=>config.modules.splice(index,1),false)
    }
    el('opening-issues').onclick=e=>{
        const button=e.target.closest('button')
        if(button) remove(Number(button.dataset.index))
    }
    el('edit-inside').onclick=()=>{
        view.hideFronts=false
        select(view.layout.cells.indexOf(active()),0,true)
    }
    el('edit-doors').onclick=()=>{
        const keys=doorKeys(active().group)
        select(view.layout.cells.indexOf(active()),0,false)
        if(view.mode==='3d') move(keys,0)
    }
    el('remove-module').onclick=()=>remove(indexOfActive())
    el('group-remove').onclick=()=>remove(active().group)
    function update(action) {
        const cell=active()
        if(!cell) return
        const m=structuredClone(module()??emptyModule(cell.refs))
        if(!module()) {
            const panel=config.parts[cell.refs.find(i=>i>=0)]
            m.thickness=panel.type==='shelf'?panel.height:panel.width
            m.body=panel.board
        }
        action(m,m.fronts[leaf])
        if(!m.inside) delete m.light
        if(inside && m.kind==='drawers' && module()?.kind!=='drawers') {
            try {
                fitModule(cell,m,true)
            } catch(error) {
                if(!(error instanceof RangeError)) throw error
                el('opening-note').textContent=error.message
                return
            }
        }
        const empty=m.kind==='open' && m.back==='none' && !m.inside
        const index=indexOfActive()
        if(empty && index==null) return
        change(()=>{
            if(empty) config.modules.splice(index,1)
            else config.modules[index??config.modules.length]=m
            view.hideFronts=false
        },false)
    }
    el('fill-kinds').onclick=e=>{
        const kind=e.target.closest('button')?.dataset.fill
        if(!kind || (inside && !['open','drawers'].includes(kind))) return
        const current=module()?.kind??'open'
        if(kind===current || (kind==='doors' && isDoor(current))) return
        leaf=0
        update(m=>{
            const choice=kind==='doors'?(active().width>=620?'pair':active().refs[0]===-1?'right':'left'):kind
            setKind(m,choice,kind==='drawers' && active().height<160+3*m.gap?1:undefined)
            if(inside && kind==='drawers') for(const f of m.fronts) f.handle='push'
            if(kind==='decor') m.fronts[0].finish='slats'
        })
    }
    el('module-kind').onchange=e=>{
        leaf=0
        update(m=>setKind(m,e.target.value))
    }
    el('leaf-buttons').onclick=e=>{
        const button=e.target.closest('button')
        if(button) {leaf=Number(button.dataset.leaf);refresh()}
    }
    for(const id of ['leaf-board','module-body','module-back']) {
        for(const [key,board] of Object.entries(catalog.boards)) el(id).add(new Option(board.name,key))
    }
    for(const [key,name] of Object.entries(finishes)) el('leaf-finish').add(new Option(name,key))
    for(const id of ['module-back','module-body','module-hinge','module-thickness','module-gap','module-inside','module-spacing',
        'leaf-board','leaf-finish','leaf-handle','leaf-pitch','drawer-count']) {
        const field=el(id)
        field.onchange=()=>{
            if(!field.validity.valid) {
                sync(true)
                el('module-error').textContent='Введите целое число от '+field.min+' до '+field.max+'.'
                return
            }
            const [group,key]=id.split('-')
            const value=field.type==='number' || key==='thickness'?Number(field.value):field.value
            update((m,f)=>{
                if(group==='drawer') setKind(m,'drawers',value)
                else (group==='leaf'?f:m)[key]=value
            })
        }
        if(field.type==='number') field.onkeydown=e=>{if(e.key==='Enter') field.blur()}
    }
    el('auto-pitch').onclick=()=>update((m,f)=>f.pitch=0)
    el('match-fronts').onclick=()=>update((m,f)=>{
        for(const other of m.fronts) Object.assign(other,{board:f.board,finish:f.finish,handle:f.handle})
    })
    for(const type of ['shelf','side']) el('divide-'+type).onclick=()=>{
        if(!el('divider-count').reportValidity()) return
        const parent=active()
        if(!divide(parent,type,el('divider-count').valueAsNumber)) return
        const child=view.layout.cells.findIndex(c=>c.x>=parent.x && c.y>=parent.y &&
            c.x+c.width<=parent.x+parent.width && c.y+c.height<=parent.y+parent.height)
        if(child>=0) select(child)
    }
    el('module-copy').onclick=()=>{
        const i=Number(el('module-to').value),cell=view.layout.cells[i]
        const m=structuredClone(module())
        m.refs=cell.refs
        try {fitModule(cell,m)} catch(e) {el('module-error').textContent=e.message;return}
        selectedKey=keyOf(cell.refs)
        change(()=>config.modules.push(m),false)
    }
    function sync(visible) {
        const {cells,issues,fitted}=view.layout
        const cell=cells.find(c=>keyOf(c.refs)===selectedKey)??cells[0]
        if(!visible || !cell || picker?.parts!==config.parts || picker?.modules!==config.modules) picker=null
        view.picking=null
        view.showCells=visible
        view.activeCell=visible?cell:null
        if(!visible || cell?.group==null || picker) inside=false
        view.insideGroup=inside?cell.group:null
        if(inside && view.mode==='3d' && !view.hideFronts) {
            for(const key of doorKeys(cell.group)) {
                if(!open(key)) view.motion.set(key,{from:1,value:1,start:0,target:1})
            }
        }
        view.hoverCell=null
        el('select-opening').disabled=!cells.length && !issues.length
        press(el('select-opening'),visible)
        show('show-fronts',view.room?Object.values(view.room.sides).some(run=>run.layout.fitted.some(u=>u.leaves.length)):fitted.some(u=>u.leaves.length))
        syncMovement()
        if(!visible) return
        el('opening-issues').innerHTML=issues.map(({index,message})=>'<p class="field-error">'+message+'</p><button data-index="'+index+'">Убрать наполнение №'+(index+1)+'</button>').join('')
        show('no-openings',!cell)
        show('opening-tools',!!cell && !picker)
        show('group-start',cells.length>1 && !picker && !inside)
        show('group-picker',!!picker)
        if(picker) {
            show('show-fronts',false)
            show('open-all',false)
            renderPicker()
            return
        }
        if(!cell) return
        selectedKey=keyOf(cell.refs)
        el('module-error').textContent=''
        const unit=fitted.find(u=>u.index===indexOfActive())
        const m=module()??emptyModule(cell.refs)
        const grouped=!!m.extraRefs
        el('group-start').textContent=grouped?'Изменить выбор проёмов':'Выбрать несколько проёмов'
        show('group-info',cell.group!=null)
        show('group-remove',grouped)
        show('inside-picker',inside)
        press(el('edit-inside'),inside)
        press(el('edit-doors'),!inside)
        show('fill-kinds',!grouped)
        el('fill-kinds').classList.toggle('inside',inside)
        el('fill-kinds').querySelector('[data-fill=open] span').textContent=inside?'Полки':'Открытый'
        show('back-choice',!grouped)
        if(cell.group!=null) {
            const group=fitted.find(u=>u.index===cell.group)
            const numbers=cells.flatMap((c,i)=>c.group===cell.group?[i+1]:[])
            el('group-size').textContent='Общий фасад · № '+numbers.join(', ')+(group?' · '+label(group.cell):'')
            if(inside) el('inside-cells').replaceChildren(...numbers.map(n=>{
                const c=cells[n-1],content=config.modules[c.content]
                const button=document.createElement('button')
                button.textContent='№'+n+(content?.kind==='drawers'?' · Ящики × '+content.fronts.length:' · Полки')
                press(button,c===cell)
                button.onclick=()=>select(n-1)
                return button
            }))
        }
        const count=m.fronts.length,doors=isDoor(m.kind),drawers=m.kind==='drawers'
        leaf=Math.min(leaf,Math.max(0,count-1))
        const f=m.fronts[leaf]
        const options=cells.map((c,i)=>{
            const title=c.group!=null?(config.modules[c.content]?.kind==='drawers'?'Ящики за дверцами':'Общий фасад'):kinds[config.modules[c.content]?.kind]
            return new Option('№'+(i+1)+' · '+label(c)+(title?' · '+title:''),i)
        })
        el('module-to').replaceChildren(...options.filter((o,i)=>cells[i].index==null).map(o=>o.cloneNode(true)))
        el('opening-select').replaceChildren(...options)
        el('opening-select').value=cells.indexOf(cell)
        const position=unit?.cell??cell
        el('opening-position').textContent='Слева '+position.x+' · снизу '+position.y+' · глубина '+(unit?.depth??cell.depth)+' мм'
        for(const button of el('fill-kinds').children) press(button,button.dataset.fill===(doors?'doors':m.kind))
        const notes=[]
        if(inside && m.inside) notes.push('Ящики заменят внутренние полки только в этом проёме.')
        if(unit?.inset) notes.push('Отступ ящиков от переднего края — '+unit.inset+' мм. Проверьте зазор у петель.')
        const refs=moduleRefs(m).flat()
        if(refs.includes(-1) && count) notes.push('Проём открыт сбоку или по высоте. Проверьте опоры для креплений.')
        if(refs.some(i=>config.parts[i]?.contour)) notes.push('Проём рассчитан по габаритам заготовок. Проверьте прилегание к фигурным полкам.')
        if(m.kind==='up') notes.push('Подберите подъёмники по весу дверцы.')
        if(f?.finish==='milled') notes.push('Фрезеровка показана схематично. Согласуйте основу и покрытие фасада.')
        if(f?.finish==='glass') notes.push('Рамка 40 мм, стекло 4 мм.')
        el('opening-note').textContent=notes.join(' ')
        show('fill-door',doors)
        show('fill-drawer',drawers)
        show('fill-faces',count)
        show('inner-choice',!drawers && !grouped)
        show('body-choice',drawers || m.inside)
        show('thick-choice',!!module())
        show('split-opening',!module() && !inside)
        show('module-actions',!!module() && !grouped)
        show('copy-choice',!inside && el('module-to').options.length)
        for(const key of ['back','body','hinge','thickness','gap','inside','spacing','kind']) el('module-'+key).value=m[key]
        for(const id of ['leaf-board','module-back','module-body']) {
            const key=id==='leaf-board'?f?.board:el(id).value
            el(id).previousElementSibling.style.backgroundColor=catalog.boards[key]?.color??'#f1f3f2'
        }
        if(!f) return
        el('drawer-count').value=count
        el('leaf-caption').textContent=drawers?'Ящик сверху №'+(leaf+1):doors?'Дверца №'+(leaf+1):'Панель'
        show('leaf-buttons',count>1)
        show('match-fronts',count>1)
        show('move-leaf',moving(m) && !!unit)
        show('pitch-choice',drawers)
        show('hinge-choice',doors)
        show('handle-choice',m.kind!=='decor')
        show('spacing-choice',m.fronts.some(face=>isSlatted(face.finish)))
        el('leaf-buttons').innerHTML=m.fronts.map((face,i)=>'<button data-leaf="'+i+'" aria-pressed="'+(i===leaf)+'">'+(doors?(i?'Правая':'Левая'):'№'+(i+1))+'</button>').join('')
        el('leaf-finish').querySelector('[value=glass]').disabled=drawers
        for(const key of ['board','handle','finish']) el('leaf-'+key).value=f[key]
        el('leaf-pitch').value=f.pitch||unit?.leaves[leaf]?.height||''
        press(el('auto-pitch'),!f.pitch)
        el('leaf-size').textContent=unit?label(unit.leaves[leaf])+(drawers?' · направляющие '+unit.length+' мм':''):''
        syncMovement()
    }
    function reflect() {
        const cell=active()
        if(!cell) return
        const [l,r,b,t]=cell.refs
        selectedKey=keyOf([r,l,b,t])
        if(module()?.kind==='pair') leaf=1-leaf
    }
    return {sync,hit,reflect,reset:()=>{selectedKey=null;leaf=0;inside=false}}
}
