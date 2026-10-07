import {AMeshModel2D, ASerializable, AssetManager, Color, V2, Vec2, VertexArray2D} from "../../../anigraph";
import {Biomes} from "./Biomes";

/**
 * A tall strip of triangles behind everything, drawn as a triangle mesh with one color per vertex. The vertices come in
 * rows of two (left and right), and each row is colored for the biome at that height
 */
@ASerializable("SkyBackdropModel")
export class SkyBackdropModel extends AMeshModel2D {
    static NRows = 24;
    static HalfSize = 12;

    /** True once the whole screen is in the last biome (space); the strip is hidden then and the space image shows. */
    inSpace: boolean = false;

    static rowOffset(i: number): number {
        return -SkyBackdropModel.HalfSize + 2 * SkyBackdropModel.HalfSize * i / (SkyBackdropModel.NRows - 1);
    }

    constructor() {
        const positions: Vec2[] = [];
        const colors: Color[] = [];
        for (let i = 0; i < SkyBackdropModel.NRows; i++) {
            const y = SkyBackdropModel.rowOffset(i);
            positions.push(V2(-SkyBackdropModel.HalfSize, y), V2(SkyBackdropModel.HalfSize, y));
            colors.push(Color.White(), Color.White());
        }
        const verts = VertexArray2D.FromLists(positions, colors);
        for (let i = 0; i < SkyBackdropModel.NRows - 1; i++) {
            const a = 2 * i, b = 2 * i + 1, c = 2 * i + 2, d = 2 * i + 3;
            verts.addTriangleIndices([a, b, c]);
            verts.addTriangleIndices([b, d, c]);
        }
        super(verts);
        this.setMaterial(AssetManager.Create2DRGBAMaterial());
        this.zValue = -0.5;
    }

    /**
     * Moves the strip to be centered at `cameraY` and colors each row for the height it now covers.
     * @param cameraY the world y of the center of the screen
     */
    followCamera(cameraY: number) {
        this.prsa.position = V2(0, cameraY);
        this.signalTransformUpdate();
        for (let i = 0; i < SkyBackdropModel.NRows; i++) {
            const color = Biomes.ColorAt(cameraY + SkyBackdropModel.rowOffset(i));
            this.verts.color.setAt(2 * i, color);
            this.verts.color.setAt(2 * i + 1, color);
        }
        this.signalGeometryUpdate();
        // the bottom of the screen is the lowest height we can see, once its in space, everything is.
        const last = Biomes.All[Biomes.All.length - 1];
        this.inSpace = cameraY - 10 >= last.minHeight;
        this.visible = !this.inSpace;
    }
}
