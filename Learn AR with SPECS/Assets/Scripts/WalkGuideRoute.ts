export interface RouteState {
  progress: number
  projX: number
  projZ: number
  deviation: number
  toTarget: number
  headingX: number
  headingZ: number
}

export function computeRoute(
  userX: number,
  userZ: number,
  startX: number,
  startZ: number,
  targetX: number,
  targetZ: number,
  lookaheadCm: number,
): RouteState {
  const routeX = targetX - startX
  const routeZ = targetZ - startZ
  const length2 = routeX * routeX + routeZ * routeZ
  let progress = 0
  if (length2 > 1) {
    progress = ((userX - startX) * routeX + (userZ - startZ) * routeZ) / length2
    progress = Math.min(1, Math.max(0, progress))
  }
  const projX = startX + progress * routeX
  const projZ = startZ + progress * routeZ

  let headingX = 0
  let headingZ = -1
  const length = Math.sqrt(length2)
  if (length > 1) {
    const unitX = routeX / length
    const unitZ = routeZ / length
    const along = Math.min(length, progress * length + lookaheadCm)
    const lookX = startX + unitX * along - userX
    const lookZ = startZ + unitZ * along - userZ
    const look = Math.hypot(lookX, lookZ)
    headingX = look > 1 ? lookX / look : unitX
    headingZ = look > 1 ? lookZ / look : unitZ
  }

  return {
    progress: progress,
    projX: projX,
    projZ: projZ,
    deviation: Math.hypot(userX - projX, userZ - projZ),
    toTarget: Math.hypot(userX - targetX, userZ - targetZ),
    headingX: headingX,
    headingZ: headingZ,
  }
}
