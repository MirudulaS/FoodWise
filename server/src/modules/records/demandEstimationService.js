export function normalizeMealName(mealName) {
  return typeof mealName === 'string' ? mealName.trim().toLowerCase() : ''
}

function utcDay(date) {
  const value = new Date(date)
  return Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate())
}

function average(values) {
  return values.reduce((total, value) => total + value, 0) / values.length
}

export function estimateDemand({
  records,
  mealName,
  selectedDate,
  plannedPreparation,
  unit,
}) {
  const selected = new Date(`${selectedDate}T00:00:00.000Z`)
  if (Number.isNaN(selected.getTime())) {
    return {
      sufficientHistory: false,
      reason: 'A valid selected date is required.',
    }
  }

  const mealKey = normalizeMealName(mealName)
  const selectedDay = utcDay(selected)
  const priorRecords = records
    .filter((record) => (
      normalizeMealName(record.mealName) === mealKey &&
      record.unit === unit &&
      utcDay(record.date) < selectedDay
    ))
    .sort((a, b) => utcDay(b.date) - utcDay(a.date))

  const weekdayRecords = priorRecords
    .filter((record) => new Date(record.date).getUTCDay() === selected.getUTCDay())
    .slice(0, 5)

  let comparableRecords
  let method
  if (weekdayRecords.length >= 3) {
    comparableRecords = weekdayRecords
    method = 'same-weekday'
  } else {
    comparableRecords = priorRecords.slice(0, 7)
    method = 'recent-seven'
  }

  if (comparableRecords.length < 3) {
    return {
      sufficientHistory: false,
      mealName,
      unit,
      selectedDate,
      estimatedDemand: null,
      plannedPreparation: null,
      potentialSurplus: null,
      suggestedPreparationQuantity: null,
      method,
      comparableRecordCount: comparableRecords.length,
      reason: 'More data is needed: at least 3 prior records are required for this estimate.',
      explanation: 'No estimate was created because there are not enough comparable historical records.',
    }
  }

  const estimatedDemand = average(
    comparableRecords.map((record) => Number(record.consumedQuantity)),
  )
  const planned = Number(plannedPreparation)
  const potentialSurplus = Math.max(0, planned - estimatedDemand)
  const suggestedPreparationQuantity = estimatedDemand

  return {
    sufficientHistory: true,
    mealName,
    unit,
    selectedDate,
    estimatedDemand,
    plannedPreparation: planned,
    potentialSurplus,
    suggestedPreparationQuantity,
    method,
    comparableRecordCount: comparableRecords.length,
    basis: comparableRecords.map((record) => ({
      date: new Date(record.date).toISOString().slice(0, 10),
      consumed: Number(record.consumedQuantity),
      wasted: Number(record.wastedQuantity),
    })),
    explanation:
      method === 'same-weekday'
        ? `Average consumption from ${comparableRecords.length} most recent records for the same weekday, excluding the selected date and future records.`
        : `Same-weekday history had fewer than 3 records, so the average uses ${comparableRecords.length} most recent prior records for this meal and unit.`,
    disclaimer: 'This is an estimate, not a guaranteed demand.',
  }
}
