import Model from '../../../parsers/mdlx/model';
import AnimatedObject from '../../../parsers/mdlx/animatedobject';
import Sequence from '../../../parsers/mdlx/sequence';
import { getAnimation } from './utils';

/**
 * The value of the last keyframe up to the end of the sequence, or the static value if there's none.
 */
function getValueAtEnd(object: AnimatedObject, name: string, staticValue: number, sequence: Sequence): number {
  const animation = getAnimation(object, name);
  const [start, end] = sequence.interval;
  let bestFrame = -Infinity;
  let value = staticValue;

  if (animation) {
    for (let i = 0, l = animation.frames.length; i < l; i++) {
      const frame = animation.frames[i];

      if (frame <= end && frame > bestFrame && (animation.globalSequenceId !== -1 || frame >= start)) {
        bestFrame = frame;
        value = animation.values[i][0];
      }
    }
  }

  return value;
}

/**
 * How visible a geoset is when the sequence ends.
 *
 * Either its geoset animation or all of the layers of its material can hide it.
 */
export function getGeosetAlphaAtEnd(model: Model, geosetIndex: number, sequence: Sequence): number {
  const geosetAnimation = model.geosetAnimations.find((geosetAnimation) => geosetAnimation.geosetId === geosetIndex);
  const material = model.materials[model.geosets[geosetIndex].materialId];
  const geosetAlpha = geosetAnimation ? getValueAtEnd(geosetAnimation, 'KGAO', geosetAnimation.alpha, sequence) : 1;
  let materialAlpha = 1;

  if (material && material.layers.length) {
    materialAlpha = Math.max(0, ...material.layers.map((layer) => getValueAtEnd(layer, 'KMTA', layer.alpha, sequence)));
  }

  return geosetAlpha * materialAlpha;
}
