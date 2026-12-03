import fs from 'node:fs';
import path from 'node:path';

/** The root of the repository: the scan reads its `src/` and `app/`. */
const ROOT = path.resolve(__dirname, '../..');

/** Every component that scrolls, by the name it is written with in JSX (`Animated.` ones too). */
const SCROLLERS = [
  'ScrollView',
  'FlatList',
  'SectionList',
  'VirtualizedList',
  'ReorderableList',
  'FlashList',
  'KeyboardAwareScrollView',
];
/** `<FlatList`, `<FlatList<Row>`, `<Animated.ScrollView`; not `useRef<FlatList<Row>>`, which is a type. */
const OPENING = new RegExp(
  `(?<![\\w.$])<((?:Animated\\.)?(?:${SCROLLERS.join('|')}))\\b(?:<[^<>]*>)?`,
  'g',
);
const RENAMED = new RegExp(`\\b(?:${SCROLLERS.join('|')})\\s+as\\s+\\w+`);

function sourceFiles(folder: string): string[] {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

const SOURCES = ['src', 'app'].flatMap((folder) => sourceFiles(path.join(ROOT, folder)));

/**
 * The attributes of the opening tag that starts at `from`, as written, leaving out the values that
 * hold JSX (a list header with a scrolling row of its own), so theirs are not taken for the tag's.
 */
function ownAttributes(text: string, from: number): string {
  let depth = 0;
  let own = '';
  let group = '';
  for (const char of text.slice(from)) {
    if (depth === 0) {
      if (char === '>') return own;
      if (char === '{') {
        depth = 1;
        group = char;
      } else {
        own += char;
      }
    } else {
      group += char;
      if (char === '{') depth += 1;
      else if (char === '}') {
        depth -= 1;
        if (depth === 0 && !group.includes('<')) own += group;
      }
    }
  }
  return own;
}

/** Each scrolling area of the app, where it is, and whether its tag hides the bar of its axis. */
function scrollers(): { where: string; hidden: boolean }[] {
  return SOURCES.flatMap((file) => {
    const text = fs.readFileSync(file, 'utf8');
    return [...text.matchAll(OPENING)].map((match) => {
      const own = ownAttributes(text, match.index + match[0].length);
      const horizontal = /(^|\s)horizontal(\s|$|=\{true\})/.test(own);
      const prop = horizontal ? 'showsHorizontalScrollIndicator' : 'showsVerticalScrollIndicator';
      const line = text.slice(0, match.index).split('\n').length;
      return {
        where: `${path.relative(ROOT, file)}:${line}`,
        hidden: own.includes(`${prop}={false}`),
      };
    });
  });
}

describe('scroll bars', () => {
  it('finds the scrolling areas: plain, horizontal, typed lists and the screen wrapper', () => {
    const files = scrollers().map((item) => item.where.replace(/:\d+$/, ''));
    expect(files).toEqual(
      expect.arrayContaining([
        'src/ui/Screen.tsx',
        'src/ui/ChipStrip.tsx',
        'src/features/workout/PlateBar.tsx',
        'src/features/analysis/ExerciseEvolutionScreen.tsx',
        'src/features/workout/ReviewWorkoutScreen.tsx',
      ]),
    );
  });

  it('hides the scroll bar of every scrolling area', () => {
    expect(
      scrollers()
        .filter((item) => !item.hidden)
        .map((item) => item.where),
    ).toEqual([]);
  });

  it('refuses a scrolling component imported under another name, which the scan would not see', () => {
    expect(SOURCES.filter((file) => RENAMED.test(fs.readFileSync(file, 'utf8')))).toEqual([]);
  });
});
