import {Color, Particle2D, V2, Vec2} from "../../../anigraph";

/**
 * The data for one effect particle
 * See `EffectsParticleSystemModel.timeUpdate` for its behavior, not defined here
 */
export class EffectParticle implements Particle2D {
    position: Vec2 = V2();
    t0: number = 0;
    color: Color = Color.White();
    startColor: Color = Color.White();
    size: number = 1;
    endColor: Color = Color.White();
    startSize: number = 1;
    endSize: number = 0;
    velocity: Vec2 = V2();
    gravity: number = 0;
    /** Seconds the particle lives before it is hidden. */
    lifespan: number = 1;
    twinkleSpeed: number = 0;
    visible: boolean = false;
    /** required by the `Particle2D` interface; unused. */
    depth: number = 0;
}
