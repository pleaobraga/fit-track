import { fireEvent, render, screen } from '@testing-library/react-native';

import { Menu } from './Menu';

it('opens from the three-dots button and runs the chosen item', async () => {
  const onArchive = jest.fn();
  await render(
    <Menu
      items={[
        { label: 'Duplicar', icon: 'copy', onPress: () => {} },
        { label: 'Arquivar', icon: 'archive', onPress: onArchive, danger: true },
      ]}
    />,
  );
  expect(screen.queryByText('Arquivar')).not.toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Mais opções'));
  await fireEvent.press(screen.getByText('Arquivar'));
  expect(onArchive).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Arquivar')).not.toBeOnTheScreen();
});

it('draws a line above an item marked as separated', async () => {
  await render(
    <Menu
      items={[
        { label: 'Duplicar', icon: 'copy', onPress: () => {} },
        { label: 'Arquivar', icon: 'archive', onPress: () => {}, separated: true },
      ]}
    />,
  );
  await fireEvent.press(screen.getByLabelText('Mais opções'));
  const items = screen.getAllByRole('menuitem');
  expect(items[0]).not.toHaveStyle({ borderTopWidth: 1 });
  expect(items[1]).toHaveStyle({ borderTopWidth: 1 });
});

it('opens from three dots lying down, like the menus of the workout screens (mockup 159)', async () => {
  await render(<Menu items={[{ label: 'Duplicar', icon: 'copy', onPress: () => {} }]} />);

  expect(
    screen.getByTestId('header-icon-more-horizontal', { includeHiddenElements: true }),
  ).toBeOnTheScreen();
  expect(
    screen.queryByTestId('header-icon-more', { includeHiddenElements: true }),
  ).not.toBeOnTheScreen();
});
