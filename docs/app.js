const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const cases=[
['Дело идёт, а интерес пропал','Когда тебе в последний раз было интересно в своём деле?','Раньше ты придумывал продукты, а теперь неделя уходит на согласования. Возможно, тебя утомляет именно новая роль.','Передай одно согласование коллеге. В освободившееся время обсуди новую идею с клиентом.'],
['Есть силы, но нет цели','На что ты потратил бы свободный рабочий день?','Если в голову приходят сразу пять проектов, попробуй выяснить, какой из них тебе интереснее продолжать.','Выдели час на один проект и запиши, что захотелось сделать дальше.'],
['Решение всё время откладывается','Какой информации тебе не хватает для выбора?','Допустим, ты думаешь о запуске услуги и сомневаешься, будет ли спрос. Что можно узнать до запуска?','Позвони двум клиентам и спроси, как они решают эту задачу сейчас.']]
cases.forEach(([name,q,text,step],i)=>{let b=document.createElement('button');b.textContent=name;b.onclick=()=>{all('#choices button').forEach(x=>x.setAttribute('aria-pressed',x===b));$('article').innerHTML='<h3>'+q+'</h3><p>'+text+'</p><small>Первый шаг</small><p>'+step+'</p>'};$('#choices').append(b);if(!i)b.click()})
const plans=[['Команда',0,'Работа над своей целью с поддержкой группы и тренера.'],['Стратегия',3,'Личные разборы помогут пересмотреть план по ходу работы.'],['Наставник',6,'Вадим сопровождает тебя и между встречами в чате и по звонку.']]
for(const [name,n,desc] of plans){$('#cards').insertAdjacentHTML('beforeend','<div><h3>'+name+'</h3><b>'+(n?n+' '+(n===3?'личные встречи':'личных встреч'):'Без личных встреч')+'</b><p>'+desc+'</p><button data-join="'+name+'">Выбрать формат ↗</button></div>')}
$('#meetings').textContent=plans.map(([name,n])=>'«'+name+'» — '+(3+n)+' всего, из них личных — '+n+'.').join(' ')
$('.checks').onchange=()=>{let n=all('.checks :checked').length;$('#feedback').textContent=n?'Выбрано '+n+' из 4. '+(n>1?'Начни с ситуации, которая забирает больше всего времени.':'Вспомни последний такой случай и принеси его на разбор.'):'Можно выбрать несколько вариантов.'}
$('#quest').onchange=()=>$('output').textContent='Выполнено '+all('#quest :checked').length+' из 3'
function menu(open){$('#links').classList.toggle('open',open);$('#menu').setAttribute('aria-expanded',open);$('#menu').textContent=open?'×':'☰'}
$('#menu').onclick=()=>menu(!$('#links').classList.contains('open'));$('#links').onclick=()=>menu(false)
const modal=$('dialog'),f=$('form'),phone=$('[type=tel]')
all('[data-join]').forEach(b=>b.onclick=()=>{menu(false);$('#title').textContent='Бесплатный разбор'+(b.dataset.join?' · '+b.dataset.join:'');f.hidden=false;$('#success').hidden=true;modal.showModal()})
$('.close').onclick=()=>modal.close();modal.onclose=()=>{f.reset();phone.setCustomValidity('')}
phone.oninput=()=>phone.setCustomValidity('')
f.onsubmit=e=>{e.preventDefault();if(!/^[+\d ()-]+$/.test(phone.value)||!/^\d{10,15}$/.test(phone.value.replace(/\D/g,''))){phone.setCustomValidity('Введи номер из 10–15 цифр');phone.reportValidity();return}f.hidden=true;$('#success').hidden=false}

const valley=$('.valley'), layers=all('.summits i'), scene=$('.scene')
const desktop=matchMedia('(min-width:1001px)'), reduce=matchMedia('(prefers-reduced-motion: reduce)')
let frame
function paintMountains(){
  frame=0
  if(!desktop.matches){scene.style.transform='';return}
  const y=scrollY, h=$('.hero').offsetHeight, t=Math.max(0,y-h*.38)
  valley.style.opacity=Math.min(1,t/(h*.55))
  scene.style.transform='translateY('+(reduce.matches?0:Math.min(y,h)*.11)+'px)'
  layers.forEach((layer,i)=>{
    const shift=reduce.matches?0:Math.sin(t/[750,480,310][i%3]+i*.82)*[6,10,14][i%3]
    layer.style.transform='translate3d(0,'+shift+'vh,0)'
  })
}
function updateMountains(){if(!frame)frame=requestAnimationFrame(paintMountains)}
addEventListener('scroll',updateMountains,{passive:true})
addEventListener('resize',updateMountains)
reduce.addEventListener('change',updateMountains)
paintMountains()
