import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { makePhotos } from '../api/guestphoto.mjs';
import { makeAdmin } from '../api/guestbook-admin.mjs';
import { opens, closes, count, batches, batchSize, photoMB, videoMB } from '../guestphoto/config.mjs';

const origin='https://example.org', name='테스트 <하객>', secret=randomUUID();
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
const file=()=>({id:randomUUID(),type:'image/png',size:png.length});
function post(action,files,from=origin){
  return new Request(origin+'/api/guestphoto',{method:'POST',headers:{origin:from,'Content-Type':'application/json'},
    body:JSON.stringify({action,name,files})});
}
test('Korean midnight, limits, origin and immutable private grants',async()=>{
  let time=opens-1;
  const api=makePhotos({now:()=>time,key:()=>secret,issue:async ({token,...grant})=>grant});
  const start=files=>api(post('start',files)), item=file();
  assert.equal((await start([item])).status,410);
  time=opens;
  assert.equal((await api(post('start',[item],'https://invalid.example'))).status,403);
  for(const group of [[],Array.from({length:batchSize+1},file),[item,item],[{...item,size:photoMB*1e6+1}],
    [{...item,type:'text/html'}],[{...item,type:'video/mp4',size:videoMB*1e6+1}],[{...item,size:0}]]){
    assert.equal((await start(group)).status,400);
  }
  const {uploads}=await (await start([item,file()])).json();
  assert.equal(uploads.length,2);
  assert.notEqual(uploads[0].path,uploads[1].path);
  const {path,token}=uploads[0];
  assert.match(path,/^guestphotos\/[a-f0-9]{64}\.png$/);
  assert.equal(token.pathname,path);
  assert.equal(token.allowOverwrite,false);
  assert.equal(token.maximumSizeInBytes,png.length);
  assert.deepEqual(token.allowedContentTypes,['image/png']);
  time=closes-1;
  assert.equal((await (await start([item])).json()).uploads[0].token.validUntil,closes);
  time=closes;
  assert.equal((await start([item])).status,410);
  assert.equal((await api(post('finish',[item]))).status,410);
});

test('100 selections receive distinct grants in small requests, retries skip successes',async()=>{
  assert.equal(count,100);
  const items=Array.from({length:count},file);
  const api=makePhotos({now:()=>opens,key:()=>secret,issue:async ()=>'fixture'});
  const paths=[];
  for(const group of batches(items)){
    const result=await api(post('start',group));
    assert.equal(result.status,200);
    paths.push(...(await result.json()).uploads.map(item=>item.path));
  }
  assert.equal(new Set(paths).size,count);
  const retry=items.filter((_,i)=>i%9===0);
  assert.deepEqual([...batches(retry)].flat(),retry);
});

test('partial failure, retry, original bytes, login and path isolation',async()=>{
  const store=new Map();
  const read=async (path,options)=>{
    assert.equal(options.access,'private');
    const item=store.get(path);
    return item&&{stream:new Response(item.data).body,blob:{size:item.data.length,contentType:item.type}};
  };
  const write=async (path,data,options)=>{
    assert.equal(options.access,'private');
    assert.equal(options.allowOverwrite,false);
    if(store.has(path))throw Error();
    store.set(path,{data,type:options.contentType});
  };
  const api=makePhotos({now:()=>opens,key:()=>secret,issue:async ()=>'fixture',read,write,
    remove:async path=>store.delete(path),lookup:async path=>store.has(path)&&{pathname:path}});
  const first=file(), second=file(), items=[first,second];
  const {uploads}=await (await api(post('start',items))).json();
  const finish=item=>api(post('finish',[item]));
  store.set(uploads[0].path,{data:png,type:first.type});
  assert.equal((await finish(first)).status,200);
  assert.equal((await finish(second)).status,404);
  const retry=await (await api(post('start',[second]))).json();
  assert.deepEqual(retry.uploads,[uploads[1]]);
  store.set(uploads[1].path,{data:Buffer.alloc(png.length),type:second.type});
  assert.equal((await finish(second)).status,422);
  assert.equal(store.has(uploads[1].path),false);
  store.set(uploads[1].path,{data:png,type:second.type});
  assert.equal((await finish(second)).status,200);
  assert.equal((await finish(second)).status,200);
  assert.equal(store.size,4);
  const admin=makeAdmin({secret:()=>secret,readFile:read,
    listFiles:async ({prefix})=>({blobs:[...store.keys()].filter(k=>k.startsWith(prefix)).map(pathname=>({pathname}))})});
  const url=origin+'/guestbook-admin', link=url+'?photo='+uploads[0].path;
  assert.equal((await admin(new Request(link))).status,401);
  const login=await admin(new Request(url,{method:'POST',headers:{origin},body:new URLSearchParams({action:'login',password:secret})}));
  const headers={cookie:login.headers.get('set-cookie').split(';')[0]};
  const html=await (await admin(new Request(url+'?photos',{headers}))).text();
  assert.match(html,/테스트 &lt;하객&gt;/);
  assert.equal(html.match(/원본 저장/g).length,2);
  assert.equal((await admin(new Request(url+'?photo=messages/example.json',{headers}))).status,404);
  const result=await admin(new Request(link,{headers}));
  assert.match(result.headers.get('content-disposition'),/^attachment/);
  assert.deepEqual(Buffer.from(await result.arrayBuffer()),png);
});
