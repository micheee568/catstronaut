import {AGroupNodeModel2D, ASerializable, V2} from "../../../anigraph";
import {PlatformModel} from "./PlatformModel";
import {
    BreakingPlatformBehavior,
    MovingPlatformBehavior,
    NormalPlatformBehavior,
    PlatformBehavior
} from "./PlatformBehaviors";
import {LabCatPlayerModel} from "./LabCatPlayerModel";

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
        {make: ()=>new BreakingPlatformBehavior(), weight: 2, minHeight: 30},
    ];

    /** Smallest and largest vertical gap between platforms. The largest must stay below the jump height (~4.3). */
    static MinGap = 1.6;
    static MaxGap = 3.6;

    platforms: PlatformModel[] = [];

    /** Y of the highest platform placed so far. New platforms go above it. */
    highestY: number = 0;

    constructor(){
        super();
        for(let i=0;i<PlatformFieldModel.PoolSize;i++){
            const platform = new PlatformModel();
            this.platforms.push(platform);
            this.addChild(platform);
        }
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
    }

    /** Y of the center of the starting platform, directly under where Lab Cat starts (see the scene model). */
    static StartPlatformY = -3;

    /**
     * Starts a new game. The first platform is always a normal one at a fixed spot under Lab Cat, so the game can't
     * start unwinnable; the rest are random, going up.
     */
    reset(){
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
        for(const p of this.platforms){
            if(p.visible){ p.behavior.update(p, t, dt); }
        }
    }

    /** Time of the previous frame. */
    lastTime?: number;
}
