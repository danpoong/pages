import { put } from '@vercel/blob/client';
import { count, batches, types, validFile, fileSize } from './config.mjs';

const $=s=>document.querySelector(s);
const form=$('form'), sender=$('#sender'), picker=$('#picker'), choose=$('#choose');
const send=$('.send'), summary=$('#summary'), warning=$('#warning');
const {edition,midnight:opens,close:closes,now,photoState,preview,previewQuery}=invitationTime;
const entries=[];
let busy=false, timer, serverClosed=false;
$('.return').search=previewQuery;
picker.accept=Object.keys(types).join(',');
function refresh() {
  clearTimeout(timer);
  const early=photoState()==='early', live=photoState()==='open'&&!serverClosed;
  $('#notice').textContent=early?'예식 당일 0시부터 보내실 수 있어요.':
    !live?'접수가 마감되었어요. 함께해 주셔서 감사합니다.':'';
  form.hidden=!live&&!entries.length;
  const left=entries.filter(e=>!e.done);
  sender.readOnly=busy||entries.some(e=>e.started);
  choose.disabled=busy||!live||entries.length>=count;
  choose.querySelector('span').textContent=entries.length?'파일 추가 ('+entries.length+' / '+count+')':'업로드';
  entries.forEach(e=>{e.remove.hidden=busy||e.done;});
  send.disabled=busy||(!live&&left.length>0)||!entries.length;
  const completed=entries.length-left.length;
  summary.textContent=busy?'전체 '+entries.length+'개 중 '+completed+'개 완료':
    entries.length&&!left.length?(preview?'미리보기 완료':'소중한 순간을 선물해 주셔서 감사합니다.'):
    left.some(e=>e.started)?completed+'개 완료 · '+left.length+'개 남음':'';
  send.textContent=busy?'보내는 중…':entries.length&&!left.length?'다시 고르기':
    left.some(e=>e.started)?'남은 '+left.length+'개 다시 보내기':left.length?left.length+'개 선물 보내기':'선물 보내기';
  const next=early?opens:closes;
  if(next>now())timer=setTimeout(refresh,Math.min(86400000,next-now()));
}
window.addEventListener('pageshow',refresh);
document.addEventListener('visibilitychange',refresh);
window.addEventListener('beforeunload',e=>{
  if(busy&&!preview){e.preventDefault();e.returnValue='';}
});

// Decode only thumbnails near the visible part of the scrollable list.
const thumbnails=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(changes=>{
  for(const {target,isIntersecting} of changes) {
    if(isIntersecting){
      if(!target.hasAttribute('src'))target.src=target.dataset.url;
    }else if(target.hasAttribute('src')){
      target.removeAttribute('src');
      if(target.tagName==='VIDEO')target.load();
    }
  }
},{root:$('#files'),rootMargin:'100px 0px'});
function discard(entry) {
  thumbnails?.unobserve(entry.media);
  URL.revokeObjectURL(entry.url);
  entry.row.remove();
  entries.splice(entries.indexOf(entry),1);
}
function add(file,type) {
  const video=type.startsWith('video/'), url=URL.createObjectURL(file);
  const row=document.createElement('li'), media=document.createElement(video?'video':'img');
  row.innerHTML='<div><b></b><span></span><progress hidden max="100"></progress></div><button type="button">제외</button>';
  row.querySelector('b').textContent=file.name;
  const state=row.querySelector('span'), progress=row.querySelector('progress'), remove=row.querySelector('button');
  state.textContent=(video?'영상':'사진')+' · '+fileSize(file.size);
  progress.setAttribute('aria-label',file.name+' 전송률');
  remove.setAttribute('aria-label',file.name+' 제외');
  if(video){media.muted=true;media.playsInline=true;media.controls=true;media.preload='metadata';}
  else {media.alt='';media.decoding='async';media.loading='lazy';}
  media.onerror=()=>{
    if(!media.hasAttribute('src'))return;
    thumbnails?.unobserve(media);
    const kind=document.createElement('span');
    kind.className='file-kind';
    kind.textContent=types[type].toUpperCase();
    media.replaceWith(kind);
    if(!entry.started)state.textContent='이 기기에서 미리보기 불가';
  };
  const entry={file,url,row,media,state,progress,remove,info:{type,size:file.size,id:crypto.randomUUID()}};
  entries.push(entry);
  row.prepend(media);
  $('#files').append(row);
  media.dataset.url=url;
  if(thumbnails)thumbnails.observe(media);
  else media.src=url;
  remove.onclick=()=>{discard(entry);warning.textContent='';refresh();};
}
choose.onclick=()=>picker.click();
picker.onchange=()=>{
  warning.textContent='';
  for(const file of picker.files) {
    if(entries.length>=count){warning.textContent='한 번에 '+count+'개까지 고를 수 있어요.';break;}
    const ext=file.name.split('.').pop().toLowerCase();
    const type=file.type||Object.keys(types).find(t=>types[t]===ext);
    if(!validFile({type,size:file.size})){
      warning.textContent='형식이나 용량을 확인해 주세요. JPG, PNG, WebP, HEIC, HEIF, MP4, MOV만 보낼 수 있어요.';
      continue;
    }
    if(entries.some(e=>e.file.name===file.name&&e.file.size===file.size&&e.file.lastModified===file.lastModified)){
      warning.textContent='이미 고른 파일은 한 번만 추가했어요.';
      continue;
    }
    add(file,type);
  }
  picker.value='';
  refresh();
};

async function api(action,items) {
  const response=await fetch('/api/guestphoto',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action,edition,name:sender.value.trim(),files:items.map(e=>e.info)})});
  if(response.status===410)serverClosed=true;
  if(!response.ok)throw Object.assign(Error(),{status:response.status});
  return response.json();
}
async function transfer(entry,grant) {
  const {progress,state,info,file}=entry;
  const update=percent=>{
    progress.hidden=false;
    progress.value=percent;
    state.textContent=percent===100?'확인 중…':Math.floor(percent)+'%';
  };
  const list=$('#files');
  if(entry.row.offsetTop<list.scrollTop||entry.row.offsetTop+entry.row.offsetHeight>list.scrollTop+list.clientHeight)
    list.scrollTop=entry.row.offsetTop;
  update(0);
  try {
    if(preview) {
      const steps=entries.length>10?1:8;
      for(let i=1;i<=steps;i++){await new Promise(r=>setTimeout(r,90));update(i*100/steps);}
    } else {
      // A previous request can reach storage even if the phone loses the reply.
      // Confirm it before attempting another immutable upload.
      if(entry.attempted){
        try { await api('finish',[entry]);entry.done=true; }
        catch(error){if(error.status!==404)throw error;}
      }
      if(!entry.done){
        entry.attempted=true;
        await put(grant.path,file,{access:'private',token:grant.token,contentType:info.type,
          onUploadProgress:({percentage})=>update(percentage)});
        update(100);
        await api('finish',[entry]);
      }
    }
    entry.done=true;
    state.textContent=preview?'미리보기 완료':'전송 완료';
  } catch(error) {
    state.textContent=error.status===422?'파일 형식을 확인해 주세요.':'전송하지 못했어요.';
  } finally {progress.hidden=true;refresh();}
}
form.onsubmit=async event=>{
  event.preventDefault();
  if(busy)return;
  const left=entries.filter(e=>!e.done);
  warning.textContent='';
  if(!left.length){entries.slice().forEach(discard);refresh();choose.click();return;}
  if(!sender.value.trim()){warning.textContent='성함을 적어 주세요.';sender.focus();return;}
  if(photoState()!=='open'||serverClosed){refresh();return;}
  busy=true;
  left.forEach(e=>{e.started=true;});
  refresh();
  try {
    for(const batch of batches(left)){
      const grants=preview?[]:(await api('start',batch)).uploads;
      for(const [i,entry] of batch.entries()){
        if(serverClosed)return;
        await transfer(entry,grants[i]);
      }
    }
  } catch {
    if(!serverClosed)warning.textContent='잠시 후 다시 시도해 주세요.';
  } finally {busy=false;refresh();}
};
refresh();
