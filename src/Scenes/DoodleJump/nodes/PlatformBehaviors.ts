import {Color, V2} from "../../../anigraph";
import type {PlatformModel} from "./PlatformModel";
import {LabCatPlayerModel} from "./LabCatPlayerModel";

/**
 * # Platform behaviors: the place to add new platform types
 *
 * A `PlatformBehavior` says what one kind of platform looks like and does. Platforms hold one and call its hooks:
 * - `onSpawn(platform)`: when the platform is (re)placed in the world.
 * - `update(platform, t, dt)`: every frame while the platform is visible.
 * - `onLand(platform, player)`: when Lab Cat lands on it. Return the jump speed, or `null` for no bounce.
 *
 * ## To add a new kind (e.g. a steam platform)
 * 1. Write a subclass below and override the hooks you need. Particle effects go in `update` / `onLand`
 *    (for example, emit steam from the platform's `prsa.position`).
 * 2. Add `{make: () => new MyBehavior(), weight: 1, minHeight: 20}` to `PlatformFieldModel.Kinds`.
 * Nothing else changes.
 *
 * Behaviors are plain classes (not nodes), so they need no `@ASerializable` label and no view.
 */
export abstract class PlatformBehavior{
    /** The color the platform is drawn in. */
    abstract get color(): Color;

    /** Called when the platform is placed. Default: nothing. */
    onSpawn(platform: PlatformModel){}

    /** Called every frame while the platform is visible. Default: nothing. */
    update(platform: PlatformModel, t: number, dt: number){}

    /** Called when Lab Cat lands. Return the jump speed, or null to give no bounce. */
    abstract onLand(platform: PlatformModel, player: LabCatPlayerModel, jumpSpeed: number): number|null;
}

/** A plain green platform: Lab Cat bounces normally. */
export class NormalPlatformBehavior extends PlatformBehavior{
    get color(){ return Color.FromString("#4caf50"); }
    onLand(platform: PlatformModel, player: LabCatPlayerModel, jumpSpeed: number){
        return jumpSpeed;
    }
}

/** A blue platform that slides left and right, turning around at the screen edges. */
export class MovingPlatformBehavior extends PlatformBehavior{
    /** Slide speed in world units per second. */
    static Speed = 2.5;
    get color(){ return Color.FromString("#2196f3"); }
    onSpawn(platform: PlatformModel){
        platform.slideVelocity = (Math.random() < 0.5 ? -1 : 1)*MovingPlatformBehavior.Speed;
    }
    update(platform: PlatformModel, t: number, dt: number){
        const w = LabCatPlayerModel.HalfWidth;
        let x = platform.prsa.position.x + platform.slideVelocity*dt;
        // Turn around when the platform's edge reaches the side of the play field.
        const half = (platform.right - platform.left)/2;
        if(x - half < -w || x + half > w){
            platform.slideVelocity *= -1;
            x = platform.prsa.position.x;
        }
        platform.prsa.position = V2(x, platform.prsa.position.y);
    }
    onLand(platform: PlatformModel, player: LabCatPlayerModel, jumpSpeed: number){
        return jumpSpeed;
    }
}

/** A brown platform that breaks (disappears) when landed on, and gives no bounce. */
export class BreakingPlatformBehavior extends PlatformBehavior{
    get color(){ return Color.FromString("#8d6e63"); }
    onLand(platform: PlatformModel, player: LabCatPlayerModel, jumpSpeed: number){
        platform.visible = false;   // hidden platforms are skipped by collisions and recycled later
        return null;
    }
}
