/** 今日は「14:05」、それより前は「12/16 14:05」（端末の時刻。P-17） */
export function formatTime(iso: string, now = new Date()) {
  const date = new Date(iso)
  const time = `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`
  if (date.toDateString() === now.toDateString()) return time
  return `${date.getMonth() + 1}/${date.getDate()} ${time}`
}
