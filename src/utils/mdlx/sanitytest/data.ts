import Model from '../../../parsers/mdlx/model';
import GenericObject from '../../../parsers/mdlx/genericobject';
import { getObjectName, MdlxType } from './utils';
import { ModelProps } from './modelprops';

/**
 * How many messages of the same kind are spelled out.
 */
const MAX_PER_KIND = 3;

/**
 * How many messages are spelled out in total.
 */
const MAX_MESSAGES = 400;

export interface SanityTestMessage {
  type: 'error' | 'severe' | 'warning' | 'unused';
  message: string;
}

export interface SanityTestNode {
  type: 'node';
  name: string;
  errors: number;
  severe: number;
  warnings: number;
  unused: number;
  nodes: (SanityTestNode | SanityTestMessage)[];
  uses?: number;
}

export default class SanityTestData {
  model: Model;
  /**
   * What the model is declared to be.
   * If empty, the tests guess based on the model itself.
   */
  props: ModelProps;
  objects: GenericObject[] = [];
  current: SanityTestNode;
  stack: SanityTestNode[];
  map: Map<MdlxType, SanityTestNode> = new Map();
  /**
   * Global sequences are numbers, which can be equal to each other, so they are mapped by index.
   */
  globalSequenceNodes: SanityTestNode[] = [];
  repeats: Map<string, { type: SanityTestMessage['type'], count: number, sample: string }> = new Map();
  messageCount = 0;
  foundStand = false;
  foundDeath = false;
  boneUsageMap = new Map();

  constructor(model: Model, props: ModelProps = {}) {
    this.model = model;
    this.props = props;
    this.current = { type: 'node', name: '', errors: 0, severe: 0, warnings: 0, unused: 0, nodes: []};
    this.stack = [this.current];

    this.addObjects(model.sequences);
    this.addObjects(model.globalSequences, true);
    this.addObjects(model.textures, true);
    this.addObjects(model.materials, true);
    this.addObjects(model.textureAnimations, true);
    this.addObjects(model.geosets);
    this.addObjects(model.geosetAnimations);
    this.addObjects(model.bones);
    this.addObjects(model.lights);
    this.addObjects(model.helpers);
    this.addObjects(model.attachments);
    this.addObjects(model.particleEmitters);
    this.addObjects(model.particleEmitters2);
    this.addObjects(model.particleEmittersPopcorn);
    this.addObjects(model.ribbonEmitters);
    this.addObjects(model.cameras);
    this.addObjects(model.eventObjects);
    this.addObjects(model.collisionShapes);
    this.addObjects(model.faceEffects);
  }

  /**
   * Adds nodes for all of the given objects.
   * Also handles the flat array of generic objects.
   *
   * If countUses is true, objects that nothing references are reported as unused.
   */
  addObjects(objects: MdlxType[], countUses = false): void {
    if (objects.length) {
      const areGeneric = objects[0] instanceof GenericObject;

      for (let i = 0, l = objects.length; i < l; i++) {
        const object = objects[i];
        const name = getObjectName(object, i);
        const node = <SanityTestNode>{ type: 'node', name, errors: 0, severe: 0, warnings: 0, unused: 0, nodes: []};

        if (countUses) {
          node.uses = 0;
        }

        if (typeof object === 'number') {
          this.globalSequenceNodes[i] = node;
        } else {
          this.map.set(object, node);
        }
      }

      if (areGeneric) {
        this.objects.push(...<GenericObject[]>objects);
      }
    }
  }

  getNode(object: MdlxType, index: number): SanityTestNode | undefined {
    return typeof object === 'number' ? this.globalSequenceNodes[index] : this.map.get(object);
  }

  /**
   * Pushes to the stack the node the given object maps to.
   * If this node does not exist, a new one will be created, which is used by internal nodes like material layers.
   */
  push(object: MdlxType, index: number): void {
    let node = this.getNode(object, index);

    if (!node) {
      const name = getObjectName(object, index);

      node = <SanityTestNode>{ type: 'node', name, errors: 0, severe: 0, warnings: 0, unused: 0, nodes: []};
    }

    // Objects can be tested more than once.
    if (!this.current.nodes.includes(node)) {
      this.current.nodes.push(node);
    }

    this.current = node;
    this.stack.unshift(node);
  }

  /**
   * Pops the current node from the stack.
   */
  pop(): void {
    this.stack.shift();
    this.current = this.stack[0];
  }

  /**
   * Adds a reference to the node the given object maps to.
   */
  addReference(object: MdlxType, index: number): void {
    const node = <SanityTestNode>this.getNode(object, index);

    if (node.uses !== undefined) {
      node.uses += 1;
    }
  }

  /**
   * Add a reference to the current node.
   */
  addImplicitReference(): void {
    const node = this.current;

    if (node.uses !== undefined) {
      node.uses += 1;
    }
  }

  addError(message: string): void {
    this.addMessage('error', 'errors', message);
  }

  addSevere(message: string): void {
    this.addMessage('severe', 'severe', message);
  }

  addWarning(message: string): void {
    this.addMessage('warning', 'warnings', message);
  }

  addUnused(message: string): void {
    this.addMessage('unused', 'unused', message);
  }

  /**
   * Every message is counted, however only the first few of each kind are spelled out.
   */
  addMessage(type: SanityTestMessage['type'], counter: 'errors' | 'severe' | 'warnings' | 'unused', message: string): void {
    for (const node of this.stack) {
      node[counter] += 1;
    }

    // Messages that only differ by numbers, like indices and frames, are of the same kind.
    const kind = message.replace(/-?\d+(\.\d+)?/g, '#');
    let repeats = this.repeats.get(kind);

    if (!repeats) {
      repeats = { type, count: 0, sample: message };

      this.repeats.set(kind, repeats);
    }

    repeats.count += 1;

    if (repeats.count <= MAX_PER_KIND && this.messageCount < MAX_MESSAGES) {
      this.messageCount += 1;
      this.current.nodes.push({ type, message });
    }
  }

  /**
   * A message for each kind that has more messages than were spelled out.
   */
  getRepeatMessages(): SanityTestMessage[] {
    const messages: SanityTestMessage[] = [];

    for (const { type, count, sample } of this.repeats.values()) {
      if (count > MAX_PER_KIND) {
        messages.push({ type, message: `… and ${(count - MAX_PER_KIND).toLocaleString('en-US')} more like "${sample}"` });
      }
    }

    return messages;
  }

  assertError(condition: boolean, message: string): void {
    if (!condition) {
      this.addError(message);
    }
  }

  assertSevere(condition: boolean, message: string): void {
    if (!condition) {
      this.addSevere(message);
    }
  }

  assertWarning(condition: boolean, message: string): void {
    if (!condition) {
      this.addWarning(message);
    }
  }

  assertUnused(condition: boolean, message: string): void {
    if (!condition) {
      this.addUnused(message);
    }
  }
}
