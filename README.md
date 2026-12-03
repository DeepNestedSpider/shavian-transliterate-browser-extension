# 𐑖𐑱𐑝𐑾𐑯 𐑑𐑮𐑨𐑯𐑟𐑤𐑦𐑑𐑼𐑱𐑑 - Shavian Transliterate Browser Extension

[![Version](https://img.shields.io/badge/version-0.0.16-blue.svg)](https://github.com/DeepNestedSpider/shavian-transliterate-browser-extension)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)
[![Bun](https://img.shields.io/badge/Bun-1.x-black.svg)](https://bun.sh/)
[![GitHub](https://img.shields.io/badge/GitHub-DeepNestedSpider-blue.svg)](https://github.com/DeepNestedSpider/shavian-transliterate-browser-extension)

<details>
<summary>Showcase Video</summary>

![Video Showcase on Shaw.info](./showcase/shawinfo.gif)

</details>

<details>
<summary>Showcase Screenshots</summary>

![original](./showcase/shawinfo.png)
![stateasofcurrentrelease](./showcase/shawinfov0.0.14.png)

</details>

A browser extension for Chrome and Firefox that transliterates English text on web pages into the [Shavian alphabet](https://en.wikipedia.org/wiki/Shavian_alphabet) (𐑖𐑱𐑝𐑾𐑯).

## ✨ Features

- **English → Shavian** using the [Read Lexicon](https://readlexicon.org/) (≈76,000 words)
- **Context-aware spelling of heteronyms**: words written alike in English but not in Shavian are
  chosen from the sentence: _I **read** (𐑮𐑰𐑛) / I have **read** (𐑮𐑧𐑛)_, _she **lives** (𐑤𐑦𐑝𐑟) /
  nine **lives** (𐑤𐑲𐑝𐑟)_, _**close** the door (𐑒𐑤𐑴𐑟) / a **close** friend (𐑒𐑤𐑴𐑕)_, _**us** /
  the **US**_, _**reading** / **Reading**_, _**have to** (𐑣𐑨𐑓 𐑑)_
- **Accent**: British (RRP) or American (General American) spellings
- **Namer dot** (·) before proper names, Shavian initials (_G. K._ → _·𐑜. 𐑒._) and abbreviations
- **Shavian → English** and **English → IPA** modes
- **Dynamic pages**: content added later is transliterated as it appears, without reprocessing the
  rest of the page
- **Leaves alone** code, form fields, editable text, text marked `translate="no"`/`notranslate`,
  IPA, and text in other languages
- **Per-site switch** and automatic English detection (HTML `lang` attribute or page text)
- **Chrome and Firefox** (Manifest V3); runs entirely offline

## 🚀 Installation

### From a release

Download the package for your browser from the
[latest release](https://github.com/DeepNestedSpider/shavian-transliterate-browser-extension/releases).

- **Chrome / Edge / Brave**: unzip `shavian-transliterate-chrome.zip`, open `chrome://extensions`,
  enable _Developer mode_, click _Load unpacked_ and choose the folder.
- **Firefox**: open `about:debugging#/runtime/this-firefox`, click _Load Temporary Add-on_ and choose
  `shavian-transliterate-firefox.zip` (or the `manifest.json` inside it). If the popup shows
  _Allow access to websites_, click it: Firefox lets you withhold site access from extensions.

### From source

```bash
git clone https://github.com/DeepNestedSpider/shavian-transliterate-browser-extension.git
cd shavian-transliterate-browser-extension
bun install
bun run build          # dist/chrome and dist/firefox
```

Then load `dist/chrome` or `dist/firefox` as above.

### Usage

Click the toolbar icon to switch transliteration on or off (globally or for the current site),
choose the engine (Shavian or IPA), the accent, the language detection method and the direction.
_Force Apply_ transliterates the current page even if it was not detected as English.

## 🛠️ Development

Requires [Bun](https://bun.sh/) 1.1 or later.

| Command                 | What it does                                                         |
| ----------------------- | -------------------------------------------------------------------- |
| `bun run build`         | Build both browsers into `dist/` (`build:chrome`, `build:firefox`)   |
| `bun run package`       | Build and zip both browsers into `releases/`                         |
| `bun test`              | Run the tests                                                        |
| `bun run check`         | Type-check, lint, format check and tests                             |
| `bun run generate`      | Rebuild `data/generated/` from the source dictionaries               |
| `bun run release`       | Bump the version, check, tag and push (CI publishes the packages)    |

The dictionaries in `data/generated/` are not committed; the build and the tests generate them
from `data/readlex.json` and `data/ipa-en_US.json` when they are missing or out of date.

### Project layout

```
data/
├── readlex.json               # Read Lexicon source (Latin, Shavian, part of speech, accent, frequency)
├── ipa-en_US.json             # IPA source dictionary
└── generated/                 # built by scripts/generate-dictionary.ts (git-ignored)
scripts/
├── generate-dictionary.ts     # source data → per-accent runtime dictionaries
├── build.ts                   # per-browser bundles and manifests, zips
├── version.ts                 # version bump (manifest + README badge)
└── release.sh
src/
├── content.ts                 # content script entry
├── content/
│   ├── language.ts            # English / Shavian page detection
│   └── pageTransliterator.ts  # walks and observes the page, one paragraph at a time
├── engine/
│   ├── shavian.ts             # English → Shavian
│   ├── reverse.ts             # Shavian → English
│   ├── ipa.ts                 # English → IPA
│   ├── posTagger.ts           # compromise tags → Read Lexicon (CLAWS) tags
│   ├── dictionary.ts          # runtime dictionary
│   ├── phonology.ts           # suffixes for words missing from the dictionary
│   └── tokenizer.ts
├── browser.ts                 # chrome / browser API
├── settings.ts                # settings shared by popup and content script
├── popup.html
└── popup.ts
public/                        # manifest base and icons
tests/
```

### How heteronyms are resolved

The Read Lexicon lists every spelling of a word together with its part of speech (CLAWS tags such
as `VVD` past tense or `NN2` plural noun). When a paragraph contains a word with more than one
Shavian spelling, it is tagged with [compromise](https://github.com/spencermountain/compromise)
and each tag is mapped to an ordered list of Read Lexicon tags; the first one listed for that word
wins, otherwise the most frequent spelling is used. A few rules cover what the tagger misses (a
verb after _have_/_be_ is a past participle, _have to_ / _used to_), and homographs that share a
part of speech (_wind_, _tear_, _bow_) use a preferred sense listed in
`scripts/generate-dictionary.ts`.

## 🗺️ Roadmap

- [ ] Shavian angle quotes (‹ ›) for “ ” and ‘ ’
- [ ] Undo transliteration in place when it is switched off, without reloading
- [ ] Custom Shavian font
- [ ] Keyboard shortcut to toggle
- [ ] Publish on the Chrome Web Store and addons.mozilla.org

## 🤝 Contributing

We welcome contributions! Here's how you can help:

### Getting Started

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Make your changes and test thoroughly
4. Commit with clear messages: `git commit -m 'Add amazing feature'`
5. Push to your fork: `git push origin feature/amazing-feature`
6. Open a Pull Request

### Code Style

- Use TypeScript for all new code
- Follow existing naming conventions
- Add tests for new functionality
- Update documentation as needed

### Areas for Contribution

- 🐛 **Bug Fixes**: Check the issues page for known problems
- ✨ **Features**: Implement items from the roadmap
- 📚 **Documentation**: Improve README, add code comments
- ✅ **Testing**: Add more comprehensive test coverage
- 🎨 **UI/UX**: Enhance the popup interface and user experience

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **[Shaw Alphabet](https://www.shavian.info/)**: For preserving and promoting the Shavian script
- **[Readlexicon Project](https://readlexicon.org/)**: Origin of the dictionary file
- **[Dechifro's Transliterator](https://dechifro.org/shavian/)**: Inspiration for the custom transliteration engine
- **[to-shavian](https://nwah.github.io/to-shavian/)**: Transliteration engine used for prototyping (deprecated)
- **[compromise](https://github.com/spencermountain/compromise)**: part-of-speech tagging

- **Community**: Shavian alphabet enthusiasts and contributors

## 📞 Support

- 🐛 **Bug Reports**: [GitHub Issues](https://github.com/DeepNestedSpider/shavian-transliterate-browser-extension/issues)
- 💡 **Feature Requests**: [GitHub Discussions](https://github.com/DeepNestedSpider/shavian-transliterate-browser-extension/discussions)
- 📧 **Direct Contact**: Create an issue on GitHub
- 💬 **Community**: [GitHub Discussions](https://github.com/DeepNestedSpider/shavian-transliterate-browser-extension/discussions)

---

**Made with ❤️ on a Steam Deck running Bazzite/Archlinux using NeoVim + AstronVim**

_This extension is not affiliated with the Shaw Estate or any official Shavian alphabet organization._
