import {ASerializable, AssetManager, Color, Polygon2D, V2, Vec2} from "../../../anigraph";
import {PolygonModel2D} from "../../../anigraph/starter/nodes/polygon2D";
import {PlatformModel} from "./PlatformModel";

/**
 * # One half of a cracked platform
 *
 * When a breaking platform is landed on, the field starts two of these (a left half and a right half). Each is the
 * platform's half-rectangle with a jagged crack along the inner edge; together they fit like the whole platform.
 * Each half then tumbles away: it flies outward, falls under gravity and spins, and hides after `Lifespan` seconds.
 * Pieces are pooled and reused by `PlatformFieldModel`, never created during play.
 */
@ASerializable("BrokenPieceModel")
export class BrokenPieceModel extends PolygonModel2D{
    /** Seconds a piece lives before it is hidden. */
    static Lifespan = 1.5;
    /** Downward acceleration in world units/second². */
    static Gravity = 22;

    /**
     * The crack, as x offsets from the platform's center at four heights going from the top edge to the bottom edge.
     * Both halves use the same offsets, so they fit together.
     */
    static CrackX = [0, 0.18, -0.12, 0.1];

    /** +1 for the right half, -1 for the left half. */
    side: number;
    velocity: Vec2 = V2(0, 0);
    angularVelocity: number = 0;
    /** Seconds since this piece started. */
    age: number = 0;

    /**
     * The outline of one half, centered on the half's own center so that it spins around itself.
     * Vertices go CLOCKWISE (required by the polygon renderer). Platform half-width is `W/2`; the half is `W/4` each side.
     */
    static HalfOutline(side: number, color: Color): Polygon2D{
        const hw = PlatformModel.Width/4;       // half of one half's width
        const hh = PlatformModel.Height/2;
        const ys = [hh, hh/3, -hh/3, -hh];      // heights of the four crack points
        // Crack points in this half's own coordinates (the half's center is at +-hw from the platform center).
        const crack = BrokenPieceModel.CrackX.map((x, i)=>V2(x + (side < 0 ? hw : -hw), ys[i]));
        const positions = (side < 0)
            ? [V2(-hw, hh), ...crack, V2(-hw, -hh)]                          // left half: crack down its right edge
            : [crack[0], V2(hw, hh), V2(hw, -hh), crack[3], crack[2], crack[1]];   // right half: crack up its left edge
        return Polygon2D.FromLists(positions, positions.map(()=>color));
    }

    /** `side` is -1 for a left half and +1 for a right half. Defaults to left so it can be constructed with no arguments. */
    constructor(side: number = -1){
        super(BrokenPieceModel.HalfOutline(side, Color.White()));
        this.side = side;
        this.setMaterial(AssetManager.Create2DRGBAMaterial());
        this.visible = false;
    }

    /** Starts this half falling away from `platform`, in the platform's color. */
    start(platform: PlatformModel, color: Color){
        const hw = PlatformModel.Width/4;
        this.verts.FillColor(color);
        this.signalGeometryUpdate();
        this.prsa.position = V2(platform.prsa.position.x + this.side*hw, platform.prsa.position.y);
        this.prsa.rotation = 0;
        // Outward and a little up, spinning away from the crack (left half counterclockwise, right half clockwise).
        this.velocity = V2(this.side*(1.2 + Math.random()*1.0), 1 + Math.random()*1.5);
        this.angularVelocity = -this.side*(1.5 + Math.random()*2);
        this.age = 0;
        this.visible = true;
    }

    /** Moves the piece; hides it when it is old. */
    update(dt: number){
        if(!this.visible){ return; }
        this.age += dt;
        if(this.age > BrokenPieceModel.Lifespan){
            this.visible = false;
            return;
        }
        this.velocity.y -= BrokenPieceModel.Gravity*dt;
        this.prsa.position = this.prsa.position.plus(this.velocity.times(dt));
        this.prsa.rotation += this.angularVelocity*dt;
    }
}
