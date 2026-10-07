import {ASceneController2D} from "../../anigraph/starter/Scene2D/ASceneController2D";
import {
    AInteractionEvent,
    AKeyboardInteraction,
    AGroupNodeView,
    ASVGLView,
    Color
} from "../../anigraph";
import {PolygonView2D} from "../../anigraph/starter/nodes/polygon2D";
import {DoodleJumpSceneModel} from "./DoodleJumpSceneModel";
import {
    BrokenPieceModel,
    EffectsParticleSystemModel,
    EffectsParticleSystemView,
    LabCatPlayerModel,
    PlatformFieldModel,
    PlatformModel,
    PowerupModel
} from "./nodes";

/**
 * The scene controller: pairs models with views and forwards keys to the scene model. It makes no game decisions.
 */
export class DoodleJumpSceneController extends ASceneController2D{
    get model(): DoodleJumpSceneModel{
        return this._model as DoodleJumpSceneModel;
    }

    /** Light-blue sky. `super.initScene()` first: it sets the background to white. */
    async initScene(){
        await super.initScene();
        this.setClearColor(Color.FromString("#cfeaff"));
    }

    /** One view per model class (specs don't apply to subclasses that have their own label). */
    initModelViewSpecs(){
        super.initModelViewSpecs();
        this.addModelViewSpec(PlatformFieldModel, AGroupNodeView);
        this.addModelViewSpec(PlatformModel, PolygonView2D);
        this.addModelViewSpec(PowerupModel, PolygonView2D);
        this.addModelViewSpec(BrokenPieceModel, PolygonView2D);
        this.addModelViewSpec(LabCatPlayerModel, ASVGLView);
        this.addModelViewSpec(EffectsParticleSystemModel, EffectsParticleSystemView);
    }

    /** A "Main" mode that forwards key presses; clicking the canvas gives it keyboard focus. */
    initInteractions(){
        super.initInteractions();
        this.createNewInteractionMode(
            "Main",
            {
                onKeyDown: (event: AInteractionEvent, interaction: AKeyboardInteraction)=>{
                    this.model.onKeyDown(event.key);
                },
                onKeyUp: (event: AInteractionEvent, interaction: AKeyboardInteraction)=>{
                    this.model.onKeyUp(event.key);
                },
                onClick: (event: AInteractionEvent)=>{
                    this.eventTarget.focus();
                },
            }
        );
        this.setCurrentInteractionMode("Main");
    }
}
