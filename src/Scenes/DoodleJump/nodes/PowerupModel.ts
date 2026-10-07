import {ASerializable, AssetManager, Color, Polygon2D, V2} from "../../../anigraph";
import {PolygonModel2D} from "../../../anigraph/starter/nodes/polygon2D";
import {PowerupBehavior} from "./PowerupBehaviors";
import type {PlatformModel} from "./PlatformModel";

/**
 * # A powerup pickup
 *
 * One reusable polygon. Its `behavior` decides what kind of powerup it is: the behavior supplies the shape
 * (`setBehavior`) and what happens when it is collected. While uncollected it sits on `platform` and the field
 * keeps it on top of it; once collected, the scene model carries it with Lab Cat while the powerup is active.
 */
@ASerializable("PowerupModel")
export class PowerupModel extends PolygonModel2D{
    behavior?: PowerupBehavior;
    /** The platform this pickup sits on (undefined once collected). */
    platform?: PlatformModel;
    collected: boolean = false;

    constructor(){
        // A placeholder square; `setBehavior` replaces it with the behavior's real shape.
        const c = Color.White();
        super(Polygon2D.FromLists([V2(-0.2, 0.2), V2(0.2, 0.2), V2(0.2, -0.2), V2(-0.2, -0.2)], [c, c, c, c]));
        this.setMaterial(AssetManager.Create2DRGBAMaterial());
        // In front of Lab Cat (z 0.1) so a carried rocket is visible.
        this.zValue = 0.15;
        this.visible = false;
    }

    /** Makes this pickup into `behavior`'s powerup, placed on `platform`. */
    setBehavior(behavior: PowerupBehavior, platform?: PlatformModel){
        this.behavior = behavior;
        this.platform = platform;
        this.collected = false;
        this.setVerts(behavior.buildShape());
        this.visible = true;
    }

    /** Hides the pickup and forgets its platform. */
    hide(){
        this.visible = false;
        this.platform = undefined;
    }
}
