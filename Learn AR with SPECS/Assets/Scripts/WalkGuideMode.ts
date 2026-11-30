export type NoticeMode = "both" | "haptic" | "sound"

export const MODE_ORDER: NoticeMode[] = ["both", "haptic", "sound"]
export const MODE_LABEL: {[mode: string]: string} = {both: "Both", haptic: "Haptic only", sound: "Sound only"}

export function nextMode(mode: NoticeMode): NoticeMode {
  return MODE_ORDER[(MODE_ORDER.indexOf(mode) + 1) % MODE_ORDER.length]
}

export function hapticActive(mode: NoticeMode): boolean {
  return mode !== "sound"
}

export function audioActive(mode: NoticeMode): boolean {
  return mode !== "haptic"
}

export function soundFirst(mode: NoticeMode, hapticReachable: boolean): boolean {
  return mode === "sound" || (mode === "both" && !hapticReachable)
}
