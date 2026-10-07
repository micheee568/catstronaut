import {AppState, ASerializable, AssetManager, Color, GetAppState, V2, Vec2} from "../../../anigraph";
import {
    AInstancedParticleSystemModel2D
} from "../../../anigraph/starter/nodes/instancedparticlesystem2d/AInstancedParticleSystemModel2D";
import {EffectParticle} from "./EffectParticle";

/** Most effect particles visible at once. We reuse the pool, oldest first */
const N_PARTICLES = 600;
const PARTICLE_TEXTURE_NAME = "CatstronautEffectParticle";

/**
 * All of the game's particle effects
 *
 * One particle system shared by every effect. Each effect is an `emitXxx` method that takes particles from the pool
 * and sets their fields.
 * Particles are never created or destroyed during play: "emitting" takes the oldest one and makes it visible,
 * "dying" hides it.
 */
@ASerializable("EffectsParticleSystemModel")
export class EffectsParticleSystemModel extends AInstancedParticleSystemModel2D<EffectParticle> {
    static ControlKeys = {
        SparkleRate: "SparkleRate",
        DebrisCount: "DebrisCount",
    }

    /** Index of the next particle to reuse */
    nextParticle = 0;
    /** Fractional sparkles owed; lets a rate of e.g. 30/s work at any frame rate. */
    sparkleAccumulator = 0;
    flameAccumulator = 0;
    smokeAccumulator = 0;
    lastTime?: number;
    time = 0;
    dt = 0;

    static SetAppState(appState: AppState) {
        appState.addSliderIfMissing(EffectsParticleSystemModel.ControlKeys.SparkleRate, 40, 0, 150, 1);
        appState.addSliderIfMissing(EffectsParticleSystemModel.ControlKeys.DebrisCount, 12, 0, 40, 1);
    }

    static async PreloadAssets() {
        await AssetManager.loadShaderMaterialModel(AssetManager.DEFAULT_MATERIALS.INSTANCED_TEXTURE2D_SHADER);
        await AssetManager.loadShaderMaterialModel(AssetManager.DEFAULT_MATERIALS.PARTICLE_TEXTURE_2D_SHADER);
        await AssetManager.loadTexture("./images/gradientParticle.png", PARTICLE_TEXTURE_NAME);
    }

    initParticles(nParticles: number) {
        for (let i = 0; i < nParticles; i++) {
            this.addParticle(new EffectParticle());
        }
        this.signalParticlesUpdated();
    }

    constructor() {
        super();
        this.initParticles(N_PARTICLES);

        const material = AssetManager.CreateShaderMaterial(AssetManager.DEFAULT_MATERIALS.PARTICLE_TEXTURE_2D_SHADER);
        material.setUniform("opacityInMatrix", true);
        material.setTexture("diffuse", AssetManager.getTexture(PARTICLE_TEXTURE_NAME));
        this.setMaterial(material);

        this.zValue = 0.05;
    }

    /** Returns the next particle in the pool, reusing the oldest when the pool is full. */
    takeParticle(): EffectParticle {
        const particle = this.particles[this.nextParticle];
        this.nextParticle = (this.nextParticle + 1) % this.particles.length;
        return particle;
    }

    protected start(particle: EffectParticle, position: Vec2, velocity: Vec2, gravity: number, lifespan: number,
                    color: Color, startSize: number, endSize: number, twinkleSpeed: number = 0, endColor?: Color) {
        // clone() so particles don't share Vec2/Color objects with the caller or each other.
        particle.position = position.clone();
        particle.velocity = velocity.clone();
        particle.gravity = gravity;
        particle.lifespan = lifespan;
        particle.startColor = color.clone();
        particle.color = color.clone();
        particle.endColor = (endColor ?? color).clone();
        particle.startSize = startSize;
        particle.size = startSize;
        particle.endSize = endSize;
        particle.twinkleSpeed = twinkleSpeed;
        particle.t0 = this.time;
        particle.visible = true;
    }

    emitSparkleTrail(position: Vec2, dt: number) {
        const rate: number = GetAppState().getState(EffectsParticleSystemModel.ControlKeys.SparkleRate);
        this.sparkleAccumulator += rate * dt;
        const palette = ["#ffd54a", "#ff8fcf", "#ffffff"];
        while (this.sparkleAccumulator >= 1) {
            this.sparkleAccumulator -= 1;
            const spread = (Math.random() - 0.5) * 0.6;
            this.start(
                this.takeParticle(),
                position.plus(V2(spread, (Math.random() - 0.5) * 0.3)),
                V2((Math.random() - 0.5) * 1.2, -0.5 - Math.random()),   // drifts slowly downward
                0,
                0.4 + Math.random() * 0.4,
                Color.FromString(palette[Math.floor(Math.random() * palette.length)]),
                0.25 + Math.random() * 0.25,
                0.05,
                8 + Math.random() * 8,
            );
        }
    }

    emitRocketExhaust(position: Vec2, dt: number) {
        this.flameAccumulator += 120 * dt;
        while (this.flameAccumulator >= 1) {
            this.flameAccumulator -= 1;
            this.start(
                this.takeParticle(),
                position.plus(V2((Math.random() - 0.5) * 0.25, 0)),
                V2((Math.random() - 0.5) * 1.2, -7 - Math.random() * 3),
                0,
                0.2 + Math.random() * 0.15,
                Color.FromString("#ffe066"),
                0.45 + Math.random() * 0.2,
                0.1,
                0,
                Color.FromString("#ff3d00"),
            );
        }
        this.smokeAccumulator += 40 * dt;
        while (this.smokeAccumulator >= 1) {
            this.smokeAccumulator -= 1;
            const smoke = Color.FromString("#9e8e84");
            smoke.a = 0.6;
            this.start(
                this.takeParticle(),
                position.plus(V2((Math.random() - 0.5) * 0.3, -0.2)),
                V2((Math.random() - 0.5) * 3, -2.5 - Math.random() * 2),
                0,
                0.8 + Math.random() * 0.5,
                smoke,
                0.3,
                0.9 + Math.random() * 0.4,
                0,
                Color.FromString("#5d4e45"),
            );
        }
    }

    emitDebris(position: Vec2, width: number, color: Color) {
        const count: number = GetAppState().getState(EffectsParticleSystemModel.ControlKeys.DebrisCount);
        for (let i = 0; i < count; i++) {
            const x = (Math.random() - 0.5) * width;
            this.start(
                this.takeParticle(),
                position.plus(V2(x, 0)),
                V2(x * 1.2 + (Math.random() - 0.5) * 2, 2 + Math.random() * 3),
                25,
                0.7 + Math.random() * 0.5,
                color,
                0.3 + Math.random() * 0.25,
                0.2,
            );
        }
    }

    clear() {
        for (const p of this.particles) {
            p.visible = false;
        }
        this.sparkleAccumulator = this.flameAccumulator = this.smokeAccumulator = 0;
        this.signalParticlesUpdated();
    }

    timeUpdate(t: number, ...args: any[]) {
        super.timeUpdate(t, ...args);
        const dt = (this.lastTime === undefined) ? 0 : Math.min(t - this.lastTime, 0.05);
        this.lastTime = t;
        this.time = t;
        this.dt = dt;

        for (const p of this.particles) {
            if (!p.visible) {
                continue;
            }
            const age = t - p.t0;
            if (age > p.lifespan) {
                p.visible = false;
                continue;
            }
            const life = age / p.lifespan;                         // 0 at birth, 1 at death
            p.velocity.y -= p.gravity * dt;
            p.position = p.position.plus(p.velocity.times(dt));  // a new Vec2 each frame; never edited in place
            p.size = p.startSize + (p.endSize - p.startSize) * life;
            // fade out; twinkling flickers the opacity between 40% and 100%.
            const twinkle = p.twinkleSpeed > 0 ? 0.7 + 0.3 * Math.sin(age * p.twinkleSpeed) : 1;
            // blend from startColor to endColor while fading out.
            const s = p.startColor, e = p.endColor;
            p.color = new Color(
                s.r + (e.r - s.r) * life, s.g + (e.g - s.g) * life, s.b + (e.b - s.b) * life,
                s.a * (1 - life) * twinkle
            );
        }
        this.signalParticlesUpdated();
    }
}
