import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { OtherPhoneDialog } from './OtherPhoneDialog';
import type { Pending } from './useLink';

const pending = (name: string, sameName: boolean, answer = vi.fn()): Pending => ({
  phone: { t: 'hello', v: 1, identity: 'other', name, size: 1000 },
  currentName: 'Galaxy S23',
  sameName,
  suggested: sameName ? `${name} (2)` : name,
  answer,
});

describe('OtherPhoneDialog', () => {
  it('says whose data would come and keeps it apart (286)', () => {
    const answer = vi.fn();
    render(<OtherPhoneDialog pending={pending('Redmi Note 15 Pro', false, answer)} />);
    expect(screen.getByRole('heading', { name: 'Este não é o Galaxy S23' })).toBeTruthy();
    expect(screen.getByText('Redmi Note 15 Pro')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Guardar como outro usuário' }));
    expect(answer).toHaveBeenCalledWith({ go: true, name: undefined });
  });

  it('asks a name when another phone has the same one (287)', () => {
    const answer = vi.fn();
    render(<OtherPhoneDialog pending={pending('Galaxy S23', true, answer)} />);
    expect(screen.getByRole('heading', { name: 'Este é outro Galaxy S23' })).toBeTruthy();
    const field = screen.getByRole('textbox') as HTMLInputElement;
    expect(field.value).toBe('Galaxy S23 (2)');
    fireEvent.change(field, { target: { value: 'Galaxy da Ana' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar como outro usuário' }));
    expect(answer).toHaveBeenCalledWith({ go: true, name: 'Galaxy da Ana' });
  });

  it('sends nothing on Cancelar', () => {
    const answer = vi.fn();
    render(<OtherPhoneDialog pending={pending('Redmi Note 15 Pro', false, answer)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(answer).toHaveBeenCalledWith({ go: false });
  });
});
