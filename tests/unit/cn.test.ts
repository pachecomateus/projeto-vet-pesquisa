import { describe, expect, it } from 'vitest';
import { cn } from '../../src/lib/cn';

describe('cn', () => {
  it('joins class names in the order provided', () => {
    expect(cn('inline-flex', 'rounded-full', 'bg-primary')).toBe(
      'inline-flex rounded-full bg-primary',
    );
  });

  it('omits conditional values that are not enabled', () => {
    expect(cn('inline-flex', false, null, undefined, 'text-sm')).toBe(
      'inline-flex text-sm',
    );
  });
});
