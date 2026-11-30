import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {createIKInteractor} from "Leaf.lspkg/Interactors/interactor/ik/visualizer/BitmojiAvatar"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {placeUser, statusText} from "./WalkGuideLeafHelpers"

@component
export class WalkGuideStartIKScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    placeUser(0, 40)
    const ik = createIKInteractor()
    await ik.trigger(findInteractableByName("StartButtonHost"))
    await sleep(500)
    expect(statusText().includes("On course")).toBe(true)
  }
}
