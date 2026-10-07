import {AGroupNodeModel2D, ASerializable, Color, GetAppState, V2} from "../../../anigraph";
import {BrokenPieceModel} from "./BrokenPieceModel";
import {PowerupModel} from "./PowerupModel";
import {PowerupBehavior, RocketPowerupBehavior} from "./PowerupBehaviors";
import {PlatformModel} from "./PlatformModel";
import {
    BreakingPlatformBehavior,
    MovingPlatformBehavior,
    NormalPlatformBehavior,
    PlatformBehavior,
    PlatformWorld
} from "./PlatformBehaviors";
import {LabCatPlayerModel} from "./LabCatPlayerModel";
import type {EffectsParticleSystemModel} from "./EffectsParticleSystemModel";

/**
 * One entry of the platform-kind table: how to make the behavior, how often it appears (`weight`, relative), and
 * the height (score) above which it can appear.
 */
interface PlatformKind{
    make: () => PlatformBehavior;
    weight: number;
    minHeight: number;
}

/**
 * One entry of the powerup table: how to make the behavior, its chance of appearing on a normal platform that is
 * being placed, and the height above which it can appear.
 */
interface PowerupKind{
    make: () => PowerupBehavior;
    chance: () => number;
    minHeight: number;
}

/**
 * # The platform pool
 *
 * A group node holding a fixed number of platforms. Platforms are never created or released during play: when one
 * falls below the screen it is moved above the top (`recycleBelow`). That's the "reuse nodes" pattern from the docs.
 */
@ASerializable("PlatformFieldModel")
export class PlatformFieldModel extends AGroupNodeModel2D{
    /** How many platforms exist. Must cover the screen: visible height (20) / typical gap (~2.5) plus slack. */
    static PoolSize = 14;

    /**
     * The table of platform kinds. **Add new kinds here** (see `PlatformBehaviors.ts`).
     * `minHeight` makes the game harder as you climb.
     */
    static Kinds: PlatformKind[] = [
        {make: ()=>new NormalPlatformBehavior(), weight: 6, minHeight: 0},
        {make: ()=>new MovingPlatformBehavior(), weight: 2, minHeight: 15},
        {make: ()=>new BreakingPlatformBehavior(), weight: 2, minHeight: 10},
    ];

    /** The table of powerups. **Add new powerups here** (see `PowerupBehaviors.ts`). */
    static PowerupKinds: PowerupKind[] = [
        {make: ()=>new RocketPowerupBehavior(), chance: ()=>GetAppState().getState(RocketPowerupBehavior.ControlKeys.Chance), minHeight: 5},
    ];

    /** Number of reusable powerup pickups, and of cracked-platform pairs (a pair is a left and a right half). */
    static PowerupPoolSize = 2;
    static BrokenPairPoolSize = 4;

    /** Smallest and largest vertical gap between platforms. The largest must stay below the jump height (~4.3). */
    static MinGap = 1.6;
    static MaxGap = 3.6;

    platforms: PlatformModel[] = [];

    /** Powerup pickups. A free one (not visible) is reused when a platform gets a powerup. */
    powerups: PowerupModel[] = [];

    /** Halves of cracked platforms; pair i is pieces `2*i` (left) and `2*i + 1` (right). */
    pieces: BrokenPieceModel[] = [];
    nextPair = 0;

    /** The shared particle system, passed to platform behaviors. The scene model sets it before the first frame. */
    effects!: EffectsParticleSystemModel;

    /** Y of the highest platform placed so far. New platforms go above it. */
    highestY: number = 0;

    constructor(){
        super();
        for(let i=0;i<PlatformFieldModel.PoolSize;i++){
            const platform = new PlatformModel();
            this.platforms.push(platform);
            this.addChild(platform);
        }
        for(let i=0;i<PlatformFieldModel.PowerupPoolSize;i++){
            const powerup = new PowerupModel();
            this.powerups.push(powerup);
            this.addChild(powerup);
        }
        for(let i=0;i<PlatformFieldModel.BrokenPairPoolSize;i++){
            for(const side of [-1, 1]){
                const piece = new BrokenPieceModel(side);
                // Just behind the platforms (z 0), so falling halves look like the platform breaking apart.
                piece.zValue = 0.02;
                this.pieces.push(piece);
                this.addChild(piece);
            }
        }
    }

    /** The current frame time, for the `world` passed to behaviors. */
    time = 0;

    /** What platform behaviors get as their last argument. */
    get world(): PlatformWorld{
        return {effects: this.effects, field: this, time: this.time};
    }

    /**
     * Picks a random platform kind, among those allowed at `height`, by weight. `height` is a world y; it is
     * measured from the starting platform (and never below 0), so the first kinds in `Kinds` must have minHeight 0.
     */
    static ChooseBehavior(worldY: number): PlatformBehavior{
        const height = Math.max(0, worldY - PlatformFieldModel.StartPlatformY);
        const allowed = PlatformFieldModel.Kinds.filter(k=>height >= k.minHeight);
        let r = Math.random()*allowed.reduce((sum, k)=>sum + k.weight, 0);
        for(const kind of allowed){
            r -= kind.weight;
            if(r <= 0){ return kind.make(); }
        }
        return allowed[0].make();
    }

    /** Puts `platform` at a random x, a random gap above the highest platform, with a random behavior. */
    place(platform: PlatformModel, behavior?: PlatformBehavior){
        const gap = PlatformFieldModel.MinGap + Math.random()*(PlatformFieldModel.MaxGap - PlatformFieldModel.MinGap);
        this.highestY += gap;
        const w = LabCatPlayerModel.HalfWidth - PlatformModel.Width/2;
        platform.prsa.position = V2((Math.random()*2 - 1)*w, this.highestY);
        platform.setBehavior(behavior ?? PlatformFieldModel.ChooseBehavior(this.highestY));
        this.updatePowerupsFor(platform);
    }

    /**
     * Called when `platform` has just been placed. Takes away an uncollected powerup that was sitting on the platform's
     * old position, then maybe puts a new one on it: only on normal platforms, above each kind's `minHeight`, by chance.
     */
    updatePowerupsFor(platform: PlatformModel){
        for(const pu of this.powerups){
            if(pu.platform === platform && !pu.collected){ pu.hide(); }
        }
        if(!(platform.behavior instanceof NormalPlatformBehavior)){ return; }
        const height = platform.top - PlatformFieldModel.StartPlatformY;
        const free = this.powerups.find(pu=>!pu.visible);
        if(!free){ return; }
        for(const kind of PlatformFieldModel.PowerupKinds){
            if(height >= kind.minHeight && Math.random() < kind.chance()){
                free.setBehavior(kind.make(), platform);
                return;
            }
        }
    }

    /** Starts a cracked platform falling apart: the next pair of broken halves, in `color`. */
    crumble(platform: PlatformModel, color: Color){
        this.pieces[2*this.nextPair].start(platform, color);
        this.pieces[2*this.nextPair + 1].start(platform, color);
        this.nextPair = (this.nextPair + 1) % PlatformFieldModel.BrokenPairPoolSize;
    }

    /** Y of the center of the starting platform, directly under where Lab Cat starts (see the scene model). */
    static StartPlatformY = -3;

    /**
     * Starts a new game. The first platform is always a normal one at a fixed spot under Lab Cat, so the game can't
     * start unwinnable; the rest are random, going up.
     */
    reset(){
        this.powerups.forEach(pu=>pu.hide());
        this.pieces.forEach(piece=>{ piece.visible = false; });
        this.platforms.forEach((p, i)=>{
            if(i === 0){
                p.prsa.position = V2(0, PlatformFieldModel.StartPlatformY);
                p.setBehavior(new NormalPlatformBehavior());
                this.highestY = PlatformFieldModel.StartPlatformY;
            }else{
                this.place(p);
            }
        });
    }

    /** Moves every platform that fell below `bottomY` to above the highest one. */
    recycleBelow(bottomY: number){
        for(const p of this.platforms){
            if(p.top < bottomY - 1){
                this.place(p);
            }
        }
    }

    /** Runs each visible platform's behavior update. */
    timeUpdate(t: number, ...args: any[]){
        super.timeUpdate(t, ...args);
        const dt = (this.lastTime === undefined) ? 0 : Math.min(t - this.lastTime, 0.05);
        this.lastTime = t;
        this.time = t;
        for(const p of this.platforms){
            if(p.visible){ p.behavior.update(p, dt, this.world); }
        }
        // An uncollected powerup rides on top of its platform (which may be a sliding one).
        for(const pu of this.powerups){
            if(pu.visible && !pu.collected && pu.platform){
                pu.prsa.position = V2(pu.platform.prsa.position.x, pu.platform.top + 0.5);
            }
        }
        for(const piece of this.pieces){ piece.update(dt); }
    }

    /** Time of the previous frame. */
    lastTime?: number;
}
