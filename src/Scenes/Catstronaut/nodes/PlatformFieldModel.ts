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
    static PoolSize = 16;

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

    /** Smallest and largest vertical gap between platforms. `place` also caps the largest at 85% of the current jump height. */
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

    /**
     * X of the last platform that Lab Cat can reliably stand on (a normal one), and whether the next platform has to
     * allow for a moving one. A moving platform could carry Lab Cat anywhere across the screen, so after one the
     * next platform is placed close and near the middle (`chainUncertain`).
     * Together with `highestY` these describe the "chain" of platforms that makes every game beatable.
     */
    chainX = 0;
    chainUncertain = false;

    /** How much of her full horizontal speed the placement rules assume Lab Cat uses (the rest is slack for the player). */
    static ReachComfort = 0.6;

    /** The height of a jump with the current physics sliders (v²/2g). */
    static JumpHeight(): number {
        const appState = GetAppState();
        const v: number = appState.getState(LabCatPlayerModel.ControlKeys.JumpSpeed);
        const g: number = appState.getState(LabCatPlayerModel.ControlKeys.Gravity);
        return v*v/(2*g);
    }

    /**
     * How far sideways (center to center) Lab Cat can comfortably get while climbing `gap`: she keeps moving
     * sideways until she comes down to the platform's height, plus half of the platform's width. Uses the current
     * sliders, so changing gravity or jump speed can't make the game unbeatable.
     */
    static Reach(gap: number): number {
        const appState = GetAppState();
        const v: number = appState.getState(LabCatPlayerModel.ControlKeys.JumpSpeed);
        const g: number = appState.getState(LabCatPlayerModel.ControlKeys.Gravity);
        const speed: number = appState.getState(LabCatPlayerModel.ControlKeys.MoveSpeed);
        const airTime = (v + Math.sqrt(Math.max(0, v*v - 2*g*gap)))/g;   // time until she is back down at height `gap`
        return PlatformModel.Width/2 + PlatformFieldModel.ReachComfort*speed*airTime;
    }

    /**
     * Puts `platform` at a random spot that is always reachable, with a random behavior.
     *
     * Every game must be beatable, so placement follows one rule: there is always a chain of reliable platforms,
     * each within a jump of the previous one (not higher than 85% of the jump height, and not further to the side
     * than `Reach`). Platforms that can't be relied on are never part of the chain:
     * - a **breaking** platform gives no bounce, so it is only a decoy beside the chain (it doesn't raise `highestY`);
     * - a **moving** platform is part of the chain, but since Lab Cat could land anywhere on it, the next platform
     *   is then placed at the smallest gap and near the middle of the screen.
     */
    place(platform: PlatformModel, behavior?: PlatformBehavior){
        const maxGap = Math.min(PlatformFieldModel.MaxGap, 0.85*PlatformFieldModel.JumpHeight());
        const minGap = Math.min(PlatformFieldModel.MinGap, maxGap);
        const gap = this.chainUncertain ? minGap : minGap + Math.random()*(maxGap - minGap);
        const y = this.highestY + gap;
        const chosen = behavior ?? PlatformFieldModel.ChooseBehavior(y);
        const isDecoy = chosen instanceof BreakingPlatformBehavior;

        const w = LabCatPlayerModel.HalfWidth - PlatformModel.Width/2;
        const reach = PlatformFieldModel.Reach(gap);
        let x = 0;
        for(let attempt=0; attempt<5; attempt++){
            x = this.chainUncertain
                ? (Math.random()*2 - 1)*w/2
                : Math.max(-w, Math.min(w, this.chainX + (Math.random()*2 - 1)*reach));
            // A decoy keeps away from the chain, so it can't sit on top of the next reliable platform.
            if(!isDecoy || Math.abs(x - this.chainX) > PlatformModel.Width + 0.3){ break; }
        }
        platform.prsa.position = V2(x, y);

        if(!isDecoy){
            this.highestY = y;
            this.chainUncertain = chosen instanceof MovingPlatformBehavior;
            if(!this.chainUncertain){ this.chainX = x; }
        }
        platform.setBehavior(chosen);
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
                this.chainX = 0;
                this.chainUncertain = false;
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
