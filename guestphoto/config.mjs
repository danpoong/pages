// The eight calendar days of photo collection start at Korean midnight.
function wedding(day) {
  const date = '2027-03-' + day;
  const opens = Date.parse(date + 'T00:00:00+09:00');
  return { day, ceremony:date + 'T15:00:00+09:00', opens, closes:opens + 8*86400000 };
}
export const weddings = {sample1:wedding(13), march14:wedding(14)};
export const { opens, closes } = weddings.sample1;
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
export const period = ({opens, closes}) => date(opens) + '부터 ' + date(closes-1) + '까지';
export const fileSize = bytes => bytes<1e6 ? Math.ceil(bytes/1000)+' KB' : (bytes/1e6).toFixed(1)+' MB';
