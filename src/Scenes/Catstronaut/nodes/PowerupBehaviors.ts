import {AppState, Color, GetAppState, Polygon2D, V2} from "../../../anigraph";
import {AudioManager} from "../../../anigraph/audio/AAudioManager";
import type {EffectsParticleSystemModel} from "./EffectsParticleSystemModel";
import type {LabCatPlayerModel} from "./LabCatPlayerModel";

/**
 * # Powerup behaviors: the place to add new powerups
 *
 * A `PowerupBehavior` says what one kind of powerup looks like and does once Lab Cat touches it. It works like
 * `PlatformBehavior`: plain classes, no views.
 * - `buildShape()`: the pickup's outline (and the look of it while Lab Cat carries it).
 * - `onCollect(player)`: when Lab Cat touches it (play a sound here).
 * - `whileActive(player, effects, dt)`: every frame until `duration` seconds have passed (set velocity, emit particles).
 * - `onEnd(player)`: when it runs out.
 *
 * ## To add a new powerup (e.g. a spring)
 * 1. Write a subclass below. 2. Add an entry to `PlatformFieldModel.PowerupKinds`.
 */
export abstract class PowerupBehavior{
    /** Seconds the powerup lasts after being collected. */
    abstract get duration(): number;

    /** The pickup's outline, with per-vertex colors. Vertices must go CLOCKWISE. Centered on the origin. */
    abstract buildShape(): Polygon2D;

    /** Called once when Lab Cat touches the powerup. */
    onCollect(player: LabCatPlayerModel){}

    /** Called every frame while the powerup is active. */
    whileActive(player: LabCatPlayerModel, effects: EffectsParticleSystemModel, dt: number){}

    /** Called when the powerup runs out. */
    onEnd(player: LabCatPlayerModel){}

    /** Where the carried powerup is drawn, relative to Lab Cat's center. */
    get carryOffset(){ return V2(0, 0); }
}

/** A rocket: Lab Cat flies straight up for a while, with flame and smoke pouring out below her. */
export class RocketPowerupBehavior extends PowerupBehavior{
    static ControlKeys = {
        Chance: "CatstronautRocketChance",
        Speed: "CatstronautRocketSpeed",
    }

    /** The sound played once at launch. */
    static LaunchSound = "./sounds/TankGame/cannon.wav";
    /** The engine sound, looped for as long as the rocket is burning. */
    static EngineSound = "./sounds/TankGame/engine_loop.wav";

    /** Adds the rocket's sliders. The scene model calls this from `initAppState`. */
    static SetAppState(appState: AppState){
        // Probability that a (normal) platform gets a rocket when it is placed.
        appState.addSliderIfMissing(RocketPowerupBehavior.ControlKeys.Chance, 0.08, 0, 1, 0.01);
        appState.addSliderIfMissing(RocketPowerupBehavior.ControlKeys.Speed, 18, 8, 40, 0.5);
    }

    /** Loads the launch and engine sounds. The scene model calls this from `PreloadAssets`. */
    static async PreloadAssets(){
        await AudioManager.LoadSound(RocketPowerupBehavior.LaunchSound, RocketPowerupBehavior.LaunchSound);
        await AudioManager.LoadSound(RocketPowerupBehavior.EngineSound, RocketPowerupBehavior.EngineSound);
    }

    get duration(){ return 2.5; }

    /** A rocket about 1 unit tall: red nose, grey body, red fins. Clockwise from the nose. */
    buildShape(): Polygon2D{
        const red = Color.FromString("#e53935");
        const grey = Color.FromString("#eceff1");
        return Polygon2D.FromLists(
            [V2(0, 0.5), V2(0.18, 0.2), V2(0.18, -0.25), V2(0.38, -0.5), V2(0.12, -0.4),
                V2(-0.12, -0.4), V2(-0.38, -0.5), V2(-0.18, -0.25), V2(-0.18, 0.2)],
            [red, grey, grey, red, grey, grey, red, grey, grey]
        );
    }

    /** Drawn under Lab Cat's feet, as if she is riding it. */
    get carryOffset(){ return V2(0, -0.9); }

    onCollect(player: LabCatPlayerModel){
        AudioManager.getSound(RocketPowerupBehavior.LaunchSound).rate(1);
        AudioManager.playSound(RocketPowerupBehavior.LaunchSound);
        // Start the engine: a looping sound that keeps playing until `onEnd` stops it.
        const engine = AudioManager.getSound(RocketPowerupBehavior.EngineSound);
        engine.loop(true);
        engine.volume(0.6);
        engine.play();
    }

    whileActive(player: LabCatPlayerModel, effects: EffectsParticleSystemModel, dt: number){
        // Hold a constant upward speed (overrides gravity).
        player.velocity.y = GetAppState().getState(RocketPowerupBehavior.ControlKeys.Speed);
        // Exhaust from the bottom of the carried rocket.
        const nozzle = player.prsa.position.plus(this.carryOffset).plus(V2(0, -0.45));
        effects.emitRocketExhaust(nozzle, dt);
    }

    /**
     * Stops the engine sound, and leaves Lab Cat with a modest upward speed so the flight ends smoothly instead of
     * with a huge leap. (Also called when the game restarts mid-flight, so the sound never keeps playing.)
     */
    onEnd(player: LabCatPlayerModel){
        AudioManager.getSound(RocketPowerupBehavior.EngineSound).stop();
        player.velocity.y = Math.min(player.velocity.y, 8);
    }
}
