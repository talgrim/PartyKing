import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ResistanceHapticsToggle } from './ResistanceHapticsToggle';

describe('ResistanceHapticsToggle', () => {
  afterEach(() => Reflect.deleteProperty(navigator, 'vibrate'));

  it('is not shown on a device that cannot vibrate', () => {
    render(<ResistanceHapticsToggle value onChange={vi.fn()} />);

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows the state and turns it over on a device that can vibrate', () => {
    Object.defineProperty(navigator, 'vibrate', { value: vi.fn(), configurable: true, writable: true });
    const onChange = vi.fn();
    render(<ResistanceHapticsToggle value onChange={onChange} />);

    const button = screen.getByRole('button', { name: 'Vibration' });
    expect(button).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(button);

    expect(onChange).toHaveBeenCalledWith(false);
  });
});
