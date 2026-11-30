import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {findSceneObjectByName, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {WalkGuideMain} from "../Scripts/WalkGuideMain"

export function walkGuideMain(): WalkGuideMain {
  return findSceneObjectByName("WalkGuide").getComponent(WalkGuideMain.getTypeName()) as WalkGuideMain
}

export function statusText(): string {
  const text = findSceneObjectByName("StatusHost").getComponent("Component.Text") as Text
  return text.text
}

export function placeUser(x: number, z: number, yawDegrees: number = 0): void {
  const camera = findSceneObjectByName("Camera Object").getTransform()
  camera.setWorldPosition(new vec3(x, 0, z))
  camera.setWorldRotation(quat.angleAxis((yawDegrees * Math.PI) / 180, vec3.up()))
}

export interface UserFrame {
  x: number
  z: number
  fx: number
  fz: number
}

export function userFrame(): UserFrame {
  const camera = findSceneObjectByName("Camera Object").getTransform()
  const position = camera.getWorldPosition()
  const forward = camera.getWorldRotation().multiplyVec3(vec3.back())
  const length = Math.hypot(forward.x, forward.z)
  return {x: position.x, z: position.z, fx: forward.x / length, fz: forward.z / length}
}

export function moveTo(objectName: string, x: number, z: number): void {
  const transform = findSceneObjectByName(objectName).getTransform()
  const current = transform.getWorldPosition()
  transform.setWorldPosition(new vec3(x, current.y, z))
}

export function positionOf(objectName: string): vec3 {
  return findSceneObjectByName(objectName).getTransform().getWorldPosition()
}

export function audioTrackAssigned(objectName: string): boolean {
  const audio = findSceneObjectByName(objectName).getComponent("Component.AudioComponent") as AudioComponent
  return audio.audioTrack !== null
}

export async function pressButton(buttonName: string): Promise<void> {
  const interactor = new DefaultLeafInteractor()
  await interactor.trigger(findInteractableByName(buttonName))
  await sleep(300)
}
