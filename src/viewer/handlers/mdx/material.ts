import MdxModel from './model';
import Layer from './layer';

/**
 * The number of maps the HD shader samples.
 */
export const HD_MAPS = 6;

export function isHdShader(shader: string): boolean {
  return shader === 'Shader_HD_DefaultUnit' || shader === 'Shader_HD_Crystal';
}

/**
 * An MDX material.
 */
export default class Material {
  model: MdxModel;
  shader: string;
  layers: Layer[];
  /**
   * Whether the layers are the PBR maps of one HD surface, rather than drawn one over the other.
   */
  isHd: boolean;

  constructor(model: MdxModel, shader: string, layers: Layer[]) {
    this.model = model;
    this.shader = shader;
    this.layers = layers;
    this.isHd = isHdShader(shader) && layers.length >= HD_MAPS;
  }
}
