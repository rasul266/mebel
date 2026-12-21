import {outline,preset,profile} from './shelf-contour.js'

const el=id=>document.getElementById(id)
const clamp=(v,max)=>Math.max(0,Math.min(v,max))
const mm=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:1})

function diagram(points,w,d,shape,active=-1,drawing=false) {
    const scale=Math.min(546/w,286/d), left=(640-w*scale)/2, top=(410-d*scale)/2
    const radius=active===-1?12:matchMedia('(max-width:800px)').matches?19:14
    const coords=points.map(p=>[left+p.x*scale,top+p.z*scale])
    const markers=coords.map(([x,z],i)=>{
        const selected=i===active
        return '<g data-index="'+i+'" transform="translate('+x+' '+z+')">'+
            '<circle r="'+radius+'" fill="'+(selected?'#15634f':'#fff')+'" stroke="#15634f" stroke-width="2"/>'+
            '<text fill="'+(selected?'#fff':'#164b3c')+'">'+(i+1)+'</text></g>'
    })
    if(active>=0) markers.push(...markers.splice(active,1))
    return {scale,left,top,html:
        '<text x="320" y="23" fill="#62766d">СТЕНА</text>'+
        '<text x="320" y="387" fill="#62766d">ПЕРЕДНИЙ КРАЙ</text>'+
        '<g transform="translate('+left+' '+top+') scale('+scale+')">'+
        '<rect width="'+w+'" height="'+d+'" stroke="#b3c7be" fill="none" vector-effect="non-scaling-stroke"/>'+
        (shape.path && !drawing?'<path d="'+shape.path+'" fill="#d5bc98" stroke="#246452" stroke-width="2" vector-effect="non-scaling-stroke"/>':'')+
        '</g><polyline fill="none" stroke="'+(shape.error && !drawing?'#bc4a31':'#487567')+'" stroke-width="1.5" stroke-dasharray="6 5" points="'+
        (drawing||!coords.length?coords:[...coords,coords[0]]).join(' ')+'"/>'+markers.join('')}
}

export function printContour(p,index) {
    const shape=profile(p)
    const {html}=diagram(p.contour,p.width,p.depth,shape)
    const points=p.contour.map(({x,z,r},i)=>'<b>№'+(i+1)+'</b> ('+x+', '+z+') R'+mm(r)).join(' · ')
    return '<div class="contour-print"><strong>Полка №'+(index+1)+' · заготовка '+p.width+' × '+p.depth+
        ' мм · периметр '+mm(shape.edge.all)+' мм</strong><svg viewBox="0 0 640 410" style="text-anchor:middle;dominant-baseline:central;font:600 16px Arial">'+html+
        '</svg><p>'+points+'</p></div>'
}

export function bindContourEditor(commit) {
    const dialog=el('contour'), plan=el('plan'), fields=['x','z','r'].map(key=>el('point-'+key))
    const slider=el('radius-range'), diameter=el('circle-diameter')
    let part,points,w,d,active,drawing,transform,drag,shape,presetName
    const history=[]
    const snapshot=()=>structuredClone({points,w,d,active,drawing,presetName})
    function record(before=snapshot()) {
        history.push(before)
        if(history.length>80) history.shift()
        presetName=null
    }
    function render(keep=null) {
        shape=outline(points,w,d)
        transform=diagram(points,w,d,shape,active,drawing)
        plan.innerHTML=transform.html
        el('blank-size').textContent='Заготовка '+w+' × '+d+' мм'
        el('circle-row').hidden=presetName!=='circle'
        if(keep!==diameter) diameter.value=w
        el('point-undo').disabled=!history.length
        el('draw-outline').textContent=drawing?'Замкнуть контур':'Нарисовать'
        el('draw-outline').disabled=drawing && points.length<3
        el('draw-outline').setAttribute('aria-pressed',String(drawing))
        el('contour-error').textContent=drawing && points.length<3?'':shape.error??''
        el('contour-apply').disabled=!!shape.error || drawing
        el('plan-hint').textContent=drawing?
            'Ставьте точки по порядку. Нажмите первую точку или «Замкнуть контур». До 32 вершин.':
            'Тяните пронумерованные точки. Нажмите на пунктирную сторону, чтобы добавить вершину. R = 0 оставляет угол острым.'
        el('plan-stats').innerHTML=shape.error || drawing?'':'<span>Площадь '+(shape.area/1e6).toLocaleString('ru-RU',{maximumFractionDigits:5})+' м²</span><span>Периметр '+mm(shape.edge.all)+' мм</span>'
        for(const button of el('shape-presets').children) button.setAttribute('aria-pressed',String(presetName===button.dataset.shape))
        el('vertices').innerHTML=points.map((p,i)=>'<button data-index="'+i+'" aria-pressed="'+(i===active)+'">'+
            (i+1)+'<small>R'+mm(p.r)+'</small></button>').join('')
        el('point-fields').hidden=!points.length
        if(!points.length) return
        const point=points[active]
        fields[0].max=w
        fields[1].max=d
        for(const field of fields) if(field!==keep) field.value=point[field.id.at(-1)]
        const limit=Math.min(10000,shape.limits?.[active]??0)
        slider.max=limit
        slider.disabled=!limit || drawing
        slider.value=point.r
        el('radius-limit').textContent=drawing?'Замкните контур':shape.limits?'До '+mm(limit)+' мм по сторонам':'Радиус в мм'
        el('point-remove').disabled=!drawing && points.length===3
        el('point-add').disabled=drawing || points.length>=32
        el('radius-all').disabled=drawing
    }
    function select(i) {
        active=i
        render()
        const list=el('vertices'),item=list.children[i]
        if(item && list.scrollHeight>list.clientHeight) {
            list.scrollTop+=item.getBoundingClientRect().top-list.getBoundingClientRect().top-(list.clientHeight-item.offsetHeight)/2
        }
    }
    function add(i,p) {
        if(points.length>=32) {
            el('contour-error').textContent='В контуре может быть до 32 вершин.'
            return
        }
        record()
        points.splice(i,0,{...p,r:0})
        select(i)
    }
    el('point-undo').onclick=()=>{
        const before=history.pop()
        if(!before) return
        ;({points,w,d,active,drawing,presetName}=before)
        render()
    }
    el('shape-presets').onclick=e=>{
        const name=e.target.closest('button')?.dataset.shape
        if(!name) return
        record()
        presetName=name
        w=part.width
        d=part.depth
        if(name==='circle') w=d=Math.min(w,d)
        points=preset(name==='circle'?'capsule':name,w,d)
        drawing=false
        select(name==='triangle'?0:2)
    }
    el('vertices').onclick=e=>{
        const button=e.target.closest('button')
        if(button) select(Number(button.dataset.index))
    }
    el('draw-outline').onclick=()=>{
        record()
        drawing=!drawing
        if(drawing) {
            points=[]
            active=-1
        }
        render()
    }
    el('point-add').onclick=()=>{
        const a=points[active],b=points[(active+1)%points.length]
        add(active+1,{x:Math.round((a.x+b.x)/2),z:Math.round((a.z+b.z)/2)})
    }
    el('point-remove').onclick=()=>{
        record()
        points.splice(active,1)
        active=Math.min(active,points.length-1)
        render()
    }
    el('radius-all').onclick=()=>{
        record()
        const r=points[active].r
        for(const p of points) p.r=r
        render()
    }
    for(const input of [...fields,slider,diameter]) {
        let initial=null
        input.onfocus=()=>{initial=snapshot()}
        input.oninput=()=>{
            if(!input.validity.valid) {
                el('contour-apply').disabled=true
                el('contour-error').textContent='Введите значение от '+input.min+' до '+input.max+' мм с шагом '+(input.step||1)+' мм.'
                return
            }
            if(initial) {record(initial);initial=null}
            if(input===diameter) {
                w=d=input.valueAsNumber
                presetName='circle'
                points=preset('capsule',w,d)
            } else {
                const key=input===slider?'r':input.id.at(-1)
                points[active][key]=input.valueAsNumber
            }
            render(input)
        }
        input.onchange=()=>{initial=snapshot()}
        input.onblur=()=>{if(!input.validity.valid) render()}
        input.onkeydown=e=>{if(e.key==='Enter') input.blur()}
    }
    function position(e) {
        const pos=new DOMPoint(e.clientX,e.clientY).matrixTransform(plan.getScreenCTM().inverse())
        const {left,top,scale}=transform
        const coord=(pixel,max)=>{
            const n=pixel/scale
            if(!e.shiftKey && Math.min(n,max-n)*scale<7) return n<max/2?0:max
            return clamp(Math.round(n),max)
        }
        return {x:coord(pos.x-left,w),z:coord(pos.y-top,d)}
    }
    plan.onpointerdown=e=>{
        if(!e.isPrimary || e.button!==0) return
        const marker=e.target.closest('[data-index]')
        if(marker) {
            const i=Number(marker.dataset.index)
            if(drawing && i===0 && points.length>=3) {
                el('draw-outline').click()
                return
            }
            active=i
            drag={before:snapshot(),id:e.pointerId,x:e.clientX,y:e.clientY}
            plan.setPointerCapture(e.pointerId)
            render()
            return
        }
        const p=position(e)
        if(drawing) return add(points.length,p)
        let nearest=-1,limit=15/transform.scale
        for(const [i,a] of points.entries()) {
            const b=points[(i+1)%points.length],dx=b.x-a.x,dz=b.z-a.z
            const t=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz),1)
            const dist=Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz)
            if(dist<limit) {nearest=i;limit=dist}
        }
        if(nearest>=0) add(nearest+1,p)
    }
    plan.onpointermove=e=>{
        if(!drag || drag.id!==e.pointerId) return
        if(!drag.moved) {
            if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<3) return
            record(drag.before)
            drag.moved=true
        }
        Object.assign(points[active],position(e))
        render()
    }
    plan.onlostpointercapture=()=>{drag=null}
    el('contour-cancel').onclick=()=>dialog.close()
    el('contour-apply').onclick=()=>{
        if(shape.error || drawing) return
        const reset=points.length===4 && preset('rectangle',w,d).every((p,i)=>p.x===points[i].x && p.z===points[i].z && points[i].r===0)
        commit(part,reset?null:points,w,d,el('same-size').checked)
        dialog.close()
    }
    return (selected,index,count)=>{
        part=selected
        w=part.width
        d=part.depth
        points=structuredClone(part.contour??preset('rectangle',w,d))
        presetName=part.contour?null:'rectangle'
        if(w===d && points.length===4 && points.every(p=>p.r===w/2 && [0,w].includes(p.x) && [0,d].includes(p.z))) presetName='circle'
        active=2
        drawing=false
        drag=null
        history.length=0
        el('contour-title').textContent='Форма и радиусы · полка №'+(index+1)
        el('same-size').checked=false
        el('same-label').hidden=count<2
        el('same-label').querySelector('span').textContent='Для всех полок '+w+' × '+d+' мм ('+count+')'
        render()
        dialog.showModal()
        dialog.scrollTop=0
    }
}
