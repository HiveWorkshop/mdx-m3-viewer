/**
 * How the game reads the names of sequences, attachments, and texture paths.
 */

/**
 * The first token of a sequence name, which is what the game picks sequences by.
 *
 * Decay Bone Alternate => decay
 */
export function sequenceFirstToken(name: string): string {
  return name.trim().toLowerCase().split(/\s+/)[0];
}

/**
 * The tokens of a sequence name without its variation suffix.
 *
 * Stand Work Gold - 2 => [stand, work, gold]
 */
export function sequenceBaseTokens(name: string): string[] {
  const base = name.trim().toLowerCase().split('-')[0].replace(/\s+\d+$/, '').trim();

  return base === '' ? [] : base.split(/\s+/);
}

/**
 * The positions an attachment can be anchored to.
 * A name with none of these has nothing for the game to bind an effect to, and a name with two of them is ambiguous.
 */
const attachmentPositions = new Set([
  'chest',
  'feet',
  'foot',
  'hand',
  'head',
  'origin',
  'overhead',
  'sprite',
  'weapon',
  // Link points that Blizzard's models use as anchors in their own right.
  'birthlink',
  'burrowlink',
  'eattreelink',
]);

/**
 * The positions that anchor to a body.
 */
const attachmentBodyPositions = new Set(['chest', 'feet', 'foot', 'hand', 'head', 'overhead', 'weapon']);

/**
 * Words that narrow an anchor rather than naming one.
 * Only used to give fitting advice.
 */
const attachmentQualifiers = new Set([
  'alternate',
  'first',
  'second',
  'third',
  'fourth',
  'fifth',
  'sixth',
  'gold',
  'large',
  'left',
  'medium',
  'mount',
  'rallypoint',
  'rear',
  'right',
  'small',
  'smart',
]);

/**
 * How Blizzard's models spell qualifiers that are easily mistaken for positions.
 */
const attachmentQualifierExamples: { [qualifier: string]: string } = {
  mount: '"Chest Mount Ref", "Chest Mount Left/Right/Rear Ref" and "Head Mount Ref"',
};

/**
 * Splits an attachment name to tokens.
 * Any separator counts, and a number following letters is its own token.
 *
 * Chest - Ref01 => [chest, ref, 01]
 */
export function attachmentTokens(name: string): string[] {
  return name.toLowerCase().match(/[a-z]+|[0-9]+[a-z]*/g) || [];
}

export function attachmentKeywords(name: string): string[] {
  return [...new Set(attachmentTokens(name).filter((token) => attachmentPositions.has(token)))];
}

/**
 * What two attachment names have to share for the game to not be able to tell them apart.
 */
export function attachmentIdentity(name: string): string {
  return attachmentTokens(name).filter((token) => token !== 'ref').sort().join(' ');
}

export function isBodyAttachment(name: string): boolean {
  return attachmentTokens(name).some((token) => attachmentBodyPositions.has(token));
}

/**
 * What to do about an attachment name with no position.
 */
export function attachmentAdvice(name: string): string {
  const positions = 'head, overhead, chest, origin, foot, hand, weapon, sprite or BirthLink';
  const qualifiers = [...new Set(attachmentTokens(name).filter((token) => attachmentQualifiers.has(token)))];

  if (!qualifiers.length) {
    return `Name it after one of: ${positions} — optionally qualified by left, right, mount, rallypoint, first, second, third or fourth.`;
  }

  const clause = qualifiers.length === 1 ? 'is a qualifier: it narrows' : 'are qualifiers: they narrow';
  const example = qualifiers.map((qualifier) => attachmentQualifierExamples[qualifier]).find((example) => example);
  let advice = `"${qualifiers.join('", "')}" ${clause} an anchor rather than naming one, so add a position keyword — ${positions}.`;

  if (example) {
    advice += ` Blizzard's own art spells this ${example}.`;
  }

  return advice;
}

/**
 * The top level directories of the game's own files, and the ones maps and campaigns import to.
 */
const builtinRoots = new Set([
  'abilities',
  'buildings',
  'character',
  'cinematic',
  'cliff',
  'climatecontrol',
  'doodads',
  'effects',
  'environment',
  'heroes',
  'icons',
  'items',
  'loading',
  'models',
  'objects',
  'particles',
  'replaceabletextures',
  'shaders',
  'sharedmodels',
  'splats',
  'terrainart',
  'textures',
  'tilesetground',
  'tilesets',
  'ui',
  'units',
  'maps',
  'music',
  'scripts',
  'sound',
  'war3mapimported',
  'war3campimported',
  '_hd.w3mod',
  '_sd.w3mod',
  '_tilesets.w3mod',
  '_tilesets',
  'war3.w3mod',
  'war3x.w3mod',
]);

/**
 * The Reforged mods that can prefix a path.
 *
 * _hd.w3mod:Textures/File.blp
 */
const modPrefixes = new Set(['_hd.w3mod', '_sd.w3mod', '_tilesets.w3mod', 'war3.w3mod', 'war3x.w3mod']);

/**
 * Is the given directory one that the game's own files, or imported files, can be in?
 */
export function isBuiltinRoot(directory: string): boolean {
  directory = directory.toLowerCase();

  if (builtinRoots.has(directory)) {
    return true;
  }

  const index = directory.indexOf(':');

  return index !== -1 && modPrefixes.has(directory.slice(0, index)) && builtinRoots.has(directory.slice(index + 1));
}
