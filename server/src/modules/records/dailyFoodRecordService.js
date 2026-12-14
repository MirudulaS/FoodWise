export function calculateLeftover(record) {
  const num = (value) => Number(value) || 0
  return num(record.preparedQuantity) - num(record.consumedQuantity) - num(record.wastedQuantity)
    - num(record.donatedQuantity) - num(record.repurposedQuantity)
}
