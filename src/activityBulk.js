export function parseBulkActivities(text) {
  const blocks = []
  let group = null

  const bulletPrefix = /^[-*•](?:\s+|$)/
  const lines = text.split(/\r?\n/).map((raw,index)=>({line:raw.trim(),number:index+1})).filter(({line})=>line)

  for (const [index,{line,number}] of lines.entries()) {
    const bullet = line.match(bulletPrefix)
    const colon = !bullet&&/[:：]$/.test(line)
    const heading = !bullet&&(colon||bulletPrefix.test(lines[index+1]?.line??''))
    const title = (bullet?line.slice(bullet[0].length):colon?line.slice(0,-1):line).trim()
    if (!title || title.length>160) throw new Error(`第 ${number} 行需要填写 1–160 个字符。`)

    if (bullet&&group) {
      group.activities.push(title)
    } else {
      if (group&&!group.activities.length) throw new Error(`请为「${group.title}」添加至少一项子活动。`)
      group = heading?{title,activities:[]}:null
      blocks.push(group??{activities:[title]})
    }
  }
  if (group&&!group.activities.length) throw new Error(`请为「${group.title}」添加至少一项子活动。`)
  return blocks
}
