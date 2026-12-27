export const opens = Date.parse('2027-03-13T00:00:00+09:00');
export const closes = Date.parse('2027-03-21T00:00:00+09:00');
export const count = 100, batchSize = 10, photoMB = 20, videoMB = 100;
// Keep each request for upload grants within the API's 4 KB JSON limit.
export function* batches(items) {
  for(let start=0;start<items.length;start+=batchSize)yield items.slice(start,start+batchSize);
}
export const types = {
  'image/jpeg':'jpg', 'image/png':'png', 'image/webp':'webp',
  'image/heic':'heic', 'image/heif':'heif',
  'video/mp4':'mp4', 'video/quicktime':'mov'
};
export function validFile(file) {
  return typeof file?.type === 'string' && Object.hasOwn(types,file.type) &&
    Number.isSafeInteger(file.size) && file.size > 0 &&
    file.size <= (file.type.startsWith('image/') ? photoMB : videoMB) * 1e6;
}
const date = ms => new Intl.DateTimeFormat('ko-KR', {
  timeZone:'Asia/Seoul', month:'long', day:'numeric'
}).format(ms);
export const period = date(opens) + '부터 ' + date(closes-1) + '까지';
export const fileSize = bytes => bytes<1e6 ? Math.ceil(bytes/1000)+' KB' : (bytes/1e6).toFixed(1)+' MB';
