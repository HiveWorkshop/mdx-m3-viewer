/**
 * What a model is declared to be, which decides which checks it's held to.
 *
 * A port of the Hive's ModelProps.php, which is the reference for this file.
 */

/**
 * The declared properties, each with the titles of the tags that granted it.
 */
export type ModelProps = { [prop: string]: string[] };

/**
 * The types a model can be declared as, each with the title of the Hive tag it stands for, and the properties it grants.
 */
const modelTypes: { [type: string]: { title: string, props: string[] } } = {
  unit: { title: 'Unit', props: ['unit'] },
  hero: { title: 'Hero', props: ['unit', 'hero'] },
  building: { title: 'Building', props: ['building'] },
  destructible: { title: 'Destructible / Tree', props: ['destructible'] },
  doodad: { title: 'Doodad', props: ['doodad'] },
  item: { title: 'Item', props: ['item'] },
  effect: { title: 'Buff / Effect', props: ['effect'] },
  missile: { title: 'Missile', props: ['missile'] },
  ui: { title: 'User Interface', props: ['ui'] },
  worker: { title: 'Worker', props: ['unit', 'worker'] },
  metamorph: { title: 'Morphing unit', props: ['unit', 'metamorph'] },
};

/**
 * Is the given name a type that typesToProps knows?
 */
export function isModelType(type: string): boolean {
  return Object.prototype.hasOwnProperty.call(modelTypes, type);
}

/**
 * Get the properties granted by the given types.
 */
export function typesToProps(types: string[]): ModelProps {
  const props: ModelProps = {};

  for (const type of new Set(types)) {
    if (isModelType(type)) {
      const { title, props: granted } = modelTypes[type];

      for (const prop of granted) {
        props[prop] = [...(props[prop] || []), title].sort();
      }
    }
  }

  return props;
}

/**
 * Requirement => the properties that ask for it.
 */
const requiredBy: { [requirement: string]: string[] } = {
  origin: ['unit', 'hero', 'building'],
  collision: ['unit', 'hero', 'building'],
  sphere_collision: ['unit', 'hero'],
  dissipate: ['hero'],
  decay: ['unit'],
  // Recommended rather than owed: it lets the hero double as a unit.
  decay_advised: ['hero'],
  death: ['building', 'destructible'],
  worker: ['worker'],
  metamorph: ['metamorph'],
};

/**
 * Unit requirements that being a hero does not ask for, although it grants "unit".
 */
const excusedForHeroes = ['decay'];

/**
 * Requirement => the properties that waive it, overriding requiredBy.
 */
const waivedBy: { [requirement: string]: string[] } = {
  origin: ['doodad', 'destructible', 'item', 'effect', 'missile', 'ui'],
  collision: ['doodad', 'item', 'effect', 'missile', 'ui'],
  sphere_collision: ['building', 'doodad', 'destructible', 'item', 'effect', 'missile', 'ui'],
  dissipate: ['effect', 'missile', 'ui'],
  decay: ['doodad', 'destructible', 'item', 'effect', 'missile', 'ui'],
  decay_advised: ['doodad', 'destructible', 'item', 'effect', 'missile', 'ui'],
  death: ['doodad', 'effect', 'missile', 'ui'],
};

/**
 * Is nothing declared about the model?
 */
export function isUndeclared(props: ModelProps): boolean {
  return Object.keys(props).length === 0;
}

/**
 * The titles of the tags that ask for the requirement, before any waiver.
 */
function sources(requirement: string, props: ModelProps): string[] {
  const titles = new Set<string>();

  for (const prop of requiredBy[requirement] || []) {
    for (const title of props[prop] || []) {
      if (prop !== 'unit' || !excusedForHeroes.includes(requirement) || !(props['hero'] || []).includes(title)) {
        titles.add(title);
      }
    }
  }

  return [...titles].sort();
}

/**
 * Does a declared property excuse the model from the requirement?
 */
export function waives(requirement: string, props: ModelProps): boolean {
  return (waivedBy[requirement] || []).some((prop) => props[prop]);
}

/**
 * Do the declared properties ask for the requirement, with none of them waiving it?
 */
export function requires(requirement: string, props: ModelProps): boolean {
  return !waives(requirement, props) && sources(requirement, props).length > 0;
}

/**
 * A trailing " (Tag: Hero)" naming what asked for the requirement, or an empty string if nothing did.
 */
export function citation(requirement: string, props: ModelProps): string {
  const titles = sources(requirement, props);

  if (!titles.length) {
    return '';
  }

  return ` (${titles.length > 1 ? 'Tags' : 'Tag'}: ${titles.join(', ')})`;
}

/**
 * The noun to describe the model by, or an empty string if nothing is declared.
 */
export function noun(props: ModelProps): string {
  return ['hero', 'unit', 'building', 'destructible', 'doodad', 'item', 'missile', 'effect', 'ui'].find((prop) => props[prop]) || '';
}
