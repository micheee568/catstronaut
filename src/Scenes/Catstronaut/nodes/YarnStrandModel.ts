import {AppState, ASerializable, Color, LineModel2D, V2, Vec2} from "../../../anigraph";

/**
 * The player draws it by dragging the mouse. It is a line through a list of points (in world coordinates), drawn by
 * `YarnLineView`. Lab Cat bounces off a finished strand once, and then it snaps and disappears.
 *
 * There is one strand node for the whole game. Never created or released, instead it's hidden when not in use and
 * reused for the next strand.
 */
@ASerializable("YarnStrandModel")
export class YarnStrandModel extends LineModel2D{
    static ControlKeys = {
        MaxInk: "YarnMaxInk",
        InkRecharge: "YarnInkRecharge",
    }

    /** A new point is only added when the cursor has moved at least this far (world units) from the last one. */
    static MinSpacing = 0.3;

    /** The most points a strand can have (the line's vertex array can't grow without being rebuilt). */
    static MaxPoints = 120;

    status: "hidden" | "drawing" | "ready" = "hidden";

    points: Vec2[] = [];

    static SetAppState(appState: AppState){
        appState.addSliderIfMissing(YarnStrandModel.ControlKeys.MaxInk, 10, 2, 30, 0.5);
        appState.addSliderIfMissing(YarnStrandModel.ControlKeys.InkRecharge, 2, 0.2, 10, 0.1);
    }

    constructor(){
        super();
        const base = Color.FromString("#ff6fa5");
        for(let i=0;i<YarnStrandModel.MaxPoints;i++){
            this.verts.addVertex(V2(0, 0), base.GetSpun(0.25*i));
        }
        this.lineWidth = 0.03;
        this.visible = false;
        this.zValue = 0.05;
    }

    begin(point: Vec2){
        this.points = [point.clone()];
        this.status = "drawing";
        this.rebuild();
    }

    /**
     * Adds `point` to the strand being drawn if it is far enough from the last one.
     * @param point where the cursor is, in world coordinates
     * @param inkAvailable how much length the strand may still add
     * @returns the length that was added (0 if the point was skipped), so the caller can spend that much ink
     */
    extend(point: Vec2, inkAvailable: number): number {
        if(this.status !== "drawing" || this.points.length >= YarnStrandModel.MaxPoints){ return 0; }
        const last = this.points[this.points.length - 1];
        const length = point.minus(last).L2();
        if(length < YarnStrandModel.MinSpacing || length > inkAvailable){ return 0; }
        this.points.push(point.clone());
        this.rebuild();
        return length;
    }

    finish(){
        if(this.status !== "drawing"){ return; }
        if(this.points.length >= 2){
            this.status = "ready";
        }else{
            // at least 2 points otherwise strand isn't usable
            this.snap();
        }
    }

    snap(){
        this.status = "hidden";
        this.points = [];
        this.visible = false;
    }

    surfaceYAt(x: number): number | undefined {
        if(this.status !== "ready"){ return undefined; }
        for(let i=0;i<this.points.length - 1;i++){
            const a = this.points[i], b = this.points[i + 1];
            if((x >= a.x && x <= b.x) || (x >= b.x && x <= a.x)){
                if(a.x === b.x){ return Math.max(a.y, b.y); }
                return a.y + (b.y - a.y)*(x - a.x)/(b.x - a.x);
            }
        }
        return undefined;
    }

    get highestY(): number {
        return this.points.reduce((m, p)=>Math.max(m, p.y), -Infinity);
    }

    rebuild(){
        const last = this.points[this.points.length - 1];
        for(let i=0;i<YarnStrandModel.MaxPoints;i++){
            this.verts.position.setAt(i, i < this.points.length ? this.points[i] : last);
        }
        this.visible = true;
        this.signalGeometryUpdate();
    }
}
