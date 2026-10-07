import {AppState, ASerializable, Color, GetAppState, LineModel2D, V2, Vec2} from "../../../anigraph";

/**
 * # A strand of yarn
 *
 * The player draws it by dragging the mouse. It is a line through a list of points (in world coordinates), drawn by
 * `YarnLineView`. Lab Cat bounces off a finished strand once, and then it snaps and disappears.
 *
 * There is one strand node for the whole game. It is never created or released: it is hidden when not in use and
 * reused for the next strand.
 */
@ASerializable("YarnStrandModel")
export class YarnStrandModel extends LineModel2D{
    /** Names of this node's control-panel entries. */
    static ControlKeys = {
        MaxInk: "YarnMaxInk",
        InkRecharge: "YarnInkRecharge",
    }

    /** A new point is only added when the cursor has moved at least this far (world units) from the last one. */
    static MinSpacing = 0.3;

    /** The most points a strand can have (the line's vertex array can't grow without being rebuilt). */
    static MaxPoints = 120;

    /** "hidden": not in use. "drawing": the player is dragging. "ready": finished, and Lab Cat can bounce off it. */
    status: "hidden" | "drawing" | "ready" = "hidden";

    /** The points of the current strand, in order. */
    points: Vec2[] = [];

    /** Adds the ink sliders. Static, because the scene model calls it before any node exists. */
    static SetAppState(appState: AppState){
        appState.addSliderIfMissing(YarnStrandModel.ControlKeys.MaxInk, 10, 2, 30, 0.5);
        appState.addSliderIfMissing(YarnStrandModel.ControlKeys.InkRecharge, 2, 0.2, 10, 0.1);
    }

    constructor(){
        super();
        // The line always has MaxPoints vertices (it can't grow once drawn); `rebuild` moves them into place.
        // Colors shift a little along the strand, and the line blends each point's color into the next.
        const base = Color.FromString("#ff6fa5");
        for(let i=0;i<YarnStrandModel.MaxPoints;i++){
            this.verts.addVertex(V2(0, 0), base.GetSpun(0.25*i));
        }
        this.lineWidth = 0.03;
        this.visible = false;
        // In front of the platforms but behind Lab Cat.
        this.zValue = 0.05;
    }

    /** Starts a new strand at `point`. Whatever strand there was is replaced. */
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

    /** Ends the drag. A strand needs at least two points to be usable; otherwise it is thrown away. */
    finish(){
        if(this.status !== "drawing"){ return; }
        if(this.points.length >= 2){
            this.status = "ready";
        }else{
            this.snap();
        }
    }

    /** Removes the strand (used after a bounce, or when it falls off the screen). */
    snap(){
        this.status = "hidden";
        this.points = [];
        this.visible = false;
    }

    /**
     * The height of the strand at `x`: the y of the first segment that spans `x`, or undefined if none does.
     * Only a finished strand can be stood on.
     */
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

    /** The highest point of the strand: once even that is below the screen, the strand is off screen. */
    get highestY(): number {
        return this.points.reduce((m, p)=>Math.max(m, p.y), -Infinity);
    }

    /**
     * Moves the line's vertices onto `points` and tells the view to redraw. Vertices past the end of the strand
     * sit on its last point, so the segments after the end have no length and nothing extra is drawn.
     */
    rebuild(){
        const last = this.points[this.points.length - 1];
        for(let i=0;i<YarnStrandModel.MaxPoints;i++){
            this.verts.position.setAt(i, i < this.points.length ? this.points[i] : last);
        }
        this.visible = true;
        this.signalGeometryUpdate();
    }
}
