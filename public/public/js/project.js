const byId=id=>document.getElementById(id)

export function startProject(create) {
    const form=byId('project-start')
    const error=form.querySelector('[role=alert]')
    form.oninput=()=>error.textContent=''
    return new Promise(resolve=>{
        form.onsubmit=event=>{
            event.preventDefault()
            try {
                const values=Object.fromEntries(new FormData(form))
                const project=create(values)
                form.parentElement.remove()
                resolve(project)
            } catch(e) {
                if(!(e instanceof RangeError)) throw e
                error.textContent=e.message
            }
        }
    })
}

export function table(columns,rows) {
    return '<div class="scroll-table"><table><thead><tr>'+columns.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+
        rows.map(row=>'<tr>'+row.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
}

export function bindProject({store,update}, config, isDirty, onSaved, report) {
    let updateUrl=update, toastTimer
    byId('print').onclick=()=>window.print()
    for(const id of ['details','estimate']) byId(id).onclick=()=>report(id)
    for(const close of document.querySelectorAll('.close')) close.onclick=()=>close.closest('dialog').close()
    byId('save').onclick=()=>{
        byId('save-error').textContent=''
        byId('copy').hidden=!updateUrl
        byId('save-dialog').showModal()
    }
    byId('project-form').onsubmit=async e=>{
        e.preventDefault()
        const create=!updateUrl||e.submitter===byId('copy')
        const buttons=e.target.querySelectorAll('button')
        buttons.forEach(b=>b.disabled=true)
        const title=byId('title').value.trim()
        try {
            const response=await fetch(create?store:updateUrl,{
                method:create?'POST':'PATCH',
                headers:{'X-CSRF-TOKEN':document.querySelector('[name="csrf-token"]').content,'Content-Type':'application/json','Accept':'application/json'},
                body:JSON.stringify({order_id:byId('order').value||null,title,settings:config})
            })
            if(!response.ok) {
                byId('save-error').textContent=response.status===422?(await response.json()).message:'Не удалось сохранить. Проверьте доступ к CRM и повторите попытку.'
                return
            }
            updateUrl=(await response.json()).url
            history.replaceState(null,'',updateUrl)
            byId('project-name').textContent=title
            byId('save-dialog').close()
            onSaved()
            byId('toast').textContent='Проект сохранён в «Мои проекты»'
            byId('toast').hidden=false
            clearTimeout(toastTimer)
            toastTimer=setTimeout(()=>byId('toast').hidden=true,2800)
        } catch {
            byId('save-error').textContent='Нет связи с CRM. Повторите сохранение.'
        } finally {buttons.forEach(b=>b.disabled=false)}
    }
    window.addEventListener('beforeunload',event=>{
        if(isDirty()){event.preventDefault();event.returnValue=true}
    })
}
