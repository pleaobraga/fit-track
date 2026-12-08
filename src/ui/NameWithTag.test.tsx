import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { layoutEvent } from '@/testing/scrollViewProbe';

import { AppText } from './AppText';
import { NameWithTag } from './NameWithTag';

const HIDDEN = { includeHiddenElements: true };
const ID = 'row';
const GROUP = 'Quadríceps';

const textLayout = (...widths: number[]) => ({
  nativeEvent: { lines: widths.map((width) => ({ width })) },
});

function show(
  name: string,
  props: { onCutChange?: (cut: boolean) => void; tag?: string; gap?: number } = {},
) {
  return (
    <NameWithTag
      testID={ID}
      gap={props.gap}
      tag={props.tag ?? GROUP}
      onCutChange={props.onCutChange}
      renderName={(slot) => (
        <AppText variant="heading" {...slot}>
          {name}
        </AppText>
      )}
    />
  );
}

/** The measures of the row: its width, the lines of its name, the width and lines of its tag. */
async function measure(m: { row: number; name: number[]; tag: number; tagLines?: number }) {
  await fireEvent(screen.getByTestId(ID), 'layout', layoutEvent(0, m.row));
  await fireEvent(screen.getByTestId(`${ID}-measure`, HIDDEN), 'textLayout', textLayout(...m.name));
  const tagBox = screen.getByTestId(`${ID}-measure-tag`, HIDDEN);
  await fireEvent(tagBox, 'layout', layoutEvent(0, m.tag));
  const tagText = within(tagBox).getByText(/./, HIDDEN);
  const lines = Array.from({ length: m.tagLines ?? 1 }, () => m.tag);
  await fireEvent(tagText, 'textLayout', textLayout(...lines));
}

const beside = () => screen.queryByTestId(`${ID}-tag-beside`);
const below = () => screen.queryByTestId(`${ID}-tag-below`);

describe('NameWithTag (mockup 217 · option 1)', () => {
  it('keeps the tag beside the name until it is measured', async () => {
    await render(show('Agachamento livre'));
    expect(beside()).toBeOnTheScreen();
    expect(below()).not.toBeOnTheScreen();
  });

  it('keeps the tag beside a one-line name that leaves room for it', async () => {
    await render(show('Agachamento livre'));
    await measure({ row: 300, name: [200], tag: 70 });
    expect(within(beside()!).getByText(GROUP)).toBeOnTheScreen();
    expect(below()).not.toBeOnTheScreen();
  });

  it('puts the tag below a name that takes two lines', async () => {
    await render(show('Desenvolvimento de ombros com halteres no banco'));
    await measure({ row: 300, name: [290, 120], tag: 70 });
    expect(within(below()!).getByText(GROUP)).toBeOnTheScreen();
    expect(beside()).not.toBeOnTheScreen();
    expect(screen.getByTestId(`${ID}-name`)).toHaveProp('numberOfLines', 2);
  });

  it('puts a tag wider than the row below a short name, and says it is cut', async () => {
    const onCutChange = jest.fn();
    await render(show('Prancha', { onCutChange, tag: 'Músculos profundos do core' }));
    await measure({ row: 300, name: [70], tag: 300, tagLines: 3 });
    expect(below()).toBeOnTheScreen();
    expect(onCutChange).toHaveBeenLastCalledWith(true);
  });

  it('says the name is cut when it takes more lines than it has', async () => {
    const onCutChange = jest.fn();
    await render(show('Extensão de tríceps unilateral na polia alta', { onCutChange }));
    await measure({ row: 300, name: [290, 290, 100], tag: 70 });
    expect(onCutChange).toHaveBeenLastCalledWith(true);
  });

  it('says nothing is cut when name and tag fit', async () => {
    const onCutChange = jest.fn();
    await render(show('Agachamento livre', { onCutChange }));
    await measure({ row: 300, name: [200], tag: 70 });
    expect(onCutChange).not.toHaveBeenCalledWith(true);
  });

  it('follows a new name', async () => {
    const onCutChange = jest.fn();
    await render(show('Extensão de tríceps unilateral na polia alta', { onCutChange }));
    await measure({ row: 300, name: [290, 290, 100], tag: 70 });
    expect(below()).toBeOnTheScreen();

    await screen.rerender(show('Supino reto', { onCutChange }));
    await fireEvent(screen.getByTestId(`${ID}-measure`, HIDDEN), 'textLayout', textLayout(100));
    expect(beside()).toBeOnTheScreen();
    expect(onCutChange).toHaveBeenLastCalledWith(false);
  });

  it('keeps the gap it is given beside the name and counts it', async () => {
    await render(show('Agachamento livre', { gap: 12 }));
    await measure({ row: 300, name: [200], tag: 70 });
    expect(screen.getByTestId(`${ID}-row`)).toHaveStyle({ gap: 12 });
    await measure({ row: 300, name: [220], tag: 70 });
    expect(below()).toBeOnTheScreen();
  });
});
