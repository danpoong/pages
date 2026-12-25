import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { get, list } from '@vercel/blob';
import { MAX_PEOPLE, SIDES } from './rsvp.mjs';

const PAGE = '/guestbook-admin', COOKIE = '__Host-wedding-notes', AGE = 8*60*60;
// sample1 is the invitation at the bare domain; "main" is the page that was there before it.
const EDITIONS = {sample1:'메인',sample2:'샘플 2',friend:'친구용',main:'예전 버전'};
const LIMIT = 600;
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const equal = (left,right) => timingSafeEqual(...[left,right].map(s=>createHash('sha256').update(s).digest()));
const sign = (key,data) => createHmac('sha256',key).update('wedding-notes/v1:'+data).digest('base64url');
const cookie = (value,age) => COOKIE+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+age;
// Referrer-Policy must not be no-referrer: browsers then send "Origin: null" with the login form and it is refused.
const protections = {
  'Cache-Control':'private, no-store, max-age=0', 'CDN-Cache-Control':'no-store',
  'Vercel-CDN-Cache-Control':'no-store', 'X-Robots-Tag':'noindex, nofollow, noarchive',
  'Referrer-Policy':'same-origin', 'X-Content-Type-Options':'nosniff', 'X-Frame-Options':'DENY',
};
const stamp = new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',hour:'numeric',minute:'2-digit'});
// The look lives in admin/ and is served from /assets/admin/.
function page(inner,{status=200,view='enter'}={}) {
  const photo=(size)=>'/assets/photos/lap-'+size+'.webp';
  return new Response(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>우리에게 온 축하</title><meta name="theme-color" content="#ffffff"><link rel="stylesheet" href="/assets/admin/style.css"></head><body class="${view}">
<div class="photo"><img src="${photo(1080)}" srcset="${photo(640)} 640w, ${photo(1080)} 1080w, ${photo(1568)} 1568w" sizes="(min-width: 900px) ${view==='enter'?54:38}vw, 100vw" width="1568" height="2352" alt=""></div>
<main>${inner}</main>
<script src="/assets/admin/app.js"></script></body></html>`,{
  status,headers:{...protections,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'self'; script-src 'self'; font-src 'self'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'"},
  });
}
const login = (notify='',status=200) => page(`<h1>우리에게 온 축하</h1>
<form method="post" action="${PAGE}"><input type="hidden" name="action" value="login"><div class="card"><label for="p">비밀번호</label><input id="p" type="password" name="password" maxlength="128" required autocomplete="current-password" autocapitalize="none" spellcheck="false"${notify?' aria-describedby="alert"':''}><button type="button" hidden>보기</button></div>${notify?'<p class="alert" id="alert" role="alert">'+escape(notify)+'</p>':''}<button class="send">들어가기</button></form>`,{status});
const trouble = text => page(`<h1>우리에게 온 축하</h1><p class="lead">${text}</p><p><a class="send" href="${PAGE}">다시 열기</a></p>`,{status:503});
function redirect(value){return new Response(null,{status:303,headers:{...protections,Location:PAGE,'Set-Cookie':value}});}
function isSession(request,key,host) {
  const value=(request.headers.get('cookie')??'').split(/;\s*/).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);
  const m=value?.match(/^(\d{10})\.([A-Za-z0-9_-]{24})\.([A-Za-z0-9_-]{43})$/);
  if(!m)return false;
  const now=Math.floor(Date.now()/1000), expiry=Number(m[1]);
  return expiry>now&&expiry<=now+AGE&&equal(m[3],sign(key,host+':'+m[1]+'.'+m[2]));
}
async function boundedForm(request){
  if(!request.body||Number(request.headers.get('content-length'))>2048)return null;
  const reader=request.body.getReader(), decoder=new TextDecoder();
  let total=0, data='';
  try{
    while(true){
      const {value,done}=await reader.read();if(done)break;
      total+=value.byteLength;if(total>2048){await reader.cancel();return null;}
      data+=decoder.decode(value,{stream:true});
    }
    return new URLSearchParams(data+decoder.decode());
  }finally{reader.releaseLock();}
}
async function stored(folder,accept,listFiles,readFile){
  let cursor,hasMore=false;
  const files=[], name=new RegExp('^'+folder+'/[a-f0-9]{64}\\.json$');
  do{
    const result=await listFiles({prefix:folder+'/',limit:Math.min(100,LIMIT-files.length),cursor});
    files.push(...result.blobs);
    hasMore=!!result.hasMore&&!!result.cursor; cursor=result.cursor;
  }while(hasMore&&files.length<LIMIT);
  const unique=[...new Map(files.filter(f=>name.test(f.pathname)).map(f=>[f.pathname,f])).values()];
  const rows=[];let failed=0,next=0;
  await Promise.all(Array.from({length:Math.min(10,unique.length)},async()=>{
    while(next<unique.length){
      const item=unique[next++];
      try{
        const blob=await readFile(item.pathname,{access:'private',useCache:false});
        if(!blob?.stream)throw Error();
        const row=await new Response(blob.stream).json();
        if(!accept(row)||!Number.isFinite(Date.parse(row.receivedAt)))throw Error();
        rows.push({...row,file:item.pathname});
      }catch{failed++;}
    }
  }));
  rows.sort((a,b)=>Date.parse(b.receivedAt)-Date.parse(a.receivedAt));
  return {rows,failed,hasMore};
}
async function messages(listFiles,readFile){
  const found=await stored('messages',row=>typeof row.name==='string'&&typeof row.message==='string',listFiles,readFile);
  found.rows=found.rows.filter(row=>!(row.name==='접수 테스트 (김닷)'&&row.message==='덕담 저장 확인용입니다. 실제 하객 메시지가 아닙니다.'));
  return found;
}
// Answers sent before names were asked for have no name or side. One is dropped
// once the same phone has answered again with a name.
async function answers(listFiles,readFile){
  const found=await stored('rsvp',row=>(row.attend===false||(row.attend===true&&Number.isInteger(row.people)&&row.people>0&&row.people<=MAX_PEOPLE))&&
    (row.name===undefined||(typeof row.name==='string'&&Object.hasOwn(SIDES,row.side))),listFiles,readFile);
  const named=new Set(found.rows.map(r=>r.phone&&'rsvp/'+r.phone+'.json'));
  found.rows=found.rows.filter(r=>r.name!==undefined||!named.has(r.file));
  return found;
}
const edition = row => Object.hasOwn(EDITIONS,row.edition)?row.edition:'main';
const missing = (what,{failed,hasMore}) => (failed?`<p class="tell">${what} ${failed}건을 불러오지 못했어요. 잠시 후 새로고침해 주세요.</p>`:'')+(hasMore?`<p class="tell">${what}이 많아 ${LIMIT}건까지만 보여요.</p>`:'');
const search = (id,hint) => `<div class="search" hidden><svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="7.5" cy="7.5" r="6"/><path d="M12 12l5 5"/></svg><input id="${id}" type="search" aria-label="${hint}" placeholder="${hint}" autocomplete="off" enterkeyhint="search"></div>`;
const nothing = (rows,none) => `<p class="empty" role="status"${rows.length?' hidden':''}>${rows.length?'찾는 내용이 없어요.':none}</p>`;
function words(found,several){
  return `<section id="words" aria-label="덕담">${found.rows.length?search('find','이름이나 내용 찾기'):''}${missing('덕담',found)}<ol class="notes">${found.rows.map(row=>
    `<li data-edition="${edition(row)}"><p class="message">${escape(row.message)}</p><p class="from"><strong>${escape(row.name)}</strong>${several&&edition(row)!=='sample1'?'<span>'+EDITIONS[edition(row)]+'</span>':''}<time datetime="${escape(row.receivedAt)}">${stamp.format(new Date(row.receivedAt))}</time></p></li>`).join('')}</ol>${nothing(found.rows,found.failed?'덕담을 불러오지 못했어요.':'아직 도착한 덕담이 없어요.')}</section>`;
}
const total = (rows,side,key) => rows.reduce((n,r)=>n+(r.attend&&(side==='all'||(r.side??'none')===side)&&(key==='people'||r.meal)?r.people:0),0);
function guests(found){
  if(!found)return '<section id="guests" aria-label="참석"><p class="empty">참석 답을 불러오지 못했어요. 잠시 후 새로고침해 주세요.</p></section>';
  const {rows}=found, cell=(side,key)=>`<td><span data-sum="${side} ${key}">${total(rows,side,key)}</span>`;
  const sides=[...Object.entries(SIDES),...(rows.some(r=>!r.side)?[['none','이름 없음']]:[])];
  const list=(label,part)=>part.length?`<h2>${label} <span>${part.length}</span>건</h2><ul class="names">${part.map(r=>
    `<li data-edition="${edition(r)}" data-side="${r.side??'none'}" data-people="${r.attend?r.people:0}" data-meal="${r.meal?1:''}"><strong>${escape(r.name??'이름 없음')}</strong>${r.side?'<span>'+SIDES[r.side]+'</span>':''}<b>${
      r.attend?r.people+'명'+(r.meal===undefined?'':r.meal?' · 식사':' · <i>식사 안 함</i>'):'<i>불참</i>'}</b></li>`).join('')}</ul>`:'';
  return `<section id="guests" aria-label="참석">${missing('참석 답',found)}<table><thead><tr><th><span class="sr">구분</span></th><th scope="col">참석</th><th scope="col">식사</th></tr></thead><tbody><tr class="all"><th scope="row">모두</th>${cell('all','people')}<small>명</small></td>${cell('all','meal')}<small>명</small></td></tr>${
    sides.map(([side,label])=>`<tr><th scope="row">${label}</th>${cell(side,'people')}명</td>${side==='none'?'<td>–</td>':cell(side,'meal')+'명</td>'}</tr>`).join('')}</tbody></table>${
    rows.length?`<div class="pick" role="radiogroup" aria-label="신랑측 또는 신부측" hidden>${[['all','전체'],...Object.entries(SIDES)].map(([side,label],i)=>`<label><input type="radio" name="side" value="${side}"${i?'':' checked'}><span>${label}</span></label>`).join('')}</div>${search('who','이름 찾기')}`:''
  }${list('참석',rows.filter(r=>r.attend))}${list('불참',rows.filter(r=>!r.attend))}${nothing(rows,'아직 도착한 답이 없어요.')}</section>`;
}
function dashboard(notes,found){
  const used=new Set([...notes.rows,...(found?.rows??[])].map(edition)), several=used.size>1;
  return page(`<h1 class="sr">우리에게 온 축하</h1><nav class="bar"><a href="#words">덕담 <span id="note-count">${notes.rows.length}</span></a><a href="#guests">참석 ${found?`<span data-sum="all people">${total(found.rows,'all','people')}</span>`:''}</a>${
    several?`<div class="from-where" hidden><select aria-label="어느 청첩장에서 왔는지"><option value="all">전체</option>${Object.entries(EDITIONS).filter(([k])=>used.has(k)).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></div>`:''
  }</nav>${words(notes,several)}${guests(found)}<form class="out" method="post" action="${PAGE}"><input type="hidden" name="action" value="logout"><button>로그아웃</button></form>`,{view:'inside'});
}
export function makeAdmin({secret=()=>process.env.GUESTBOOK_ADMIN_PASSWORD,listFiles=list,readFile=get}={}){
  return async request=>{
    const url=new URL(request.url), key=secret();
    if(!key||key.length<24)return trouble('비밀번호가 아직 설정되지 않았어요.');
    if(request.method==='POST'){
      if(request.headers.get('origin')!==url.origin)return login('이 페이지를 다시 열고 시도해 주세요.',403);
      if(request.headers.get('content-type')?.split(';')[0].toLowerCase()!=='application/x-www-form-urlencoded')return login('잘못된 요청이에요.',415);
      let form;try{form=await boundedForm(request);}catch{}
      if(!form)return login('잘못된 요청이에요.',400);
      if(form.get('action')==='logout')return redirect(cookie('',0));
      if(form.get('action')!=='login'||!equal(form.get('password')??'',key))return login('비밀번호를 확인해 주세요.',401);
      const data=(Math.floor(Date.now()/1000)+AGE)+'.'+randomBytes(18).toString('base64url');
      return redirect(cookie(data+'.'+sign(key,url.host+':'+data),AGE));
    }
    if(request.method!=='GET')return new Response(null,{status:405,headers:{...protections,Allow:'GET, POST'}});
    if(!isSession(request,key,url.host))return login();
    try{
      const [notes,found]=await Promise.all([messages(listFiles,readFile),answers(listFiles,readFile).catch(()=>null)]);
      return dashboard(notes,found);
    }
    catch{return trouble('잠시 연결이 되지 않아요.');}
  };
}
export default {fetch:makeAdmin()};
