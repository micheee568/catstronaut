import {AMeshModel2D, ASerializable, AssetManager, ATexture, V2, VertexArray2D} from "../../../anigraph";
import {PowerupBehavior, RocketPowerupBehavior} from "./PowerupBehaviors";
import type {PlatformModel} from "./PlatformModel";

/**
 * One reusable powerup pickup: an image drawn on a square (a textured quad). Its `behavior` decides what kind of
 * powerup it is: the behavior supplies the image and its height (`setBehavior`) and what happens when it is
 * collected. While uncollected it sits on `platform` and the field keeps it on top of it; once collected, the scene
 * model carries it with Lab Cat while the powerup is active.
 */
@ASerializable("PowerupModel")
export class PowerupModel extends AMeshModel2D {
    behavior?: PowerupBehavior;
    platform?: PlatformModel;
    collected: boolean = false;

    constructor() {
        // A unit square with texture coordinates. The material needs some image to start with (the rocket's);
        // `setBehavior` switches it to the behavior's own image.
        super(VertexArray2D.SquareXYUV());
        this.setMaterial(AssetManager.Create2DTextureMaterial(AssetManager.getTexture(RocketPowerupBehavior.ImagePath)));
        this.zValue = 0.15;
        this.visible = false;
    }

    /** Makes this pickup into `behavior`'s powerup, placed on `platform`. */
    setBehavior(behavior: PowerupBehavior, platform?: PlatformModel) {
        this.behavior = behavior;
        this.platform = platform;
        this.collected = false;
        // Switch the image, and scale the square to the image's aspect ratio so it isn't squished.
        const texture: ATexture = AssetManager.getTexture(behavior.textureName);
        this.material.setDiffuseTexture(texture);
        const aspect = (texture.height > 0) ? texture.width / texture.height : 1;
        this.prsa.scale = V2(behavior.height * aspect, behavior.height);
        this.visible = true;
    }

    /** Hides the pickup and forgets its platform. */
    hide() {
        this.visible = false;
        this.platform = undefined;
    }
}
