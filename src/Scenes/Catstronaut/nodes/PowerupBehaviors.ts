import {AppState, Color, GetAppState, Polygon2D, V2} from "../../../anigraph";
import {AudioManager} from "../../../anigraph/audio/AAudioManager";
import type {EffectsParticleSystemModel} from "./EffectsParticleSystemModel";
import type {LabCatPlayerModel} from "./LabCatPlayerModel";

/**
 * A `PowerupBehavior` says what one kind of powerup looks like and does once Lab Cat touches it.
 */
export abstract class PowerupBehavior {
    abstract get duration(): number;

    abstract buildShape(): Polygon2D;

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

    static SetAppState(appState: AppState) {
        appState.addSliderIfMissing(RocketPowerupBehavior.ControlKeys.Chance, 0.08, 0, 1, 0.01);
        appState.addSliderIfMissing(RocketPowerupBehavior.ControlKeys.Speed, 18, 8, 40, 0.5);
    }

    static async PreloadAssets() {
        await AudioManager.LoadSound(RocketPowerupBehavior.LaunchSound, RocketPowerupBehavior.LaunchSound);
        await AudioManager.LoadSound(RocketPowerupBehavior.EngineSound, RocketPowerupBehavior.EngineSound);
    }

    get duration() {
        return 2.5;
    }

    /** A rocket about 1 unit tall: red nose, grey body, red fins. Clockwise from the nose. */
    buildShape(): Polygon2D {
        const red = Color.FromString("#e53935");
        const grey = Color.FromString("#eceff1");
        return Polygon2D.FromLists(
            [V2(0, 0.5), V2(0.18, 0.2), V2(0.18, -0.25), V2(0.38, -0.5), V2(0.12, -0.4),
                V2(-0.12, -0.4), V2(-0.38, -0.5), V2(-0.18, -0.25), V2(-0.18, 0.2)],
            [red, grey, grey, red, grey, grey, red, grey, grey]
        );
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
