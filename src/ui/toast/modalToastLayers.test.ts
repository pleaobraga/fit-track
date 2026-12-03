import fs from 'node:fs';
import path from 'node:path';

/** The root of the repository: the scan reads its `src/` and `app/`. */
const ROOT = path.resolve(__dirname, '../../..');

function sourceFiles(folder: string): string[] {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

/** Each file that opens a `Modal` with how many it opens and how many `ToastLayer`s it draws. */
function modalFiles(): { file: string; modals: number; layers: number }[] {
  return ['src', 'app']
    .flatMap((folder) => sourceFiles(path.join(ROOT, folder)))
    .flatMap((file) => {
      const text = fs.readFileSync(file, 'utf8');
      const modals = [...text.matchAll(/(?<![\w.$])<Modal\b/g)].length;
      if (modals === 0) return [];
      return [
        {
          file: path.relative(ROOT, file),
          modals,
          layers: [...text.matchAll(/<ToastLayer\s*\/>/g)].length,
        },
      ];
    });
}

describe('the toast over a Modal', () => {
  it('finds the sheets, menus and dialogs of the app', () => {
    expect(modalFiles().map((item) => item.file)).toEqual(
      expect.arrayContaining([
        'src/ui/OptionSheet.tsx',
        'src/ui/Menu.tsx',
        'src/ui/ConfirmDialog.tsx',
        'src/features/places/NewPlaceSheet.tsx',
        'src/features/places/MachineSettingsSheet.tsx',
        'src/features/workout/RemoveSetOverlay.tsx',
      ]),
    );
  });

  // A Modal is a window above the app: without its own layer a toast shown while it is open is
  // drawn under it and never seen.
  it('gives every Modal a ToastLayer', () => {
    expect(modalFiles().filter((item) => item.layers !== item.modals)).toEqual([]);
  });
});
