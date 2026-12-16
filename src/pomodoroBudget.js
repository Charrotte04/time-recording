export function estimatePomodoroBudget({hours, pace, reservePlanning}) {
  const capacity = Math.floor(hours.length * pace / 10)
  return {capacity, available: Math.max(0, capacity - Number(reservePlanning))}
}
