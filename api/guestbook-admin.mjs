import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { get, list } from '@vercel/blob';
import { MAX_PEOPLE, SIDES } from './rsvp.mjs';

const PAGE = '/guestbook-admin', COOKIE = '__Host-wedding-notes', AGE = 8*60*60;
const EDITIONS = {main:'기본판',friend:'친구용',sample1:'샘플 1',sample2:'샘플 2'};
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
const stamp = new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'});
function page(inner,{status=200,script=''}={}) {
  const nonce=randomBytes(18).toString('base64');
  return new Response(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>우리에게 온 축하</title><style>
  *{box-sizing:border-box}body{margin:0;background:#f2ede4;color:#312b23;font:16px/1.65 system-ui,sans-serif;overflow-wrap:anywhere}main{max-width:760px;margin:auto;padding:32px 18px 56px}.kicker{letter-spacing:.18em;color:#675742;font-size:.77rem}h1{font:clamp(2rem,7vw,3.4rem)/1.2 Georgia,serif;margin:9px 0 15px}p{margin:0 0 12px}.box,article{background:#fffcf5;border:1px solid #d8cebd;border-radius:14px;padding:20px;margin:12px 0}label{display:block;font-weight:650}input,select,button{font:inherit;padding:9px 12px;border-radius:9px;border:1px solid #87775f;background:#fffdf9;color:inherit;min-height:44px}input{width:100%;margin:5px 0 12px}button{cursor:pointer}.primary{background:#433a2f;color:#fffaf1;border-color:#433a2f}.sub,time{color:#655d51;font-size:.89rem}.toolbar,.meta{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}.toolbar form{margin:0}.filters>*{flex:1}.filters input{margin:0;min-width:13ch}h2{font-size:1.13rem;margin:0}.tag{background:#eee7d9;border-radius:99px;padding:1px 9px;margin-left:5px}.message{white-space:pre-wrap;margin:12px 0 0}[hidden]{display:none!important}.alert{color:#8b321d}.empty{padding:20px 0}.big{font-size:1.1rem;margin:8px 0 0}.big strong{font-size:1.9rem;font-weight:650}.sums{display:grid;grid-template-columns:repeat(3,1fr);gap:8px 16px;margin:12px 0}.sums dt{color:#655d51;font-size:.89rem}.sums dd{margin:0;font-weight:650}details{border-top:1px solid #d8cebd}summary{cursor:pointer;padding:9px 0}.names{list-style:none;margin:0;padding:0 0 10px}.names li{display:flex;justify-content:space-between;gap:16px;padding:5px 0}.names li span+span{white-space:nowrap}a{color:inherit}button:focus-visible,input:focus-visible,select:focus-visible,a:focus-visible,summary:focus-visible{outline:2px solid #5b6946;outline-offset:3px}</style></head><body><main><p class="kicker">JI HONG &amp; YOOJIN · PRIVATE</p><h1>우리에게 온 축하</h1>${inner}</main>${script?'<script nonce="'+nonce+'">'+script+'</script>':''}</body></html>`,{
  status,headers:{...protections,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-"+nonce+"'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'"},
  });
}
const login = (notify='',status=200) => page(`<p class="sub">두 사람만 보는 덕담 모음입니다.</p><div class="box">${notify?'<p role="alert" class="alert">'+escape(notify)+'</p>':''}<form method="post" action="${PAGE}"><input type="hidden" name="action" value="login"><label for="p">관리 비밀번호</label><input id="p" type="password" name="password" maxlength="128" required autocomplete="current-password"><button class="primary">덕담 모아보기</button></form></div>`,{status});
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
    const result=await listFiles({prefix:folder+'/',limit:Math.min(100,600-files.length),cursor});
    files.push(...result.blobs);
    hasMore=!!result.hasMore&&!!result.cursor; cursor=result.cursor;
  }while(hasMore&&files.length<600);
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
function tally(rows){
  const coming=rows.filter(r=>r.attend), people=list=>list.reduce((n,r)=>n+r.people,0);
  const groups=[...Object.entries(SIDES),[undefined,'이름 없이 온']].map(([side,label])=>({side,label,list:rows.filter(r=>r.side===side)}));
  return `<p class="big"><strong>${people(coming)}명</strong> 참석</p><p class="sub">참석 답 ${coming.length}건 · 불참 답 ${rows.length-coming.length}건</p><dl class="sums">${
    groups.slice(0,2).map(g=>`<div><dt>${g.label}</dt><dd>${people(g.list.filter(r=>r.attend))}명</dd></div>`).join('')
  }<div><dt>식사</dt><dd>${people(coming.filter(r=>r.meal))}명</dd></div></dl>${groups.filter(g=>g.list.length).map(g=>
    `<details><summary>${g.label} 답 ${g.list.length}건 보기</summary><ul class="names">${g.list.map(r=>
      `<li><span>${escape(r.name??'이름 없음')}</span><span class="${r.attend?'':'sub'}">${r.attend?r.people+'명'+(r.meal===undefined?'':r.meal?' · 식사':' · 식사 안 함'):'불참'}</span></li>`).join('')}</ul></details>`).join('')}`;
}
function attendance(found){
  if(!found)return '<section class="box"><h2>참석 여부</h2><p class="sub">참석 답을 불러오지 못했어요. 잠시 후 새로고침해 주세요.</p></section>';
  const {rows,failed,hasMore}=found, kind=r=>Object.hasOwn(EDITIONS,r.edition)?r.edition:'main';
  return `<section class="box"><h2>참석 여부</h2>${['all',...Object.keys(EDITIONS)].map(e=>`<div data-tally="${e}"${e==='all'?'':' hidden'}>${tally(e==='all'?rows:rows.filter(r=>kind(r)===e))}</div>`).join('')}${failed||hasMore?'<p class="sub">일부 답을 불러오지 못했어요. 숫자가 실제보다 적을 수 있어요.</p>':''}</section>`;
}
const filters=`const q=document.getElementById('search'), f=document.getElementById('edition'), n=document.getElementById('count'), z=document.getElementById('empty-filter'), rows=[...document.querySelectorAll('article')];function update(){let k=0;const term=q.value.trim().toLocaleLowerCase('ko');for(const r of rows){r.hidden=!!((f.value!=='all'&&f.value!==r.dataset.edition)||(term&&!r.textContent.toLocaleLowerCase('ko').includes(term)));if(!r.hidden)k++;}n.textContent=k+'건';for(const t of document.querySelectorAll('[data-tally]'))t.hidden=t.dataset.tally!==f.value;z.hidden=k!==0||rows.length===0;}q.addEventListener('input',update);f.addEventListener('change',update);`;
function dashboard({rows,failed,hasMore},found){
  const body=rows.map(row=>{
    const kind=Object.hasOwn(EDITIONS,row.edition)?row.edition:'main', label=EDITIONS[kind];
    return `<article data-edition="${kind}"><div class="meta"><h2>${escape(row.name)}</h2><span class="sub"><time datetime="${escape(row.receivedAt)}">${stamp.format(new Date(row.receivedAt))}</time><span class="tag">${label}</span></span></div><p class="message">${escape(row.message)}</p></article>`;
  }).join('');
  return page(`${attendance(found)}<div class="toolbar"><p class="sub">받은 덕담 <strong id="count" role="status">${rows.length}건</strong> · 최신순</p><form method="post" action="${PAGE}"><input type="hidden" name="action" value="logout"><button>로그아웃</button></form></div><div class="toolbar filters"><input id="search" type="search" aria-label="이름이나 내용 검색" placeholder="이름이나 내용 검색"><select id="edition" aria-label="청첩장 버전"><option value="all">모든 버전</option>${Object.entries(EDITIONS).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></div>${failed||hasMore?'<p class="sub">일부 덕담을 불러오지 못했거나 표시 한도에 도달했어요. 잠시 후 새로고침하거나 Vercel 저장소에서 확인해 주세요.</p>':''}${body||'<p class="empty">'+(failed?'덕담을 불러오지 못했어요.':'아직 도착한 덕담이 없어요.')+'</p>'}<p id="empty-filter" class="empty" hidden>검색 조건에 맞는 덕담이 없어요.</p>`,{script:filters});
}
export function makeAdmin({secret=()=>process.env.GUESTBOOK_ADMIN_PASSWORD,listFiles=list,readFile=get}={}){
  return async request=>{
    const url=new URL(request.url), key=secret();
    if(!key||key.length<24)return page('<p>관리 페이지 인증이 아직 설정되지 않았어요.</p>',{status:503});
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
    catch{return page('<p>저장소에 연결하지 못했어요. 잠시 후 새로고침해 주세요.</p>',{status:503});}
  };
}
export default {fetch:makeAdmin()};
