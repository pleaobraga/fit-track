import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { answerMeasureInWindow } from '@/testing/measureInWindow';
import { colors } from '@/theme/tokens';

import { PlateBar, type PlateBarItem } from './PlateBar';

const warmupDone: PlateBarItem = {
  key: 'w1',
  kind: 'warmup',
  state: 'done',
  current: false,
  measure: 'reps',
  label: 'Aquec. 1',
  today: { loadGrams: 30000, reps: 10, seconds: null },
  last: { measure: 'reps', loadGrams: 30000, reps: 10, seconds: null },
};
const workDone: PlateBarItem = {
  key: 'k1',
  kind: 'work',
  state: 'done',
  current: false,
  measure: 'reps',
  label: 'Trab. 1',
  today: { loadGrams: 62500, reps: 9, seconds: null },
  last: { measure: 'reps', loadGrams: 60000, reps: 8, seconds: null },
};
const workNow: PlateBarItem = {
  key: 'k2',
  kind: 'work',
  state: 'pending',
  current: true,
  measure: 'reps',
  label: 'Trab. 2',
  today: 'now',
  last: { measure: 'reps', loadGrams: 65000, reps: 7, seconds: null },
};
const workPending: PlateBarItem = {
  key: 'k3',
  kind: 'work',
  state: 'pending',
  current: false,
  measure: 'reps',
  label: 'Trab. 3',
  today: null,
  last: 'none',
};
const addPlate: PlateBarItem = {
  key: 'add',
  kind: 'work',
  state: 'add',
  current: false,
  measure: 'reps',
  label: 'série',
};
const items: PlateBarItem[] = [warmupDone, workDone, workNow, workPending, addPlate];

const column = (key: string) => within(screen.getByTestId(`plate-bar-item-${key}`));

describe('with a lastLabel', () => {
  it('writes the label of each plate and today’s load and reps in the "hoje" column', async () => {
    await render(<PlateBar items={items} size="large" lastLabel="26/11" />);
    for (const label of ['Aquec. 1', 'Trab. 1', 'Trab. 2', 'Trab. 3', 'série']) {
      expect(screen.getByText(label)).toBeOnTheScreen();
    }
    expect(column('k1').getByText('hoje')).toBeOnTheScreen();
    expect(column('k1').getByText('62,5')).toBeOnTheScreen();
    expect(column('k1').getByText('9')).toBeOnTheScreen();
    expect(column('k1').getByText('62,5')).toHaveStyle({ color: colors.text });
    expect(column('k1').getByText('9')).toHaveStyle({ color: colors.reps });
  });

  it('marks the current set and shows dashes in its "hoje" column', async () => {
    await render(<PlateBar items={items} size="large" lastLabel="26/11" />);
    const current = screen.getByTestId('plate-bar-item-k2');
    expect(current).toBeSelected();
    expect(screen.getByTestId('plate-bar-item-k1')).not.toBeSelected();
    expect(column('k2').getByText('hoje')).toHaveStyle({ color: colors.workSet });
    expect(column('k1').getByText('hoje')).not.toHaveStyle({ color: colors.workSet });
    // Two dashes in "hoje"; last time's 65 and 7 are still there.
    expect(column('k2').getAllByText('–')).toHaveLength(2);
    expect(column('k2').getByText('65')).toBeOnTheScreen();
    expect(column('k2').getByText('7')).toBeOnTheScreen();
  });

  it('writes the "hoje" header of a current warm-up in the warm-up colour', async () => {
    const warmupNow: PlateBarItem = {
      ...warmupDone,
      current: true,
      state: 'pending',
      today: 'now',
    };
    await render(<PlateBar items={[warmupNow]} size="large" lastLabel="26/11" />);
    expect(column('w1').getByText('hoje')).toHaveStyle({ color: colors.warmupSet });
  });

  it('writes the given label over the column of the open workout, in the colour of the current set', async () => {
    await render(<PlateBar items={items} size="large" lastLabel="10/11" todayLabel="24/11" />);
    expect(column('k2').getByText('24/11')).toHaveStyle({ color: colors.workSet });
    expect(column('k1').getByText('24/11')).not.toHaveStyle({ color: colors.workSet });
    expect(column('k2').getByText('10/11')).toBeOnTheScreen();
    expect(screen.queryByText('hoje')).not.toBeOnTheScreen();
  });

  it('writes last time’s load and reps under the date header, and dashes where there was no equivalent set', async () => {
    await render(<PlateBar items={items} size="large" lastLabel="26/11" />);
    expect(column('k1').getByText('26/11')).toBeOnTheScreen();
    expect(column('k1').getByText('60')).toBeOnTheScreen();
    expect(column('k1').getByText('8')).toBeOnTheScreen();
    expect(column('k1').getByText('60')).toHaveStyle({ color: colors.textMuted });
    // No equivalent set: two dashes for last time and two for today (still to do).
    expect(column('k3').getByText('26/11')).toBeOnTheScreen();
    expect(column('k3').getAllByText('–')).toHaveLength(4);
  });

  it('labels the two rows "carga" and "reps" once, at the left, when there is a lastLabel', async () => {
    await render(<PlateBar items={items} size="large" lastLabel="26/11" />);
    expect(screen.getAllByText('carga')).toHaveLength(1);
    expect(screen.getAllByText('reps')).toHaveLength(1);
    const labels = within(screen.getByTestId('plate-bar-row-labels'));
    expect(labels.getByText('carga')).toBeOnTheScreen();
    expect(labels.getByText('reps')).toBeOnTheScreen();
  });
});

describe('without a lastLabel', () => {
  it('writes "carga" and "reps" as each set’s header, today’s values in one row below, and no row labels at the left', async () => {
    await render(<PlateBar items={items} size="large" />);
    expect(screen.queryByTestId('plate-bar-row-labels')).toBeNull();
    expect(screen.queryByText('26/11')).toBeNull();
    expect(screen.queryByText('hoje')).toBeNull();
    // One header per set that has a table: four sets, not the dashed plate.
    expect(screen.getAllByText('carga')).toHaveLength(4);
    expect(screen.getAllByText('reps')).toHaveLength(4);
    expect(column('k1').getByText('62,5')).toBeOnTheScreen();
    expect(column('k1').getByText('9')).toBeOnTheScreen();
    // Last time is not shown at all.
    expect(screen.queryByText('60')).toBeNull();
    expect(column('k2').getByText('carga')).toHaveStyle({ color: colors.workSet });
    expect(column('k2').getAllByText('–')).toHaveLength(2);
    expect(column('k1').getByText('carga')).not.toHaveStyle({ color: colors.workSet });
  });

  it('leaves the cells of a pending set empty at the small size and dashed at the large size', async () => {
    const { rerender } = await render(<PlateBar items={items} size="small" />);
    expect(column('k3').queryByText('–')).toBeNull();
    expect(column('k2').getAllByText('–')).toHaveLength(2);
    await rerender(<PlateBar items={items} size="large" />);
    expect(column('k3').getAllByText('–')).toHaveLength(2);
  });

  it('writes a dash for a field that has no value', async () => {
    const half: PlateBarItem = { ...workDone, today: { loadGrams: null, reps: 9, seconds: null } };
    await render(<PlateBar items={[half]} size="large" />);
    expect(column('k1').getAllByText('–')).toHaveLength(1);
    expect(column('k1').getByText('9')).toBeOnTheScreen();
  });
});

describe('sets measured by time', () => {
  const timedDone: PlateBarItem = {
    key: 't1',
    kind: 'work',
    state: 'done',
    current: false,
    measure: 'time',
    label: 'Trab. 1',
    today: { loadGrams: 0, reps: null, seconds: 50 },
    last: { measure: 'time', loadGrams: 0, reps: null, seconds: 45 },
  };
  const timedLong: PlateBarItem = {
    ...timedDone,
    key: 't2',
    label: 'Trab. 2',
    today: { loadGrams: 0, reps: null, seconds: 70 },
    last: { measure: 'reps', loadGrams: 0, reps: 15, seconds: null },
  };
  const timedNow: PlateBarItem = {
    ...timedDone,
    key: 't3',
    state: 'pending',
    current: true,
    label: 'Trab. 3',
    today: 'now',
    last: 'none',
  };
  const repsDone: PlateBarItem = {
    ...workDone,
    key: 'r1',
    last: { measure: 'time', loadGrams: 60000, reps: null, seconds: 30 },
  };

  it('heads each set with its own measure: "carga reps" and "carga tempo" in the same row', async () => {
    await render(<PlateBar items={[repsDone, timedDone, timedNow]} size="small" />);
    expect(column('r1').getByText('carga')).toBeOnTheScreen();
    expect(column('r1').getByText('reps')).toBeOnTheScreen();
    expect(column('r1').queryByText('tempo')).toBeNull();
    expect(column('t1').getByText('carga')).toBeOnTheScreen();
    expect(column('t1').getByText('tempo')).toBeOnTheScreen();
    expect(column('t1').queryByText('reps')).toBeNull();
    // A set still to do is headed by its measure too, in the colour of the turn.
    expect(column('t3').getByText('tempo')).toHaveStyle({ color: colors.workSet });
    expect(screen.getAllByText('tempo')).toHaveLength(2);
    expect(screen.getAllByText('reps')).toHaveLength(1);
  });

  it('writes the seconds of a done timed set as "0:50" and "1:10"', async () => {
    await render(<PlateBar items={[timedDone, timedLong]} size="small" />);
    expect(column('t1').getByText('0:50')).toBeOnTheScreen();
    expect(column('t1').getByText('0:50')).toHaveStyle({ color: colors.reps });
    expect(column('t2').getByText('1:10')).toBeOnTheScreen();
    expect(column('t1').getByText('0')).toBeOnTheScreen();
  });

  it('writes a dash for a timed set that has no seconds', async () => {
    const unknown: PlateBarItem = { ...timedDone, today: { loadGrams: 0, reps: 9, seconds: null } };
    await render(<PlateBar items={[unknown]} size="small" />);
    expect(column('t1').getAllByText('–')).toHaveLength(1);
    expect(column('t1').queryByText('9')).toBeNull();
  });

  it('shows a dash last time when the measures differ, and the seconds when both were timed', async () => {
    await render(
      <PlateBar items={[timedDone, timedLong, repsDone]} size="large" lastLabel="26/11" />,
    );
    // Both timed: last time's 45 s, written as a clock like today's.
    expect(column('t1').getByText('0:45')).toBeOnTheScreen();
    expect(column('t1').getByText('0:45')).toHaveStyle({ color: colors.textMuted });
    // Timed today, repetitions last time: a dash; the load is still compared.
    expect(column('t2').queryByText('15')).toBeNull();
    expect(column('t2').getAllByText('–')).toHaveLength(1);
    expect(column('t2').getByText('1:10')).toBeOnTheScreen();
    // Repetitions today, time last time: a dash, and no seconds.
    expect(column('r1').queryByText('0:30')).toBeNull();
    expect(column('r1').getAllByText('–')).toHaveLength(1);
    expect(column('r1').getByText('60')).toBeOnTheScreen();
  });

  it('names the second row "tempo" only when every set is timed', async () => {
    const { rerender } = await render(
      <PlateBar items={[timedDone, timedNow]} size="large" lastLabel="26/11" />,
    );
    const labels = () => within(screen.getByTestId('plate-bar-row-labels'));
    expect(labels().getByText('tempo')).toBeOnTheScreen();
    expect(labels().queryByText('reps')).toBeNull();
    expect(labels().getByText('carga')).toBeOnTheScreen();

    await rerender(<PlateBar items={[timedDone, repsDone]} size="large" lastLabel="26/11" />);
    expect(labels().getByText('reps')).toBeOnTheScreen();
    expect(labels().queryByText('tempo')).toBeNull();
  });

  it('does not count the dashed plate when naming the second row', async () => {
    await render(<PlateBar items={[timedDone, addPlate]} size="large" lastLabel="26/11" />);
    expect(within(screen.getByTestId('plate-bar-row-labels')).getByText('tempo')).toBeOnTheScreen();
  });
});

describe('the bar', () => {
  const sevenSets: PlateBarItem[] = Array.from({ length: 7 }, (_, index) => ({
    ...workPending,
    key: `s${index + 1}`,
    label: `trab. ${index + 1}`,
  }));

  it('scrolls the current set to the middle once the bar is measured', async () => {
    await render(<PlateBar items={items} size="large" />);
    const scroll = screen.getByTestId('plate-bar-scroll');
    await fireEvent(scroll, 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 100 } },
    });
    // 200 wide: resting places 0, 50, 128 and 190. Set 3 of 5 (index 2) is whole only at 128, so
    // two sets are beyond each strip.
    expect(screen.getByText('‹ 2')).toBeOnTheScreen();
    expect(screen.getByText('2 ›')).toBeOnTheScreen();
  });

  it('rests with a set just after the left strip, and the last one flush with the right edge', async () => {
    await render(<PlateBar items={items} size="large" />);
    const scroll = screen.getByTestId('plate-bar-scroll');
    await fireEvent(scroll, 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 100 } },
    });
    expect(screen.getByTestId('plate-bar-scroll').props.snapToOffsets).toEqual([0, 50, 128, 190]);
    // The row has no room of its own at the sides: its first set touches the left edge.
    expect(screen.getByTestId('plate-bar-scroll').props.contentContainerStyle).toBeUndefined();
  });

  it('starts the row at the left edge with only the right mark', async () => {
    const noneCurrent = sevenSets.map((item) => ({ ...item, current: false }));
    await render(<PlateBar items={noneCurrent} size="large" />);
    await fireEvent(screen.getByTestId('plate-bar-scroll'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 370, height: 100 } },
    });
    expect(screen.queryByTestId('plate-bar-edge-left')).toBeNull();
    expect(screen.queryByText(/‹/)).toBeNull();
    expect(within(screen.getByTestId('plate-bar-edge-right')).getByText('3 ›')).toBeOnTheScreen();
    expect(screen.getByTestId('plate-bar-scroll').props.contentContainerStyle).toBeUndefined();
  });

  it('shows the left mark once the row is scrolled', async () => {
    const noneCurrent = sevenSets.map((item) => ({ ...item, current: false }));
    await render(<PlateBar items={noneCurrent} size="large" />);
    const scroll = screen.getByTestId('plate-bar-scroll');
    await fireEvent(scroll, 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 370, height: 100 } },
    });
    await fireEvent.scroll(scroll, { nativeEvent: { contentOffset: { x: 50, y: 0 } } });
    expect(within(screen.getByTestId('plate-bar-edge-left')).getByText('‹ 1')).toBeOnTheScreen();
    expect(within(screen.getByTestId('plate-bar-edge-right')).getByText('2 ›')).toBeOnTheScreen();
  });

  it('puts each edge mark on a strip as wide as the gutter, outside the sets in view', async () => {
    await render(<PlateBar items={items} size="large" />);
    await fireEvent(screen.getByTestId('plate-bar-scroll'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 100 } },
    });
    for (const side of ['left', 'right'] as const) {
      const edge = screen.getByTestId(`plate-bar-edge-${side}`);
      expect(edge).toHaveStyle({ width: 28, [side]: 0 });
      // Touches go to what is under the strip, not to the mark.
      expect(edge.props.pointerEvents).toBe('none');
    }
  });

  it('has no gutter, no mark and nothing to scroll to when every set fits', async () => {
    await render(<PlateBar items={items} size="large" />);
    await fireEvent(screen.getByTestId('plate-bar-scroll'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 100 } },
    });
    expect(screen.queryByText(/[‹›]/)).toBeNull();
    expect(screen.getByTestId('plate-bar-scroll').props.snapToOffsets).toEqual([0]);
    expect(screen.getByTestId('plate-bar-scroll').props.contentContainerStyle).toBeUndefined();
  });

  it('tells which plate was pressed', async () => {
    const onPressItem = jest.fn();
    await render(<PlateBar items={items} size="large" onPressItem={onPressItem} />);
    await fireEvent.press(screen.getByTestId('plate-bar-item-k1'));
    expect(onPressItem).toHaveBeenLastCalledWith('k1');
    await fireEvent.press(screen.getByTestId('plate-bar-item-add'));
    expect(onPressItem).toHaveBeenLastCalledWith('add');
  });

  it('gives the dashed plate no table', async () => {
    await render(<PlateBar items={[addPlate]} size="large" lastLabel="26/11" />);
    expect(screen.getByText('série')).toBeOnTheScreen();
    expect(screen.queryByText('hoje')).toBeNull();
    expect(screen.queryByText('26/11')).toBeNull();
  });

  it('says how many sets are hidden at each edge, and nothing for a side that hides none', async () => {
    const noneCurrent = items.map((item) => ({ ...item, current: false }));
    await render(<PlateBar items={noneCurrent} size="large" />);
    // Before the bar is measured nothing is claimed.
    expect(screen.queryByText(/›/)).toBeNull();
    expect(screen.queryByText(/‹/)).toBeNull();

    const scroll = screen.getByTestId('plate-bar-scroll');
    await fireEvent(scroll, 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 100 } },
    });
    // From the left edge (200 wide, strip of 28): two whole sets, the other three beyond the right.
    expect(screen.getByText('3 ›')).toBeOnTheScreen();
    expect(screen.queryByText(/‹/)).toBeNull();

    // Scrolled to the last resting place: the last set, the dashed one, is flush with the right
    // edge and nothing is beyond it, so no mark covers it.
    await fireEvent.scroll(scroll, { nativeEvent: { contentOffset: { x: 190, y: 0 } } });
    expect(screen.getByText('‹ 3')).toBeOnTheScreen();
    expect(screen.queryByText(/›/)).toBeNull();
  });

  it('counts again the sets hidden at the edges when a set is added without any scrolling', async () => {
    const noneCurrent = items.map((item) => ({ ...item, current: false }));
    const { rerender } = await render(<PlateBar items={noneCurrent} size="large" />);
    const scroll = screen.getByTestId('plate-bar-scroll');
    await fireEvent(scroll, 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 100 } },
    });
    await fireEvent.scroll(scroll, { nativeEvent: { contentOffset: { x: 190, y: 0 } } });
    expect(screen.getByText('‹ 3')).toBeOnTheScreen();
    expect(screen.queryByText(/›/)).toBeNull();

    // One more set at the end: no scroll event, but it is out of sight at the right.
    const extra: PlateBarItem = { ...workPending, key: 'k4', label: 'Trab. 4' };
    await rerender(<PlateBar items={[...noneCurrent, extra]} size="large" />);

    expect(screen.getByText('2 ›')).toBeOnTheScreen();
    expect(screen.getByText('‹ 3')).toBeOnTheScreen();
  });
});

describe('removing', () => {
  // A stored set of an exercise with more than one set.
  const removable = (item: PlateBarItem): PlateBarItem => ({ ...item, removable: true });
  const stored = [removable(warmupDone), removable(workDone), removable(workNow), addPlate];
  const noop = () => {};
  const longPress = (key: string) =>
    fireEvent(screen.getByTestId(`plate-bar-item-${key}`), 'longPress');

  it('reports a long press on a removable plate at once, without measuring first', async () => {
    const onLongPressItem = jest.fn();
    await render(
      <PlateBar items={stored} size="large" onPressItem={noop} onLongPressItem={onLongPressItem} />,
    );

    await longPress('k2');

    // The measure of the plate never answers here: the call that came is the one with no anchor.
    expect(onLongPressItem).toHaveBeenCalledTimes(1);
    expect(onLongPressItem).toHaveBeenCalledWith('k2', null);
  });

  it('reports where the plate is once it is measured', async () => {
    const measure = answerMeasureInWindow({ x: 120, y: 340, width: 50, height: 34 });
    const onLongPressItem = jest.fn();
    await render(
      <PlateBar items={stored} size="large" onPressItem={noop} onLongPressItem={onLongPressItem} />,
    );

    await longPress('k2');

    expect(onLongPressItem.mock.calls).toEqual([
      ['k2', null],
      ['k2', { x: 120, y: 340, width: 50 }],
    ]);
    measure.mockRestore();
  });

  it('does nothing on a long press of a plate that is not removable, or of the dashed plate', async () => {
    const onLongPressItem = jest.fn();
    const mixed = [workDone, removable(workNow), addPlate];
    await render(
      <PlateBar items={mixed} size="large" onPressItem={noop} onLongPressItem={onLongPressItem} />,
    );

    await longPress('k1');
    await longPress('add');

    expect(onLongPressItem).not.toHaveBeenCalled();
  });

  it('still chooses the set on a short press', async () => {
    const onPressItem = jest.fn();
    const onLongPressItem = jest.fn();
    await render(
      <PlateBar
        items={stored}
        size="large"
        onPressItem={onPressItem}
        onLongPressItem={onLongPressItem}
      />,
    );
    await fireEvent.press(screen.getByTestId('plate-bar-item-k1'));
    expect(onPressItem).toHaveBeenCalledWith('k1');
    expect(onLongPressItem).not.toHaveBeenCalled();
  });

  it('fades the other plates, hides the tables and explains the gesture while a plate is armed', async () => {
    await render(<PlateBar items={stored} size="large" lastLabel="26/11" armedKey="k1" />);

    const opacityOf = (key: string) =>
      StyleSheet.flatten(screen.getByTestId(`plate-bar-item-${key}`).props.style).opacity;
    expect(opacityOf('k1')).toBeUndefined();
    for (const key of ['w1', 'k2', 'add']) expect(opacityOf(key)).toBe(0.28);
    // No table and no row labels: the line that explains the gesture takes their place.
    expect(screen.queryByText('hoje')).toBeNull();
    expect(screen.queryByText('26/11')).toBeNull();
    expect(screen.queryByText('carga')).toBeNull();
    expect(screen.queryByTestId('plate-bar-row-labels')).toBeNull();
    const hint = screen.getByText('Toque no X para remover a série · toque fora para cancelar');
    expect(hint).toHaveStyle({ color: colors.textMuted });
    expect(StyleSheet.flatten(hint.props.style)).toMatchObject({ marginTop: 10 });
    // The labels under the plates stay.
    expect(screen.getByText('Trab. 1')).toBeOnTheScreen();
  });

  it('draws the held plate at 1.12 of its size, and only that one', async () => {
    await render(<PlateBar items={stored} size="large" armedKey="k1" />);
    const scaleOf = (key: string) => screen.getByTestId(`plate-bar-item-${key}-plate`).props.style;
    expect(StyleSheet.flatten(scaleOf('k1'))).toMatchObject({ transform: [{ scale: 1.12 }] });
    expect(StyleSheet.flatten(scaleOf('k2')).transform).toBeUndefined();
  });

  it('shows nothing of the sort when no plate is armed', async () => {
    await render(<PlateBar items={stored} size="large" lastLabel="26/11" />);
    expect(screen.queryByText(/Toque no X/)).toBeNull();
    expect(screen.getAllByText('hoje').length).toBeGreaterThan(0);
    expect(StyleSheet.flatten(screen.getByTestId('plate-bar-item-k1').props.style).opacity).toBe(
      undefined,
    );
  });

  it('offers "Remover série" to the screen reader on removable plates only', async () => {
    const onRemoveItem = jest.fn();
    const mixed = [workDone, removable(workNow), addPlate];
    await render(
      <PlateBar items={mixed} size="large" onPressItem={noop} onRemoveItem={onRemoveItem} />,
    );

    expect(screen.getByTestId('plate-bar-item-k2').props.accessibilityActions).toEqual([
      { name: 'remove', label: 'Remover série' },
    ]);
    expect(screen.getByTestId('plate-bar-item-k1').props.accessibilityActions).toBeUndefined();
    expect(screen.getByTestId('plate-bar-item-add').props.accessibilityActions).toBeUndefined();

    await fireEvent(screen.getByTestId('plate-bar-item-k2'), 'accessibilityAction', {
      nativeEvent: { actionName: 'remove' },
    });
    expect(onRemoveItem).toHaveBeenCalledWith('k2');
  });

  it('draws a standing X on the plate of removeKey only, above its card (mockup 242)', async () => {
    const onPressRemove = jest.fn();
    const items = [removable(workDone), removable(workNow), addPlate];
    await render(
      <PlateBar
        items={items}
        size="large"
        cards
        onPressItem={noop}
        removeKey="k1"
        onPressRemove={onPressRemove}
      />,
    );
    expect(screen.getByTestId('plate-bar-item-k1-remove')).toHaveStyle({
      position: 'absolute',
      top: -10,
      width: 26,
      backgroundColor: colors.danger,
    });
    expect(screen.queryByTestId('plate-bar-item-k2-remove')).not.toBeOnTheScreen();
    // The row reaches up by as much as it pads its top, so the cards stay where they were.
    expect(screen.getByTestId('plate-bar-scroll')).toHaveStyle({ marginTop: -13 });
    await fireEvent.press(screen.getByTestId('plate-bar-item-k1-remove'));
    expect(onPressRemove).toHaveBeenCalledWith('k1');
  });
});

describe('the load row is always the total load', () => {
  const perSideDone: PlateBarItem = {
    ...workDone,
    today: { loadType: 'per_side', loadGrams: 20_000, reps: 10, seconds: null },
    last: 'none',
  };
  const totalDone: PlateBarItem = {
    ...workDone,
    key: 'k9',
    today: { loadType: 'total', loadGrams: 62_500, reps: 9, seconds: null },
    last: 'none',
  };

  it('doubles a set recorded per side in the plain table, and leaves a total set as stored', async () => {
    await render(<PlateBar items={[perSideDone, totalDone]} size="large" />);
    expect(column('k1').getByText('40')).toBeOnTheScreen();
    expect(column('k1').queryByText('20')).not.toBeOnTheScreen();
    expect(column('k9').getByText('62,5')).toBeOnTheScreen();
  });

  it('keeps the label "carga" over a per-side set', async () => {
    await render(<PlateBar items={[perSideDone]} size="large" />);
    expect(column('k1').getByText('carga')).toBeOnTheScreen();
  });

  it('treats a set with no recorded type as a total', async () => {
    const untyped: PlateBarItem = {
      ...perSideDone,
      today: { loadGrams: 20_000, reps: 10, seconds: null },
    };
    await render(<PlateBar items={[untyped]} size="large" />);
    expect(column('k1').getByText('20')).toBeOnTheScreen();
  });

  it('doubles exactly, with no cap and with a decimal', async () => {
    const heavy: PlateBarItem = {
      ...perSideDone,
      today: { loadType: 'per_side', loadGrams: 999_900, reps: 1, seconds: null },
    };
    const half: PlateBarItem = {
      ...perSideDone,
      key: 'k8',
      today: { loadType: 'per_side', loadGrams: 31_250, reps: 1, seconds: null },
    };
    await render(<PlateBar items={[heavy, half]} size="large" />);
    expect(column('k1').getByText('1999,8')).toBeOnTheScreen();
    expect(column('k8').getByText('62,5')).toBeOnTheScreen();
  });

  it('shows the total in both columns of the comparison table, whatever the type of each side', async () => {
    const mixed: PlateBarItem = {
      ...perSideDone,
      last: { measure: 'reps', loadType: 'total', loadGrams: 40_000, reps: 8, seconds: null },
    };
    const bothPerSide: PlateBarItem = {
      ...perSideDone,
      key: 'k7',
      last: { measure: 'reps', loadType: 'per_side', loadGrams: 15_000, reps: 8, seconds: null },
    };
    await render(<PlateBar items={[mixed, bothPerSide]} size="large" lastLabel="26/11" />);
    // A per-side today (20 per side) against a total last time (40): both read 40.
    expect(column('k1').getAllByText('40')).toHaveLength(2);
    // Both per side: last time 15 per side is 30, today 20 per side is 40.
    expect(column('k7').getByText('30')).toBeOnTheScreen();
    expect(column('k7').getByText('40')).toBeOnTheScreen();
  });

  it('keeps two big loads of the comparison apart, each shrinking to fit (mockup 221)', async () => {
    const heavy: PlateBarItem = {
      ...perSideDone,
      today: { loadType: 'per_side', loadGrams: 999_900, reps: 999, seconds: null },
      last: { measure: 'reps', loadType: 'per_side', loadGrams: 999_900, reps: 999, seconds: null },
    };
    await render(<PlateBar items={[heavy]} size="large" lastLabel="07/12" />);
    const [lastLoad, todayLoad] = column('k1').getAllByText('1999,8');
    for (const value of [lastLoad, todayLoad]) {
      expect(value).toHaveProp('numberOfLines', 1);
      expect(value).toHaveProp('adjustsFontSizeToFit', true);
    }
    // Each cell keeps 4 dp on each side: at least 8 dp between the two numbers.
    const cell = StyleSheet.flatten(screen.getAllByTestId('plate-bar-cell')[0]?.props.style);
    expect(cell.paddingHorizontal).toBeGreaterThanOrEqual(4);
  });

  it('keeps the whole width of a header cell for "carga", without the side room of the numbers', async () => {
    await render(<PlateBar items={[perSideDone]} size="large" lastLabel="07/12" />);
    const header = StyleSheet.flatten(
      screen.getAllByTestId('plate-bar-header-cell')[0]?.props.style,
    );
    expect(header.paddingHorizontal ?? 0).toBe(0);
  });
});

describe('mini-cards (D1, mockup 141 · Option 1)', () => {
  const card = (key: string) =>
    StyleSheet.flatten(screen.getByTestId(`plate-bar-item-${key}-card`).props.style);

  it('puts each set in a rounded surface0 card with a line1 border', async () => {
    await render(<PlateBar items={items} size="large" cards />);
    expect(card('k1')).toMatchObject({
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    });
  });

  it('draws the current set on surface1 with a border in the colour of its kind', async () => {
    await render(<PlateBar items={items} size="large" cards />);
    expect(card('k2')).toMatchObject({
      backgroundColor: colors.surface1,
      borderColor: colors.workSet,
    });
    const warmupNow = {
      ...warmupDone,
      state: 'pending' as const,
      current: true,
      today: 'now' as const,
    };
    await render(<PlateBar items={[warmupNow, workPending]} size="large" cards />);
    expect(card('w1')).toMatchObject({ borderColor: colors.warmupSet });
  });

  it('keeps the 78 dp step of each set, so scrolling and the edge marks do not change', async () => {
    await render(<PlateBar items={items} size="large" cards />);
    expect(StyleSheet.flatten(screen.getByTestId('plate-bar-item-k1').props.style)).toMatchObject({
      width: 78,
    });
  });

  it('gives the dashed plate no card', async () => {
    await render(<PlateBar items={items} size="large" cards />);
    expect(screen.queryByTestId('plate-bar-item-add-card')).toBeNull();
  });

  it('draws no card without the option', async () => {
    await render(<PlateBar items={items} size="large" />);
    expect(screen.queryByTestId('plate-bar-item-k1-card')).toBeNull();
  });
});

describe('PlateBar with a set in parts under way', () => {
  it('shows the load of the part on the card and the repetitions so far, under the "hoje" of the turn', async () => {
    const item: PlateBarItem = {
      key: 'a',
      kind: 'work',
      state: 'pending',
      current: true,
      measure: 'reps',
      label: 'Trab. 1',
      today: 'now',
      nowValues: { loadGrams: 60_000, reps: 15, seconds: null },
      last: 'none',
    };
    await render(<PlateBar items={[item]} size="large" lastLabel="26/11" />);
    expect(screen.getByText('hoje')).toHaveStyle({ color: colors.workSet });
    expect(screen.getByText('60')).toBeOnTheScreen();
    expect(screen.getByText('15')).toBeOnTheScreen();
  });
});
