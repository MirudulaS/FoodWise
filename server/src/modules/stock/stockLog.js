/** Best-effort audit log: a failed log write must never block the stock change itself. */
export async function recordMovement(MovementModel, entry) {
  if (!MovementModel) return
  try {
    await MovementModel.create(entry)
  } catch (error) {
    console.error('Stock movement was not logged:', error.message)
  }
}
