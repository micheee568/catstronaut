import {ALabel, Color, Mat3} from "../../../anigraph";
import {
    AInstancedParticleSystemView2D
} from "../../../anigraph/starter/nodes/instancedparticlesystem2d/AInstancedParticleSystemView2D";
import {EffectParticle} from "./EffectParticle";

/**
 * Draws the effect particles: each visible one is the soft-dot texture, scaled to its size and tinted by its color.
 * The view only reads particle data; `signalParticlesUpdated()` makes it copy the data to the GPU.
 */
@ALabel("EffectsParticleSystemView")
export class EffectsParticleSystemView extends AInstancedParticleSystemView2D<EffectParticle>{
    /** Scale the unit square to the particle's size, then move it to its position. */
    get2DTransformForParticleIndex(i: number): Mat3 {
        const particle = this.model.particles[i];
        return Mat3.Translation2D(particle.position).times(Mat3.Scale2D(particle.size));
    }

    /** The particle's color multiplies the texture. */
    getColorForParticleIndex(i: number): Color {
        return this.model.particles[i].color;
    }

    /** Copies every particle to the GPU. Hidden ones get an all-zero transform, which shrinks them to nothing. */
    updateParticles(...args:any[]) {
        for(let i=0;i<this.model.particles.length;i++){
            if(!this.model.particles[i].visible){
                this.particlesElement.setMatrixAt(i, Mat3.Zeros());
            }else{
                this.particlesElement.setMatrixAndColorAt(i, this._getTransformForParticleIndex(i), this._getColorForParticleIndex(i), true);
            }
        }
        this.particlesElement.setNeedsUpdate();
    }
}
