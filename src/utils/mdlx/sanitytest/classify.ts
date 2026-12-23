import Model from '../../../parsers/mdlx/model';
import SanityTestData from './data';
import { ModelProps, isUndeclared, noun, requires } from './modelprops';
import { sequenceFirstToken } from './names';

export type ModelClass = 'unit' | 'hero' | 'building' | 'other';

const TEAM_GLOW = 2;

function hasSequence(model: Model, token: string): boolean {
  return model.sequences.some((sequence) => sequenceFirstToken(sequence.name) === token);
}

/**
 * What to call the model.
 *
 * What it's declared to be decides, and otherwise this is a guess based on its sequences and textures.
 * Team glow alone doesn't make a hero, since portraits, items and effects use it too.
 * Birth alone doesn't make a building, since summoning effects and doodads have it too.
 */
export function classifyModel(model: Model, props: ModelProps = {}): ModelClass {
  if (!isUndeclared(props)) {
    const declared = noun(props);

    if (declared !== '') {
      return declared === 'unit' || declared === 'hero' || declared === 'building' ? declared : 'other';
    }
  }

  if (hasSequence(model, 'walk')) {
    return model.textures.some((texture) => texture.replaceableId === TEAM_GLOW) ? 'hero' : 'unit';
  }

  if (hasSequence(model, 'birth') && hasSequence(model, 'death')) {
    return 'building';
  }

  return 'other';
}

/**
 * Whether the model is one that the requirement applies to.
 */
export function applies(data: SanityTestData, requirement: string): boolean {
  if (!isUndeclared(data.props)) {
    return requires(requirement, data.props);
  }

  const type = classifyModel(data.model);

  switch (requirement) {
    case 'origin':
      // Portraits have attachments and sequences like units do, but nothing is attached to them.
      return type !== 'other' && !hasSequence(data.model, 'portrait');
    case 'collision':
      return type !== 'other';
    case 'sphere_collision':
      return type === 'unit' || type === 'hero';
    case 'decay':
      return type === 'unit';
    case 'dissipate':
    case 'decay_advised':
      return type === 'hero';
    case 'death':
      return type === 'building';
    default:
      return false;
  }
}
