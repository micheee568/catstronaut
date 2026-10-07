import {Color} from "../../../anigraph";

/** One region of the climb: its name, the height where it starts and its sky color. */
export interface Biome{
    name: string;
    minHeight: number;
    color: Color;
}

/**
 * # The biomes: lab, sky, sunset, storm and space
 *
 * A plain table, like `PlatformFieldModel.Kinds`. Lab Cat climbs through the biomes in order. The sky behind her
 * (`SkyBackdropModel`) takes its color from here, and the scene model announces each new biome by name.
 * **Add or change biomes in `All`**; keep them sorted by `minHeight`.
 */
export class Biomes{
    /** The biomes, lowest first. */
    static All: Biome[] = [
        {name: "The Lab",   minHeight: 0,   color: Color.FromString("#d7e8dc")},
        {name: "The Sky",   minHeight: 30,  color: Color.FromString("#cfeaff")},
        {name: "Sunset",    minHeight: 70,  color: Color.FromString("#ff9e80")},
        {name: "The Storm", minHeight: 120, color: Color.FromString("#4b5a6a")},
        {name: "Space",     minHeight: 180, color: Color.FromString("#0b0b1e")},
    ];

    /** How far below a biome's start (in world units) its color starts blending into the next biome's. */
    static BlendBand = 20;

    /** The biome that contains `height`. */
    static At(height: number): Biome {
        let result = Biomes.All[0];
        for(const biome of Biomes.All){
            if(height >= biome.minHeight){ result = biome; }
        }
        return result;
    }

    /** The sky color at `height`: the biome's own color, fading into the next biome's color just before it starts. */
    static ColorAt(height: number): Color {
        const index = Biomes.All.indexOf(Biomes.At(height));
        const current = Biomes.All[index];
        const next = Biomes.All[index + 1];
        if(!next){ return current.color; }
        // 0 until the blend band begins, then rising to 1 where the next biome starts.
        const t = Math.max(0, Math.min(1, (height - (next.minHeight - Biomes.BlendBand))/Biomes.BlendBand));
        return Color.FromRGBA(
            current.color.r + (next.color.r - current.color.r)*t,
            current.color.g + (next.color.g - current.color.g)*t,
            current.color.b + (next.color.b - current.color.b)*t,
            1
        );
    }
}
