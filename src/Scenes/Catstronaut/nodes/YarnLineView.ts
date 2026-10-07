import {AGLNodeView, ALabel, ALineGraphic, ALineMaterialModel} from "../../../anigraph";
import {YarnStrandModel} from "./YarnStrandModel";

/**
 * Draws a {@link YarnStrandModel} as a colored line (an `ALineGraphic`). It makes its own line material, which uses
 * the vertex colors, and redraws the line whenever the model signals a geometry change.
 */
@ALabel("YarnLineView")
export class YarnLineView extends AGLNodeView{
    line!: ALineGraphic;

    get model(): YarnStrandModel {
        return this._model as YarnStrandModel;
    }

    /** Creates the line graphic and subscribes to the model's geometry changes. */
    init(): void {
        const material = ALineMaterialModel.GlobalInstance.CreateMaterial();
        this.line = new ALineGraphic();
        this.line.init(this.model.verts, material);
        this.registerAndAddGraphic(this.line);

        this.subscribe(this.model.addGeometryListener(()=>{
            this.line.setVerts2D(this.model.verts);
        }));
        this.update();
    }

    update(...args: any[]): void {
        this.line.setLineWidth(this.model.lineWidth);
        this.setTransform(this.model.transform);
    }
}
