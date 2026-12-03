/**
 * Applies a transliteration engine to the text of a page and keeps it applied as the page changes.
 */
import type { TransliterationEngine } from '../engine/types';

/** Elements whose text is never touched. */
const SKIP_SELECTOR = [
  'script',
  'style',
  'noscript',
  'template',
  'textarea',
  'input',
  'select',
  'code',
  'pre',
  'kbd',
  'samp',
  'xmp',
  'svg',
  'math',
  '.IPA',
  '.notranslate',
  '[translate="no"]',
].join(',');

/** Inline elements: their text belongs to the same passage as the surrounding text. */
const INLINE_TAGS = new Set([
  'A',
  'ABBR',
  'ACRONYM',
  'B',
  'BDI',
  'BDO',
  'BIG',
  'CITE',
  'DATA',
  'DEL',
  'DFN',
  'EM',
  'FONT',
  'I',
  'INS',
  'LABEL',
  'MARK',
  'Q',
  'S',
  'SMALL',
  'SPAN',
  'STRONG',
  'SUB',
  'SUP',
  'TIME',
  'TT',
  'U',
  'VAR',
]);

/** Pronunciation guides already written in IPA. */
const IPA_TEXT = /[ˈˌːəɪʊʃʒθðŋɑɔɛʌɜɒ]/;

/** How long to work before yielding to the page, in milliseconds. */
const TIME_SLICE = 30;

export interface PageTransliteratorOptions {
  /** Skip elements marked as another language (English → Shavian only). */
  englishOnly: boolean;
}

export class PageTransliterator {
  /** The value this class last wrote into each text node. */
  private readonly written = new WeakMap<Text, string>();
  private observer: MutationObserver | null = null;
  private pending = new Set<Node>();
  private scheduled = false;

  constructor(
    private readonly engine: TransliterationEngine,
    private readonly options: PageTransliteratorOptions
  ) {}

  /** Transliterates everything under `root`. */
  async run(root: Node = document.body): Promise<void> {
    const passages = this.collectPassages(root);
    let sliceStart = performance.now();
    for (const nodes of passages) {
      this.transliteratePassage(nodes);
      if (performance.now() - sliceStart > TIME_SLICE) {
        await new Promise(resolve => setTimeout(resolve, 0));
        sliceStart = performance.now();
      }
    }
    // Our own writes show up as mutations; drop them.
    this.observer?.takeRecords();
  }

  /** Watches for content added or changed after the initial run. */
  observe(): void {
    if (this.observer) return;
    this.observer = new MutationObserver(mutations => {
      for (const mutation of mutations) {
        if (mutation.type === 'characterData') {
          const node = mutation.target as Text;
          if (this.written.get(node) !== node.nodeValue) this.pending.add(node.parentNode ?? node);
        } else {
          mutation.addedNodes.forEach(node => this.pending.add(node));
        }
      }
      this.schedule();
    });
    this.observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  stop(): void {
    this.observer?.disconnect();
    this.observer = null;
    this.pending.clear();
  }

  private schedule(): void {
    if (this.scheduled || this.pending.size === 0) return;
    this.scheduled = true;
    setTimeout(async () => {
      const roots = [...this.pending].filter(node => node.isConnected);
      this.pending.clear();
      this.scheduled = false;
      for (const root of roots) await this.run(root);
    }, 100);
  }

  private transliteratePassage(nodes: Text[]): void {
    const values = nodes.map(node => node.nodeValue ?? '');
    const results = this.engine.transliterateSegments(values);
    nodes.forEach((node, i) => {
      const result = results[i]!;
      if (result !== values[i]) node.nodeValue = result;
      this.written.set(node, result);
    });
  }

  /** Text nodes under `root`, grouped by the block element they belong to. */
  private collectPassages(root: Node): Text[][] {
    const passages = new Map<Node, Text[]>();
    const add = (node: Text) => {
      const block = blockAncestor(node);
      const list = passages.get(block);
      if (list) list.push(node);
      else passages.set(block, [node]);
    };

    if (root.nodeType === Node.TEXT_NODE) {
      if (this.accepts(root as Text)) add(root as Text);
    } else {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: node =>
          this.accepts(node as Text) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
      });
      while (walker.nextNode()) add(walker.currentNode as Text);
    }
    return [...passages.values()];
  }

  private accepts(node: Text): boolean {
    const value = node.nodeValue;
    if (!value || !value.trim() || this.written.get(node) === value) return false;
    const parent = node.parentElement;
    if (!parent || parent.isContentEditable || parent.closest(SKIP_SELECTOR)) return false;
    if (this.options.englishOnly) {
      const lang = parent.closest('[lang]')?.getAttribute('lang');
      if (lang && !lang.toLowerCase().startsWith('en')) return false;
      if (IPA_TEXT.test(value)) return false;
    }
    return true;
  }
}

function blockAncestor(node: Node): Node {
  let current = node.parentNode;
  while (
    current &&
    current.nodeType === Node.ELEMENT_NODE &&
    INLINE_TAGS.has((current as Element).tagName)
  ) {
    current = current.parentNode;
  }
  return current ?? node;
}
