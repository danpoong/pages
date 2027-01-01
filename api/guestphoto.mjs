import { createHmac } from 'node:crypto';
import { get, put, del, head } from '@vercel/blob';
import { generateClientTokenFromReadWriteToken } from '@vercel/blob/client';
import { UUID, reply, readSmallJson } from './guestbook.mjs';
import { weddings, batchSize, types, validFile } from '../guestphoto/config.mjs';

// Original names and guest names never appear in a URL. A retry for the same
// selection always targets the same immutable object, even after a lost reply.
function address(key,name,{id,type,size},edition) {
  const folder = edition === 'sample1' ? 'guestphoto' : 'guestphoto-' + edition;
  const hash = createHmac('sha256',key).update(JSON.stringify([folder,name,id,type,size])).digest('hex');
  return { path:'guestphotos/'+hash+'.'+types[type], record:'photo-notes/'+hash+'.json' };
}
function signature(bytes,type) {
  const ascii = bytes.toString('latin1');
  switch(type) {
    case 'image/jpeg': return bytes.subarray(0,3).toString('hex')==='ffd8ff';
    case 'image/png': return bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a';
    case 'image/webp': return ascii.startsWith('RIFF') && ascii.startsWith('WEBP',8);
    case 'image/heif':
    case 'image/heic': return /^....ftyp(heic|heix|hevc|hevx|mif1|msf1|heim|heis)/s.test(ascii);
    case 'video/quicktime': return /^....(ftypqt  |moov|mdat|wide)/s.test(ascii);
    case 'video/mp4': return /^....ftyp(iso.|mp4.|avc1|M4V |MSNV|dash|3gp.)/s.test(ascii);
    default: return false;
  }
}
async function checkOriginal(blob,file) {
  const reader=blob.stream.getReader();
  let bytes=Buffer.alloc(0);
  try {
    if (blob.blob.size!==file.size || blob.blob.contentType!==file.type) return false;
    while (bytes.length<12) {
      const {done,value}=await reader.read();
      if(done)break;
      bytes=Buffer.concat([bytes,value.subarray(0,12-bytes.length)]);
    }
    return signature(bytes,file.type);
  } finally { await reader.cancel().catch(()=>{}); }
}
export function makePhotos({
  now=Date.now, key=()=>process.env.BLOB_READ_WRITE_TOKEN,
  issue=generateClientTokenFromReadWriteToken, read=get, write=put, lookup=head, remove=del
}={}) {
  return async request=>{
    if(request.method!=='POST')return reply(405,{}, {Allow:'POST'});
    if(request.headers.get('origin')!==new URL(request.url).origin)return reply(403,{});
    if(request.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return reply(415,{});
    let body;
    try { body=await readSmallJson(request); } catch { return reply(400,{}); }
    const {edition='sample1'}=body??{};
    if(typeof edition!=='string'||!Object.hasOwn(weddings,edition))return reply(400,{});
    const {opens,closes}=weddings[edition];
    const time=now();
    if(time<opens||time>=closes)return reply(410,{});
    const {action,files}=body??{};
    const name=typeof body?.name==='string'?body.name.normalize('NFC').trim():'';
    if(!name||name.length>40||/[\x00-\x1f\x7f]/.test(name)||
       !['start','finish'].includes(action)||!Array.isArray(files)||!files.length||
       files.length>(action==='start'?batchSize:1)||new Set(files.map(f=>f?.id)).size!==files.length||
       !files.every(f=>validFile(f)&&typeof f.id==='string'&&UUID.test(f.id)))return reply(400,{});
    const token=key();
    if(!token)return reply(503,{});
    try {
      if(action==='start') {
        const uploads=await Promise.all(files.map(async file=>{
          const {path}=address(token,name,file,edition);
          const grant=await issue({token,pathname:path,allowedContentTypes:[file.type],
            maximumSizeInBytes:file.size,validUntil:Math.min(time+30*60000,closes),
            addRandomSuffix:false,allowOverwrite:false});
          return {path,token:grant};
        }));
        return reply(200,{uploads});
      }
      const [file]=files, {path,record}=address(token,name,file,edition);
      const original=await read(path,{access:'private',useCache:false});
      if(!original?.stream)return reply(404,{});
      if(!await checkOriginal(original,file)){
        await remove(path);
        return reply(422,{});
      }
      const data={edition,name,path,size:file.size,type:file.type,receivedAt:new Date(time).toISOString()};
      try {
        await write(record,JSON.stringify(data),{access:'private',contentType:'application/json',
          addRandomSuffix:false,allowOverwrite:false});
      } catch {
        if((await lookup(record))?.pathname!==record)return reply(503,{});
      }
      return reply(200,{saved:true});
    } catch { return reply(503,{}); }
  };
}
export default {fetch:makePhotos()};
