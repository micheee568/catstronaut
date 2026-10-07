import {AppState, ASerializable, AssetManager, Color, GetAppState, V2, Vec2} from "../../../anigraph";
import {
    AInstancedParticleSystemModel2D
} from "../../../anigraph/starter/nodes/instancedparticlesystem2d/AInstancedParticleSystemModel2D";
import {EffectParticle} from "./EffectParticle";

/** Most effect particles visible at once. The pool is reused, oldest first. */
const N_PARTICLES = 600;
/** The name the particle texture is stored under in the AssetManager. */
const PARTICLE_TEXTURE_NAME = "CatstronautEffectParticle";

/**
 * # All of the game's particle effects
 *
 * One particle system shared by every effect. Each effect is an `emitXxx` method that takes particles from the pool
 * and sets their fields (position, velocity, gravity, lifespan, colors, sizes); `timeUpdate` then moves and fades
 * every visible particle the same way. To add an effect (steam, say) write another `emitXxx` method and call it from
 * a platform behavior's hooks, which receive this system as their `effects` argument.
 *
 * Particles are never created or destroyed during play: "emitting" takes the oldest one and makes it visible,
 * "dying" hides it.
 *
 * Unlike the ParticlePlayground's `t0 = -1` pattern, emitters here set `t0` directly: they are only called from the
 * scene model's frame update, so `t0` is always a frame time anyway.
 */
@ASerializable("EffectsParticleSystemModel")
export class EffectsParticleSystemModel extends AInstancedParticleSystemModel2D<EffectParticle>{
    static ControlKeys = {
        SparkleRate: "CatstronautSparkleRate",
        DebrisCount: "CatstronautDebrisCount",
    }

    /** Index of the next particle to reuse (cycles through the pool). */
    nextParticle = 0;
    /** Fractional sparkles owed; lets a rate of e.g. 30/s work at any frame rate. */
    sparkleAccumulator = 0;
    /** Same idea for the rocket's flame and smoke. */
    flameAccumulator = 0;
    smokeAccumulator = 0;
    /** Time of the previous frame. */
    lastTime?: number;
    /** The latest frame time, recorded in `t0` by emitters. */
    time = 0;
    /** Seconds between the last two frames (0 on the first), for callers that emit per frame. */
    dt = 0;

    /** Adds the effect sliders. The scene model calls this from `initAppState`. */
    static SetAppState(appState: AppState){
        appState.addSliderIfMissing(EffectsParticleSystemModel.ControlKeys.SparkleRate, 40, 0, 150, 1);
        appState.addSliderIfMissing(EffectsParticleSystemModel.ControlKeys.DebrisCount, 12, 0, 40, 1);
    }

    /** Loads the particle shaders and texture. The scene model calls this from `PreloadAssets`. */
    static async PreloadAssets(){
        await AssetManager.loadShaderMaterialModel(AssetManager.DEFAULT_MATERIALS.INSTANCED_TEXTURE2D_SHADER);
        await AssetManager.loadShaderMaterialModel(AssetManager.DEFAULT_MATERIALS.PARTICLE_TEXTURE_2D_SHADER);
        await AssetManager.loadTexture("./images/gradientParticle.png", PARTICLE_TEXTURE_NAME);
    }

    /** Creates `nParticles` hidden particles: the most that can ever be visible at once. */
    initParticles(nParticles: number){
        for(let i=0;i<nParticles;i++){
            this.addParticle(new EffectParticle());
        }
        this.signalParticlesUpdated();
    }

    constructor(){
        super();
        this.initParticles(N_PARTICLES);

        // Each particle is drawn as the texture times its color; opacityInMatrix lets color alpha set opacity.
        const material = AssetManager.CreateShaderMaterial(AssetManager.DEFAULT_MATERIALS.PARTICLE_TEXTURE_2D_SHADER);
        material.setUniform("opacityInMatrix", true);
        material.setTexture("diffuse", AssetManager.getTexture(PARTICLE_TEXTURE_NAME));
        this.setMaterial(material);

        // In front of the platforms (z 0), behind Lab Cat (z 0.1).
        this.zValue = 0.05;
    }

    /** Returns the next particle in the pool, reusing the oldest when the pool is full. */
    takeParticle(): EffectParticle{
        const particle = this.particles[this.nextParticle];
        this.nextParticle = (this.nextParticle + 1) % this.particles.length;
        return particle;
    }

    /** Sets the fields every effect needs, and makes `particle` visible. */
    protected start(particle: EffectParticle, position: Vec2, velocity: Vec2, gravity: number, lifespan: number,
                    color: Color, startSize: number, endSize: number, twinkleSpeed: number = 0, endColor?: Color){
        // clone() so particles don't share Vec2/Color objects with the caller (or each other).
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

    /**
     * Sparkle trail: call every frame while the effect should be on. Emits `SparkleRate` sparkles per second
     * (using `dt`, so the look doesn't depend on frame rate): small gold/pink/white dots that drift and fade.
     */
    emitSparkleTrail(position: Vec2, dt: number){
        const rate: number = GetAppState().getState(EffectsParticleSystemModel.ControlKeys.SparkleRate);
        this.sparkleAccumulator += rate*dt;
        const palette = ["#ffd54a", "#ff8fcf", "#ffffff"];
        while(this.sparkleAccumulator >= 1){
            this.sparkleAccumulator -= 1;
            const spread = (Math.random() - 0.5)*0.6;
            this.start(
                this.takeParticle(),
                position.plus(V2(spread, (Math.random() - 0.5)*0.3)),
                V2((Math.random() - 0.5)*1.2, -0.5 - Math.random()*1.0),   // drifts slowly downward
                0,
                0.4 + Math.random()*0.4,
                Color.FromString(palette[Math.floor(Math.random()*palette.length)]),
                0.25 + Math.random()*0.25,
                0.05,
                8 + Math.random()*8,
            );
        }
    }

    /**
     * Rocket exhaust: call every frame while a rocket is burning, with the nozzle position. Emits, per second:
     * - flame: fast, straight down, yellow turning orange-red, shrinking, very short-lived;
     * - smoke/dust: slower, drifting sideways as it falls, grey-brown, growing and fading.
     * Both use `dt`, so the look doesn't depend on frame rate.
     */
    emitRocketExhaust(position: Vec2, dt: number){
        this.flameAccumulator += 120*dt;
        while(this.flameAccumulator >= 1){
            this.flameAccumulator -= 1;
            this.start(
                this.takeParticle(),
                position.plus(V2((Math.random() - 0.5)*0.25, 0)),
                V2((Math.random() - 0.5)*1.2, -7 - Math.random()*3),
                0,
                0.2 + Math.random()*0.15,
                Color.FromString("#ffe066"),
                0.45 + Math.random()*0.2,
                0.1,
                0,
                Color.FromString("#ff3d00"),
            );
        }
        this.smokeAccumulator += 40*dt;
        while(this.smokeAccumulator >= 1){
            this.smokeAccumulator -= 1;
            const smoke = Color.FromString("#9e8e84");
            smoke.a = 0.6;
            this.start(
                this.takeParticle(),
                position.plus(V2((Math.random() - 0.5)*0.3, -0.2)),
                V2((Math.random() - 0.5)*3, -2.5 - Math.random()*2),
                0,
                0.8 + Math.random()*0.5,
                smoke,
                0.3,
                0.9 + Math.random()*0.4,
                0,
                Color.FromString("#5d4e45"),
            );
        }
    }

    /**
     * Debris: a burst of chunks across a platform of `width` centered at `position`, in the platform's `color`.
     * They fly up and sideways, then fall under gravity while fading.
     */
    emitDebris(position: Vec2, width: number, color: Color){
        const count: number = GetAppState().getState(EffectsParticleSystemModel.ControlKeys.DebrisCount);
        for(let i=0;i<count;i++){
            const x = (Math.random() - 0.5)*width;
            this.start(
                this.takeParticle(),
                position.plus(V2(x, 0)),
                V2(x*1.2 + (Math.random() - 0.5)*2, 2 + Math.random()*3),
                25,
                0.7 + Math.random()*0.5,
                color,
                0.3 + Math.random()*0.25,
                0.2,
            );
        }
    }

    /** Hides every particle (used when a game restarts). */
    clear(){
        for(const p of this.particles){ p.visible = false; }
        this.sparkleAccumulator = this.flameAccumulator = this.smokeAccumulator = 0;
        this.signalParticlesUpdated();
    }

    /** Moves, shrinks/grows and fades every visible particle, and hides the ones past their lifespan. */
    timeUpdate(t: number, ...args: any[]){
        super.timeUpdate(t, ...args);
        const dt = (this.lastTime === undefined) ? 0 : Math.min(t - this.lastTime, 0.05);
        this.lastTime = t;
        this.time = t;
        this.dt = dt;

        for(const p of this.particles){
            if(!p.visible){ continue; }
            const age = t - p.t0;
            if(age > p.lifespan){
                p.visible = false;
                continue;
            }
            const life = age/p.lifespan;                         // 0 at birth, 1 at death
            p.velocity.y -= p.gravity*dt;
            p.position = p.position.plus(p.velocity.times(dt));  // a new Vec2 each frame; never edited in place
            p.size = p.startSize + (p.endSize - p.startSize)*life;
            // Fade out; twinkling flickers the opacity between 40% and 100%.
            const twinkle = p.twinkleSpeed > 0 ? 0.7 + 0.3*Math.sin(age*p.twinkleSpeed) : 1;
            // Blend from startColor to endColor while fading out.
            const s = p.startColor, e = p.endColor;
            p.color = new Color(
                s.r + (e.r - s.r)*life, s.g + (e.g - s.g)*life, s.b + (e.b - s.b)*life,
                s.a*(1 - life)*twinkle
            );
        }
        this.signalParticlesUpdated();
    }
}
