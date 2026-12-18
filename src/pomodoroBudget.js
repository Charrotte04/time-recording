export function selectedBudgetHours({hours, halfHours=[]}) {
  return hours.length + halfHours.length / 2
}

export function estimatePomodoroBudget(budget) {
  const capacity = Math.floor(selectedBudgetHours(budget) * budget.pace / 10)
  return {capacity, available: Math.max(0, capacity - Number(budget.reservePlanning))}
}
