import {AMeshModel2D, ASerializable, AssetManager, Color, V2, Vec2, VertexArray2D} from "../../../anigraph";
import {Biomes} from "./Biomes";

/**
 * # The sky
 *
 * A tall strip of triangles behind everything, drawn as a triangle mesh with one color per vertex. The vertices come in
 * rows of two (left and right), and each row is colored for the biome at that height, so the colors blend smoothly
 * from one biome into the next. Every frame the strip follows the camera and the rows are recolored for the heights
 * they now cover, so the biome borders appear to scroll down the screen as Lab Cat climbs.
 */
@ASerializable("SkyBackdropModel")
export class SkyBackdropModel extends AMeshModel2D{
    /** How many rows of vertices the strip has. More rows make smoother blends. */
    static NRows = 24;

    /** Half the width and height of the strip in world units. Larger than the visible area, so no edge shows. */
    static HalfSize = 12;

    /** True once the whole screen is in the last biome (space); the strip is hidden then and the space image shows. */
    inSpace: boolean = false;

    /** The row `i` is at world y offset `rowOffset(i)` from the strip's center. */
    static rowOffset(i: number): number {
        return -SkyBackdropModel.HalfSize + 2*SkyBackdropModel.HalfSize*i/(SkyBackdropModel.NRows - 1);
    }

    constructor(){
        // Two vertices per row (left, right), all white for now; `followCamera` sets the real colors.
        const positions: Vec2[] = [];
        const colors: Color[] = [];
        for(let i=0;i<SkyBackdropModel.NRows;i++){
            const y = SkyBackdropModel.rowOffset(i);
            positions.push(V2(-SkyBackdropModel.HalfSize, y), V2(SkyBackdropModel.HalfSize, y));
            colors.push(Color.White(), Color.White());
        }
        const verts = VertexArray2D.FromLists(positions, colors);
        // Each pair of neighboring rows is a quad, made of two triangles.
        for(let i=0;i<SkyBackdropModel.NRows - 1;i++){
            const a = 2*i, b = 2*i + 1, c = 2*i + 2, d = 2*i + 3;
            verts.addTriangleIndices([a, b, c]);
            verts.addTriangleIndices([b, d, c]);
        }
        super(verts);
        this.setMaterial(AssetManager.Create2DRGBAMaterial());
        // Behind the platforms and Lab Cat (which are at 0 and above).
        this.zValue = -0.5;
    }

    /**
     * Moves the strip to be centered at `cameraY` and colors each row for the height it now covers.
     * @param cameraY the world y of the center of the screen
     */
    followCamera(cameraY: number){
        this.prsa.position = V2(0, cameraY);
        this.signalTransformUpdate();
        for(let i=0;i<SkyBackdropModel.NRows;i++){
            const color = Biomes.ColorAt(cameraY + SkyBackdropModel.rowOffset(i));
            this.verts.color.setAt(2*i, color);
            this.verts.color.setAt(2*i + 1, color);
        }
        this.signalGeometryUpdate();
        // The bottom of the screen is the lowest height we can see; once it is in space, everything is.
        const last = Biomes.All[Biomes.All.length - 1];
        this.inSpace = cameraY - 10 >= last.minHeight;
        this.visible = !this.inSpace;
    }
}
