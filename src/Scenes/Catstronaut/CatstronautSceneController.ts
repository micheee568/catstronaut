import {ASceneController2D} from "../../anigraph/starter/Scene2D";
import {
    ADragInteraction,
    AInteractionEvent,
    AKeyboardInteraction,
    AGroupNodeView,
    AMeshView2D,
    ASVGLView,
    AssetManager,
    Color
} from "../../anigraph";
import {PolygonView2D} from "../../anigraph/starter/nodes/polygon2D";
import {CatstronautSceneModel} from "./CatstronautSceneModel";
import {
    BrokenPieceModel,
    EffectsParticleSystemModel,
    EffectsParticleSystemView,
    LabCatPlayerModel,
    PlatformFieldModel,
    PlatformModel,
    PowerupModel,
    SkyBackdropModel,
    YarnLineView,
    YarnStrandModel
} from "./nodes";

export class CatstronautSceneController extends ASceneController2D{
    get model(): CatstronautSceneModel{
        return this._model as CatstronautSceneModel;
    }

    async initScene(){
        await super.initScene();
        this.setClearColor(Color.FromString("#cfeaff"));
    }

    initModelViewSpecs(){
        super.initModelViewSpecs();
        this.addModelViewSpec(PlatformFieldModel, AGroupNodeView);
        this.addModelViewSpec(PlatformModel, PolygonView2D);
        this.addModelViewSpec(PowerupModel, PolygonView2D);
        this.addModelViewSpec(BrokenPieceModel, PolygonView2D);
        this.addModelViewSpec(LabCatPlayerModel, ASVGLView);
        this.addModelViewSpec(EffectsParticleSystemModel, EffectsParticleSystemView);
        this.addModelViewSpec(SkyBackdropModel, AMeshView2D);
        this.addModelViewSpec(YarnStrandModel, YarnLineView);
    }

    /** Whether the space image is currently the background */
    showingSpace = false;

    timeUpdate(){
        super.timeUpdate();
        if(this.model.inSpace === this.showingSpace){ return; }
        this.showingSpace = this.model.inSpace;
        if(this.showingSpace){
            this.view.setBackgroundTexture(AssetManager.getTexture(CatstronautSceneModel.SpaceTextureName));
        }else{
            this.getThreeJSScene().background = null;   // remove the image, so the clear color shows
            this.setClearColor(Color.FromString("#cfeaff"));
        }
    }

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
                // yarn drawing
                onDragStart: (event: AInteractionEvent, interaction: ADragInteraction)=>{
                    const cursor = this.getWorldCoordinatesOfCursorEvent(event);
                    if(cursor){ this.model.onYarnStart(cursor); }
                },
                onDragMove: (event: AInteractionEvent, interaction: ADragInteraction)=>{
                    const cursor = this.getWorldCoordinatesOfCursorEvent(event);
                    if(cursor){ this.model.onYarnMove(cursor); }
                },
                onDragEnd: (event: AInteractionEvent, interaction: ADragInteraction)=>{
                    this.model.onYarnEnd();
                },
            }
        );
        this.setCurrentInteractionMode("Main");
    }
}
