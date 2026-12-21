export function activityPomodoroRounds(activity) {
  if (!activity.estimate) return []
  const rounds = [
    {estimate:activity.estimate,marks:activity.marks??[],kind:activity.exploratory?'explore':'estimate'},
    ...(activity.estimateRounds??[]),
  ]
  let number=0
  return rounds.map((round,index)=>({
    ...round,index,marks:round.marks??[],
    color:round.kind==='explore'?'explore':`round-${++number}`,
    label:round.kind==='explore'?'探索性时间格':`第${['一','二','三'][number-1]}次预估`,
  }))
}

export const totalActivityEstimate = activity =>
  activityPomodoroRounds(activity).reduce((sum,round)=>sum+round.estimate,0)

export const completedActivityEstimate = activity =>
  activityPomodoroRounds(activity).reduce((sum,round)=>sum+round.marks.length,0)

export function updateRoundMarks(activity,index,marks) {
  if(index===0)return {marks}
  return {estimateRounds:activity.estimateRounds.map((round,position)=>
    position===index-1?{...round,marks}:round)}
}
