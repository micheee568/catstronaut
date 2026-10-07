import {Color, V2} from "../../../anigraph";
import type {EffectsParticleSystemModel} from "./EffectsParticleSystemModel";
import type {PlatformModel} from "./PlatformModel";
import type {PlatformFieldModel} from "./PlatformFieldModel";
import {LabCatPlayerModel} from "./LabCatPlayerModel";

/**
 * Everything a platform behavior may need besides its own platform: the shared particle system, the platform field
 * (for spawning broken pieces, say) and the current frame time. Passing one object means adding something new here
 * never changes the signature of every behavior.
 */
export interface PlatformWorld{
    effects: EffectsParticleSystemModel;
    field: PlatformFieldModel;
    /** The current frame time in seconds. */
    time: number;
}

/**
 * # Platform behaviors: the place to add new platform types
 *
 * A `PlatformBehavior` says what one kind of platform looks like and does. Platforms hold one and call its hooks:
 * - `onSpawn(platform)`: when the platform is (re)placed in the world.
 * - `update(platform, dt, world)`: every frame while the platform is visible.
 * - `onLand(platform, player, jumpSpeed, world)`: when Lab Cat lands on it. Return the jump speed, or `null` for
 *   no bounce.
 *
 * `world.effects` is the game's shared particle system (`EffectsParticleSystemModel`): call one of its `emitXxx`
 * methods to make particles.
 *
 * ## To add a new kind (e.g. a steam platform)
 * 1. Write a subclass below and override the hooks you need. Particle effects go in `update` / `onLand`
 *    (for example, emit steam from the platform's `prsa.position` with a new `world.effects.emitSteam(...)`, which you
 *    add to `EffectsParticleSystemModel` next to `emitDebris`).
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
    update(platform: PlatformModel, dt: number, world: PlatformWorld){}

    /** Called when Lab Cat lands. Return the jump speed, or null to give no bounce. */
    abstract onLand(platform: PlatformModel, player: LabCatPlayerModel, jumpSpeed: number, world: PlatformWorld): number|null;
}

/** A plain green platform: Lab Cat bounces normally. */
export class NormalPlatformBehavior extends PlatformBehavior{
    get color(){ return Color.FromString("#4caf50"); }
    onLand(platform: PlatformModel, player: LabCatPlayerModel, jumpSpeed: number, world: PlatformWorld){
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
    update(platform: PlatformModel, dt: number, world: PlatformWorld){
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
    onLand(platform: PlatformModel, player: LabCatPlayerModel, jumpSpeed: number, world: PlatformWorld){
        return jumpSpeed;
    }
}

/** A brown platform that cracks into two falling halves when landed on, and gives no bounce. */
export class BreakingPlatformBehavior extends PlatformBehavior{
    get color(){ return Color.FromString("#8d6e63"); }
    onLand(platform: PlatformModel, player: LabCatPlayerModel, jumpSpeed: number, world: PlatformWorld){
        // A burst of chunks in the platform's own color, and two jagged halves that tumble away...
        world.effects.emitDebris(platform.prsa.position, platform.right - platform.left, this.color);
        world.field.crumble(platform, this.color);
        // ...and the platform itself is gone (hidden platforms are skipped by collisions and recycled later).
        platform.visible = false;
        return null;
    }
}
