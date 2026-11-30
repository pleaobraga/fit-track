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
