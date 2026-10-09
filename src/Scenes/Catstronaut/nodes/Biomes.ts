import {Color} from "../../../anigraph";

export interface Biome {
    name: string;
    minHeight: number;
    color: Color;
    banner?: string;
}

export class Biomes {
    static All: Biome[] = [
        {name: "The Lab", minHeight: 0, color: Color.FromString("#d7e8dc")},
        {name: "The Sky", minHeight: 30, color: Color.FromString("#cfeaff")},
        {name: "Sunset", minHeight: 70, color: Color.FromString("#ff9e80")},
        {name: "The Storm", minHeight: 120, color: Color.FromString("#4b5a6a")},
        {name: "Space", minHeight: 180, color: Color.FromString("#0b0b1e")},
    ];

    /** How far below a biome's start its color starts blending into the next biome's. */
    static BlendBand = 20;

    static BiomeAt(height: number): Biome {
        let result = Biomes.All[0];
        for (const biome of Biomes.All) {
            if (height >= biome.minHeight) {
                result = biome;
            }
        }
        return result;
    }

    static ColorAt(height: number): Color {
        const index = Biomes.All.indexOf(Biomes.BiomeAt(height));
        const current = Biomes.All[index];
        const next = Biomes.All[index + 1];
        if (!next) {
            return current.color;
        }
        // 0 until the blend band begins, then rising to 1 where the next biome starts.
        const t = Math.max(0, Math.min(1, (height - (next.minHeight - Biomes.BlendBand)) / Biomes.BlendBand));
        return Color.FromRGBA(
            current.color.r + (next.color.r - current.color.r) * t,
            current.color.g + (next.color.g - current.color.g) * t,
            current.color.b + (next.color.b - current.color.b) * t,
            1
        );
    }
}
