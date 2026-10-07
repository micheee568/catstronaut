import {Color, V2} from "../../../anigraph";
import type {EffectsParticleSystemModel} from "./EffectsParticleSystemModel";
import type {PlatformModel} from "./PlatformModel";
import type {PlatformFieldModel} from "./PlatformFieldModel";
import {LabCatPlayerModel} from "./LabCatPlayerModel";

/**
 * Everything a platform behavior may need besides its own platform
 */
export interface PlatformWorld {
    effects: EffectsParticleSystemModel;
    field: PlatformFieldModel;
    time: number;
}

/**
 * A `PlatformBehavior` says what one kind of platform looks like and does. Platforms hold one and call its hooks:
 * - `onSpawn(platform)`: when the platform is (re)placed in the world.
 * - `update(platform, dt, world)`: every frame while the platform is visible.
 * - `onLand(platform, player, jumpSpeed, world)`: when Lab Cat lands on it. Return the jump speed, or `null` for
 *   no bounce.
 *
 * `world.effects` is the game's shared particle system (`EffectsParticleSystemModel`): call one of its `emitXxx`
 * methods to make particles.
 *
 */
export abstract class PlatformBehavior {
    abstract get color(): Color;

    onSpawn(platform: PlatformModel) {
    }

    update(platform: PlatformModel, dt: number, world: PlatformWorld) {
    }

    abstract onLand(platform: PlatformModel, player: LabCatPlayerModel, jumpSpeed: number, world: PlatformWorld): number | null;
}

/** A plain green platform. Lab Cat bounces normally. */
export class NormalPlatformBehavior extends PlatformBehavior {
    get color() {
        return Color.FromString("#4caf50");
    }

    onLand(platform: PlatformModel, player: LabCatPlayerModel, jumpSpeed: number, world: PlatformWorld) {
        return jumpSpeed;
    }
}

/** A blue platform that slides left and right, turning around at the screen edges. */
export class MovingPlatformBehavior extends PlatformBehavior {
    static Speed = 2.5;

    get color() {
        return Color.FromString("#2196f3");
    }

    onSpawn(platform: PlatformModel) {
        platform.slideVelocity = (Math.random() < 0.5 ? -1 : 1) * MovingPlatformBehavior.Speed;
    }

    update(platform: PlatformModel, dt: number, world: PlatformWorld) {
        const w = LabCatPlayerModel.HalfWidth;
        let x = platform.prsa.position.x + platform.slideVelocity * dt;
        const half = (platform.right - platform.left) / 2;
        if (x - half < -w || x + half > w) {
            platform.slideVelocity *= -1;
            x = platform.prsa.position.x;
        }
        platform.prsa.position = V2(x, platform.prsa.position.y);
    }

    onLand(platform: PlatformModel, player: LabCatPlayerModel, jumpSpeed: number, world: PlatformWorld) {
        return jumpSpeed;
    }
}

/** A brown platform that cracks into two falling halves when landed on, gives no bounce. */
export class BreakingPlatformBehavior extends PlatformBehavior {
    get color() {
        return Color.FromString("#8d6e63");
    }

    onLand(platform: PlatformModel, player: LabCatPlayerModel, jumpSpeed: number, world: PlatformWorld) {
        world.effects.emitDebris(platform.prsa.position, platform.right - platform.left, this.color);
        world.field.crumble(platform, this.color);
        platform.visible = false;
        return null;
    }
}
