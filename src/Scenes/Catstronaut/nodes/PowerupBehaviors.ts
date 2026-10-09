import {AppState, AssetManager, GetAppState, V2} from "../../../anigraph";
import {AudioManager} from "../../../anigraph/audio/AAudioManager";
import type {EffectsParticleSystemModel} from "./EffectsParticleSystemModel";
import type {LabCatPlayerModel} from "./LabCatPlayerModel";

/**
 * A `PowerupBehavior` says what one kind of powerup looks like and does once Lab Cat touches it.
 */
export abstract class PowerupBehavior {
    abstract get duration(): number;

    /** The name of the powerup's image in the AssetManager (load it in `PreloadAssets`). */
    abstract get textureName(): string;

    /** How tall the powerup is drawn, in world units. Its width follows the image's aspect ratio. */
    abstract get height(): number;

    onCollect(player: LabCatPlayerModel) {
    }

    whileActive(player: LabCatPlayerModel, effects: EffectsParticleSystemModel, dt: number) {
    }

    onEnd(player: LabCatPlayerModel) {
    }

    get carryOffset() {
        return V2(0, 0);
    }
}

export class RocketPowerupBehavior extends PowerupBehavior {
    static ControlKeys = {
        Chance: "RocketChance",
        Speed: "RocketSpeed",
    }

    static LaunchSound = "./sounds/TankGame/cannon.wav";
    static EngineSound = "./sounds/TankGame/engine_loop.wav";

    /** The rocket's image: its path (relative to public/) is also the name it is stored under. */
    static ImagePath = "./images/rocket.png";

    static SetAppState(appState: AppState) {
        appState.addSliderIfMissing(RocketPowerupBehavior.ControlKeys.Chance, 0.08, 0, 1, 0.01);
        appState.addSliderIfMissing(RocketPowerupBehavior.ControlKeys.Speed, 18, 8, 40, 0.5);
    }

    static async PreloadAssets() {
        await AudioManager.LoadSound(RocketPowerupBehavior.LaunchSound, RocketPowerupBehavior.LaunchSound);
        await AudioManager.LoadSound(RocketPowerupBehavior.EngineSound, RocketPowerupBehavior.EngineSound);
        await AssetManager.loadTexture(RocketPowerupBehavior.ImagePath, RocketPowerupBehavior.ImagePath);
    }

    get duration() {
        return 2.5;
    }

    get textureName() {
        return RocketPowerupBehavior.ImagePath;
    }

    /** The rocket is about 1 unit tall. */
    get height() {
        return 1;
    }

    get carryOffset() {
        return V2(0, -0.9);
    }

    onCollect(player: LabCatPlayerModel) {
        AudioManager.getSound(RocketPowerupBehavior.LaunchSound).rate(1);
        AudioManager.playSound(RocketPowerupBehavior.LaunchSound);

        const engine = AudioManager.getSound(RocketPowerupBehavior.EngineSound);
        engine.loop(true);
        engine.volume(0.6);
        engine.play();
    }

    whileActive(player: LabCatPlayerModel, effects: EffectsParticleSystemModel, dt: number) {
        player.velocity.y = GetAppState().getState(RocketPowerupBehavior.ControlKeys.Speed);
        const nozzle = player.prsa.position.plus(this.carryOffset).plus(V2(0, -0.45));
        effects.emitRocketExhaust(nozzle, dt);
    }

    onEnd(player: LabCatPlayerModel) {
        AudioManager.getSound(RocketPowerupBehavior.EngineSound).stop();
        player.velocity.y = Math.min(player.velocity.y, 8);
    }
}
