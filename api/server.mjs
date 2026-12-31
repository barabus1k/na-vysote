import http from 'node:http'
import {createHash} from 'node:crypto'

const hook = process.env.BITRIX_WEBHOOK?.trim()
const configured = /^https:\/\/vlasov\.bitrix24\.ru\/rest\/\d+\/[\w-]+\/?$/.test(hook || '')
const origins = new Set(['https://barabus1k.github.io','https://na-vysote-qfzy.onrender.com'])
const prices = new Map([['КОД ЯСНОСТИ',9900],['КОМАНДА',29900],['СТРАТЕГИЯ',49000],['НАСТАВНИК',79000],['',0]])
const attempts = new Map(), pending = new Map()
setInterval(()=>{for(const [ip,v] of attempts) if(v.until<Date.now()) attempts.delete(ip)},60000).unref()

async function call(method,data){
  const res = await fetch(hook.replace(/\/?$/, '/')+method+'.json',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
    headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
  })
  const json=await res.json()
  if(!res.ok || json.error || json.result == null){
    console.error(method,res.status,String(json.error||'invalid_response').replace(/[^a-z0-9_]/gi,'').slice(0,55))
    throw Error('CRM rejected request')
  }
  return json.result
}

function clean(s,max){
  if(typeof s!=='string'||s.length>max) return ''
  return s.trim().replace(/[<>\[\]\x00-\x09\x0b-\x1f]/g,' ')
}
function parse(b){
  const name=clean(b.name,60).replace(/\s+/g,' ').trim()
  const contact=clean(b.contact,70)
  const topic=clean(b.topic,600)
  const plan=b.plan
  if(!name||!prices.has(plan)||!/^([a-f0-9]{32})$/.test(b.id)||b.website!==''||b.consent!==true)return
  const phone=/^\+?[\d ()-]+$/.test(contact)?contact.replace(/\D/g,''):''
  if(!/^\d{7,15}$/.test(phone)&&!/^@[a-zA-Z][\w]{3,31}$/.test(contact))return
  const tags={}
  for(const k of ['source','medium','campaign','content','term']){
    const v=clean(b['utm_'+k],150)
    if(v)tags['UTM_'+k.toUpperCase()]=v
  }
  return {name,contact,topic,plan,tags,phone,id:b.id}
}

async function submit({name,contact,topic,plan,tags,phone,id}){
  const key=createHash('sha256').update(id).digest('hex')
  const origin={ORIGINATOR_ID:'na-vysote',ORIGIN_ID:key}
  const prior=await call('crm.deal.list',{filter:origin,select:['ID','ORIGIN_ID']})
  if(!Array.isArray(prior))throw Error()
  if(prior.some(d=>d.ORIGIN_ID===key))return
  const fields={...origin,...tags,TITLE:'На высоте — '+(plan||'Бесплатный разбор')+' — '+name,
    CATEGORY_ID:0,SOURCE_ID:'WEB',SOURCE_DESCRIPTION:'Сайт «На высоте»',
    COMMENTS:['Имя: '+name,'Связь: '+contact,topic&&'Тема: '+topic,plan&&'Тариф: '+plan+' · '+prices.get(plan)+' ₽','Согласие на обработку заявки получено на сайте'].filter(Boolean).join('\n')}
  if(plan)Object.assign(fields,{OPPORTUNITY:prices.get(plan),CURRENCY_ID:'RUB'})
  let contactId
  if(phone){
    const matches=await call('crm.duplicate.findbycomm',{type:'PHONE',values:[contact],entity_type:'CONTACT'})
    contactId=matches.CONTACT?.[0]
  }else{
    const rows=await call('crm.contact.list',{filter:origin,select:['ID','ORIGIN_ID']})
    contactId=rows.find(c=>c.ORIGIN_ID===key)?.ID
  }
  if(!contactId){
    const person={...origin,NAME:name,SOURCE_ID:'WEB'}
    if(phone)person.PHONE=[{VALUE:contact,VALUE_TYPE:'MOBILE'}]
    else person.COMMENTS='Telegram: '+contact
    contactId=await call('crm.contact.add',{fields:person})
  }
  if(!(Number(contactId)>0))throw Error()
  fields.CONTACT_ID=contactId
  const deal=await call('crm.deal.add',{fields})
  if(!(Number(deal)>0))throw Error()
  console.info('Deal accepted',Number(deal))
}

http.createServer(async(req,res)=>{
  const reply=(status,ok=false)=>{
    res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'})
    res.end(JSON.stringify({ok}))
  }
  if(req.url==='/healthz'&&req.method==='GET')return reply(200,true)
  const origin=req.headers.origin
  if(!origins.has(origin)||req.url!=='/apply')return reply(403)
  res.setHeader('Access-Control-Allow-Origin',origin)
  res.setHeader('Vary','Origin')
  if(req.method==='OPTIONS'){
    res.setHeader('Access-Control-Allow-Methods','POST')
    res.setHeader('Access-Control-Allow-Headers','Content-Type')
    return reply(204)
  }
  if(req.method!=='POST'||!/^application\/json(;|$)/i.test(req.headers['content-type']||''))return reply(415)
  if(!configured)return reply(503)
  const ip=req.headers['cf-connecting-ip']||req.headers['x-forwarded-for']?.split(',').at(-1).trim()||req.socket.remoteAddress
  const now=Date.now()
  if(!(attempts.get(ip)?.until>now))attempts.set(ip,{count:0,until:now+600000})
  if(++attempts.get(ip).count>12||pending.size>=10)return reply(429)
  let data
  try{
    let raw=''
    req.setEncoding('utf8')
    for await(const part of req){raw+=part;if(raw.length>5000)return reply(413)}
    data=parse(JSON.parse(raw))
  }catch{return reply(400)}
  if(!data)return reply(400)
  try{
    if(!pending.has(data.id))pending.set(data.id,submit(data).finally(()=>pending.delete(data.id)))
    await pending.get(data.id)
    return reply(200,true)
  }catch{console.error('Submission not confirmed');return reply(502)}
}).listen(Number(process.env.PORT||10000),'0.0.0.0')
