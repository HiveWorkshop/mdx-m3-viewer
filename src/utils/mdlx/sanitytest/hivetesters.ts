import { Shape } from '../../../parsers/mdlx/collisionshape';
import Sequence from '../../../parsers/mdlx/sequence';
import SanityTestData from './data';
import { getGeosetAlphaAtEnd } from './alpha';
import { applies, classifyModel } from './classify';
import { citation } from './modelprops';
import { attachmentAdvice, attachmentIdentity, attachmentKeywords, attachmentTokens, sequenceBaseTokens, sequenceFirstToken } from './names';

/**
 * The checks the Hive added based on what its reviewers commonly ask uploaders to fix.
 *
 * A port of the Hive's Testers.php, which is the reference for this file.
 */

const VISIBLE_ALPHA_THRESHOLD = 0.01;

/**
 * Geosets have to be invisible at the end of the last decay sequence.
 * Earlier ones, like Decay Flesh, keep them visible on purpose.
 */
export function testDecayVisibility(data: SanityTestData): void {
  const { sequences, geosets } = data.model;
  let decay: Sequence | undefined;

  for (const sequence of sequences) {
    if (sequenceFirstToken(sequence.name) === 'decay' && (!decay || sequence.interval[1] > decay.interval[1])) {
      decay = sequence;
    }
  }

  if (!decay) {
    return;
  }

  for (let i = 0, l = geosets.length; i < l; i++) {
    const alpha = getGeosetAlphaAtEnd(data.model, i, decay);

    if (alpha > VISIBLE_ALPHA_THRESHOLD) {
      data.push(geosets[i], i);
      data.addSevere(`Alpha is ${alpha.toFixed(3)} at end of "${decay.name}" (frame ${decay.interval[1]}); should be 0 — geoset will remain visible in-game after the unit has decayed.`);
      data.pop();
    }
  }
}

/**
 * The game picks attachments by keywords in their names, so the case, separators, and additional words don't matter.
 */
export function testAttachmentNaming(data: SanityTestData): void {
  const attachments = data.model.attachments;
  const identities: Map<string, number[]> = new Map();

  for (let i = 0, l = attachments.length; i < l; i++) {
    const attachment = attachments[i];
    const name = attachment.name.trim();

    if (name === '') {
      continue;
    }

    const identity = attachmentIdentity(name);
    const indices = identities.get(identity);

    if (indices) {
      indices.push(i);
    } else {
      identities.set(identity, [i]);
    }

    // The rest is only relevant to names that are marked as attachments.
    if (!attachmentTokens(name).includes('ref')) {
      continue;
    }

    const keywords = attachmentKeywords(name);

    data.push(attachment, i);

    if (!keywords.length) {
      data.addWarning(`"${name}" does not name an attachment position. ${attachmentAdvice(name)} As it stands, in-game effects have nothing to bind to.`);
    } else if (keywords.length > 1) {
      data.addWarning(`"${name}" carries conflicting attachment keywords (${keywords.join(', ')}); it names more than one anchor, so which one an effect binds to is undefined. Keep one position keyword and express the rest as qualifiers.`);
    }

    data.pop();
  }

  for (const indices of identities.values()) {
    if (indices.length > 1) {
      data.addWarning(`Attachment name "${attachments[indices[0]].name}" is duplicated by attachments ${indices.join(', ')}; only one will be reachable in-game.`);
    }
  }
}

export function testCollisionShapesPresence(data: SanityTestData): void {
  if (applies(data, 'collision') && !data.model.collisionShapes.length) {
    data.addWarning(`No collision shapes — in-game selection may be unreliable for this ${classifyModel(data.model, data.props)}.${citation('collision', data.props)} Thin geometry can become hard to click. Add a sphere (units/heroes) or box (buildings).`);
  }
}

export function testCollisionShapesForUnit(data: SanityTestData): void {
  if (applies(data, 'sphere_collision')) {
    for (const shape of data.model.collisionShapes) {
      if (shape.type === Shape.Box) {
        data.addWarning(`Collision shape "${shape.name}" is a box but this is a ${classifyModel(data.model, data.props)}.${citation('sphere_collision', data.props)} Units must use sphere collision (Type 2) or selection circles will misbehave in-game.`);
      }
    }
  }
}

export function testWalkFastConvention(data: SanityTestData): void {
  const names = data.model.sequences.map((sequence) => sequence.name.trim().toLowerCase());

  if (names.includes('walk') && names.includes('walk fast')) {
    data.addUnused('Both "Walk" and "Walk Fast" sequences exist — consider renaming Walk → "Cinematic Walk" and Walk Fast → "Walk" so the default in-game pace is correct.');
  }
}

/**
 * The sequences expected of what the model is.
 */
export function testCanonicalSequences(data: SanityTestData): void {
  const tokens = new Set(data.model.sequences.map((sequence) => sequenceFirstToken(sequence.name)));

  if (!tokens.has('dissipate') && applies(data, 'dissipate')) {
    data.addWarning(`No "Dissipate" sequence.${citation('dissipate', data.props)} Heroes need one for the death dissolve effect.`);
  }

  if (!tokens.has('decay')) {
    const missing = 'No "Decay" / "Decay Flesh" / "Decay Bone" sequence.';

    if (applies(data, 'decay')) {
      data.addWarning(`${missing}${citation('decay', data.props)} Units need one, or the corpse will not decay properly in-game.`);
    } else if (applies(data, 'decay_advised')) {
      data.addUnused(`${missing}${citation('decay_advised', data.props)} Heroes do not need one, but adding it lets the model be used as a regular unit too.`);
    }
  }

  if (!tokens.has('death') && applies(data, 'death')) {
    data.addWarning(`No "Death" sequence.${citation('death', data.props)} Destruction will be abrupt in-game.`);
  }
}

/**
 * Stand work gold => Stand Work Gold
 */
function capitalize(name: string): string {
  return name.replace(/(^|\s)\S/g, (s) => s.toUpperCase());
}

/**
 * The sequences that Blizzard's own workers have variants of for carrying resources.
 */
const workerCarrySequences = ['stand', 'stand ready', 'stand work', 'stand channel', 'walk', 'attack'];

export function testWorkerSequences(data: SanityTestData): void {
  if (!applies(data, 'worker')) {
    return;
  }

  const names = new Set(data.model.sequences.map((sequence) => sequenceBaseTokens(sequence.name).join(' ')));
  const source = citation('worker', data.props);

  if (!names.has('stand work')) {
    data.addWarning(`No "Stand Work" sequence.${source} It is what a worker plays while harvesting.`);
  }

  for (const kind of ['gold', 'lumber']) {
    // Workers harvest whether they have a sequence for it or not, so its variants are always needed.
    const missing = workerCarrySequences.filter((name) => (name === 'stand work' || names.has(name)) && !names.has(`${name} ${kind}`));

    if (missing.length) {
      const list = missing.map((name) => `"${capitalize(`${name} ${kind}`)}"`).join(', ');

      data.addWarning(`Missing carried-${kind} sequences: ${list}.${source} Warcraft 3 plays these while the worker carries ${kind} and falls back to the empty-handed animation when they are absent, so the resource never appears in its hands.`);
    }
  }
}

export function testMorphSequences(data: SanityTestData): void {
  if (!applies(data, 'metamorph')) {
    return;
  }

  const plain = new Set<string>();
  const alternate = new Set<string>();

  // Alternate can be anywhere in the name.
  for (const sequence of data.model.sequences) {
    const tokens = sequenceBaseTokens(sequence.name);
    const stripped = tokens.filter((token) => token !== 'alternate' && token !== 'alternateex');

    if (stripped.length) {
      (stripped.length === tokens.length ? plain : alternate).add(stripped.join(' '));
    }
  }

  const source = citation('metamorph', data.props);
  const isMorph = (name: string): boolean => name.split(' ').includes('morph');
  const morphs = [...plain].some(isMorph);

  // With no alternate sequences, the second form is probably another model.
  if (!alternate.size) {
    if (morphs) {
      data.addUnused(`A "Morph" sequence but no alternate-form animations.${source} The second form is presumably a separate model; if it is meant to be in this one, its animations are missing.`);
    } else {
      data.addWarning(`Neither a "Morph" sequence nor any alternate-form animations.${source} Nothing in this model transforms.`);
    }

    return;
  }

  if (!morphs) {
    data.addWarning(`No "Morph" sequence.${source} It is what plays while the model changes into its alternate form.`);
  }

  if (![...alternate].some(isMorph)) {
    data.addWarning(`No "Morph Alternate" sequence.${source} It is what plays while the model changes back.`);
  }

  const missing = [...plain]
    .filter((name) => !alternate.has(name) && !name.split(' ').some((token) => token === 'morph' || token === 'portrait' || token === 'cinematic'))
    .map((name) => `"${capitalize(name)} Alternate"`)
    .sort();

  if (missing.length) {
    data.addUnused(`The alternate form has no counterpart for ${missing.join(', ')}.${source} Warcraft 3 falls back to the base-form animation, which shows the wrong shape when the two forms differ.`);
  }
}
