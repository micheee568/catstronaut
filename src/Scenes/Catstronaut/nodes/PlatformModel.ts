import {ASerializable, AssetManager, Color, Polygon2D, V2} from "../../../anigraph";
import {PolygonModel2D} from "../../../anigraph/starter/nodes/polygon2D";
import {PlatformBehavior} from "./PlatformBehaviors";

/**
 * One reusable rectangle. Which *kind* of platform it is is decided entirely by its
 * `behavior` object, so the same model class and vie wdraws every kind, and a platform
 * can be recycled as a different kind at any time.
 */
@ASerializable("PlatformModel")
export class PlatformModel extends PolygonModel2D{
    static Width = 2.4;
    static Height = 0.5;

    behavior!: PlatformBehavior;
    slideVelocity: number = 0;

    /** A rectangle centered on the origin, vertices CLOCKWISE! (required by the polygon renderer). */
    static Rectangle(width: number, height: number, color: Color): Polygon2D{
        const w = width/2, h = height/2;
        return Polygon2D.FromLists(
            [V2(-w, h), V2(w, h), V2(w, -h), V2(-w, -h)],
            [color, color, color, color]
        );
    }

    constructor(){
        super(PlatformModel.Rectangle(PlatformModel.Width, PlatformModel.Height, Color.White()));
        this.setMaterial(AssetManager.Create2DRGBAMaterial());
    }

    get top(): number { return this.prsa.position.y + PlatformModel.Height/2; }
    get left(): number { return this.prsa.position.x - PlatformModel.Width/2; }
    get right(): number { return this.prsa.position.x + PlatformModel.Width/2; }

    setBehavior(behavior: PlatformBehavior){
        this.behavior = behavior;
        this.verts.FillColor(behavior.color);
        this.signalGeometryUpdate();
        this.visible = true;
        behavior.onSpawn(this);
    }
}
