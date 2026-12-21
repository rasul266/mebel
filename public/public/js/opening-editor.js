import {emptyModule,keyOf,kinds,finishes,isSlatted,isDoor,setKind,fitModule} from './shelf-openings.js'
import {motionKey} from './shelf-module-view.js'

const el=id=>document.getElementById(id)
const show=(id,visible)=>el(id).hidden=!visible
const press=(button,active)=>button.setAttribute('aria-pressed',String(active))
const label=c=>c.width+' × '+c.height+' мм'
const moving=m=>isDoor(m.kind)||m.kind==='drawers'

export function bindOpenings({config,view,catalog,change,selectTab,refresh,draw,divide}) {
    let selectedKey=null,leaf=0,frame=null
    const active=()=>view.activeCell
    const module=()=>config.modules[active()?.index]
    const open=key=>view.motion.get(key)?.target===1
    function keys() {
        return view.layout.fitted.flatMap(u=>moving(u.m)?u.leaves.map(f=>motionKey(u.index,f.index)):[])
    }
    function syncMovement() {
        const all=keys()
        show('open-all',all.length>0)
        el('open-all').textContent=all.every(open)?'Закрыть все':'Открыть все'
        el('show-fronts').textContent=view.hideFronts?'Показать фасады':'Скрыть фасады'
        const m=module()
        if(!m) return
        const opened=open(motionKey(active().index,leaf))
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
    function move(list) {
        if(!list.length) return
        if(view.mode!=='3d' || view.hideFronts) {
            view.mode='3d'
            view.hideFronts=false
            refresh()
        }
        const target=list.every(open)?0:1
        const now=performance.now()-(matchMedia('(prefers-reduced-motion: reduce)').matches?400:0)
        for(const key of list) {
            const from=view.motion.get(key)?.value??0
            view.motion.set(key,{from,value:from,start:now,target})
        }
        syncMovement()
        if(!frame) frame=requestAnimationFrame(animate)
    }
    el('open-all').onclick=()=>move(keys())
    el('move-leaf').onclick=()=>move([motionKey(active().index,leaf)])
    el('show-fronts').onclick=()=>{
        view.hideFronts=!view.hideFronts
        view.motion.clear()
        refresh()
    }
    el('select-opening').onclick=()=>{
        if(!['front','3d'].includes(view.mode)) view.mode='front'
        selectTab('opening')
    }
    function select(i,which=0) {
        const cell=view.layout.cells[i]
        if(!cell) return
        selectedKey=keyOf(cell.refs)
        leaf=which
        view.hoverCell=null
        selectTab('opening')
    }
    function hit({i,leaf:which}) {
        const cell=view.layout.cells[i]
        if(!cell) return
        const toggle=active()===cell && which!=null && moving(module())
        select(i,which??0)
        if(toggle) move([motionKey(cell.index,which)])
        if(matchMedia('(max-width:760px)').matches) el('tabs').scrollIntoView({block:'start'})
    }
    el('opening-select').onchange=e=>select(Number(e.target.value))
    function remove(index) {
        change(()=>config.modules.splice(index,1))
    }
    el('opening-issues').onclick=e=>{
        const button=e.target.closest('button')
        if(button) remove(Number(button.dataset.index))
    }
    el('remove-module').onclick=()=>remove(active().index)
    function update(action) {
        const cell=active()
        if(!cell) return
        const m=structuredClone(module()??emptyModule(cell.refs))
        action(m,m.fronts[leaf])
        const empty=m.kind==='open' && m.back==='none' && !m.inside
        if(empty && cell.index==null) return
        change(()=>{
            if(empty) config.modules.splice(cell.index,1)
            else config.modules[cell.index??config.modules.length]=m
            view.hideFronts=false
        })
    }
    el('fill-kinds').onclick=e=>{
        const kind=e.target.closest('button')?.dataset.fill
        if(!kind) return
        const current=module()?.kind??'open'
        if(kind===current || (kind==='doors' && isDoor(current))) return
        leaf=0
        update(m=>{
            const choice=kind==='doors'?(active().width>=620?'pair':active().refs[0]===-1?'right':'left'):kind
            setKind(m,choice,kind==='drawers' && active().height<166?1:undefined)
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
        divide(active(),type,el('divider-count').valueAsNumber)
    }
    el('module-copy').onclick=()=>{
        const i=Number(el('module-to').value),cell=view.layout.cells[i]
        const m=structuredClone(module())
        m.refs=cell.refs
        try {fitModule(cell,m)} catch(e) {el('module-error').textContent=e.message;return}
        selectedKey=keyOf(cell.refs)
        change(()=>config.modules.push(m))
    }
    function sync(visible) {
        const {cells,issues,fitted}=view.layout
        const cell=cells.find(c=>keyOf(c.refs)===selectedKey)??cells[0]
        view.showCells=visible
        view.activeCell=visible?cell:null
        view.hoverCell=null
        el('select-opening').disabled=!cells.length && !issues.length
        press(el('select-opening'),visible)
        show('show-fronts',fitted.some(u=>u.leaves.length))
        syncMovement()
        if(!visible) return
        el('opening-issues').innerHTML=issues.map(({index,message})=>'<p class="field-error">'+message+'</p><button data-index="'+index+'">Убрать наполнение №'+(index+1)+'</button>').join('')
        show('no-openings',!cell)
        show('opening-tools',!!cell)
        if(!cell) return
        selectedKey=keyOf(cell.refs)
        el('module-error').textContent=''
        const unit=fitted.find(u=>u.cell===cell)
        const m=module()??emptyModule(cell.refs)
        const count=m.fronts.length,doors=isDoor(m.kind),drawers=m.kind==='drawers'
        leaf=Math.min(leaf,Math.max(0,count-1))
        const f=m.fronts[leaf]
        const options=cells.map((c,i)=>new Option('№'+(i+1)+' · '+label(c)+(c.index==null?'':' · '+kinds[config.modules[c.index].kind]),i))
        el('module-to').replaceChildren(...options.filter((o,i)=>cells[i].index==null).map(o=>o.cloneNode(true)))
        el('opening-select').replaceChildren(...options)
        el('opening-select').value=cells.indexOf(cell)
        el('opening-position').textContent='Слева '+cell.x+' · снизу '+cell.y+' · глубина '+(unit?.depth??cell.depth)+' мм'
        for(const button of el('fill-kinds').children) press(button,button.dataset.fill===(doors?'doors':m.kind))
        const notes=[]
        if(cell.refs.includes(-1) && count) notes.push('Проём открыт сбоку или по высоте. Проверьте опоры для креплений.')
        if(cell.refs.some(i=>config.parts[i]?.contour)) notes.push('Проём рассчитан по габаритам заготовок. Проверьте прилегание к фигурным полкам.')
        if(m.kind==='up') notes.push('Подберите подъёмники по весу дверцы.')
        if(f?.finish==='milled') notes.push('Фрезеровка показана схематично. Согласуйте основу и покрытие фасада.')
        if(f?.finish==='glass') notes.push('Рамка 40 мм, стекло 4 мм.')
        el('opening-note').textContent=notes.join(' ')
        show('fill-door',doors)
        show('fill-drawer',drawers)
        show('fill-faces',count)
        show('inner-choice',!drawers)
        show('body-choice',drawers || m.inside)
        show('thick-choice',!!module())
        show('split-opening',!module())
        show('module-actions',!!module())
        show('copy-choice',el('module-to').options.length)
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
    return {sync,hit,reset:()=>{selectedKey=null;leaf=0}}
}
