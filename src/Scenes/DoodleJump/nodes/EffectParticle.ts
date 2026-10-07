import {Color, Particle2D, V2, Vec2} from "../../../anigraph";

/**
 * The data for one effect particle (a sparkle, a piece of debris, ...). Like all particles it has no behavior of its
 * own: `EffectsParticleSystemModel.timeUpdate` reads and writes these fields every frame.
 */
export class EffectParticle implements Particle2D {
    /** Where the particle is drawn, in world coordinates. */
    position: Vec2 = V2();
    /** The time it was emitted. Its age is `t - t0`. */
    t0: number = 0;
    /** Its color. Alpha (`color.a`) is opacity and is faded out over its life. */
    color: Color = Color.White();
    /** The color it started with (its alpha is the starting opacity). */
    startColor: Color = Color.White();
    /** Width of its square in world units. */
    size: number = 1;
    /** The color it fades toward over its life (defaults to `startColor`: no color change). */
    endColor: Color = Color.White();
    /** Size at birth and at the end of its life; `size` moves between them. */
    startSize: number = 1;
    endSize: number = 0;
    /** Velocity in world units/second, and downward acceleration (0 for sparkles, large for debris). */
    velocity: Vec2 = V2();
    gravity: number = 0;
    /** Seconds the particle lives before it is hidden. */
    lifespan: number = 1;
    /** How fast it flickers (0 = steady). Used by sparkles. */
    twinkleSpeed: number = 0;
    /** Hidden particles are not drawn. */
    visible: boolean = false;
    /** Required by the `Particle2D` interface; unused. */
    depth: number = 0;
}
