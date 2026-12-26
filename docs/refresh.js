// Pick up a new GitHub Pages deployment without interrupting an open form.
if (location.hostname.endsWith('.github.io')) {
  let revision, pending=false, busy=false
  async function checkRelease(){
    if (busy || document.hidden) return
    busy=true
    try {
      const result=await fetch('./release.json',{cache:'no-store'})
      if(!result.ok) return
      const {sha}=await result.json()
      if(!sha) return
      if(revision && revision!==sha) pending=true
      revision=sha
      if(pending&&!document.querySelector('dialog[open],input:checked,details:focus-within')) location.reload()
    }catch{}finally{busy=false}
  }
  checkRelease()
  setInterval(checkRelease,30000)
  document.addEventListener('visibilitychange',checkRelease)
}
