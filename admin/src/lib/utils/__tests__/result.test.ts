import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handleMutationResult } from '../result';
import { toast } from 'sonner';

// Uses global sonner mock from setup.ts

describe('handleMutationResult', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns false and shows error toast for null result', () => {
    const result = handleMutationResult(null, {
      successType: 'ProductCreated',
    });

    expect(result).toBe(false);
    expect(toast.error).toHaveBeenCalledWith('No response received');
  });

  it('returns false and shows error toast for undefined result', () => {
    const result = handleMutationResult(undefined, {
      successType: 'ProductCreated',
    });

    expect(result).toBe(false);
    expect(toast.error).toHaveBeenCalledWith('No response received');
  });

  it('returns true and shows success toast on matching type', () => {
    const data = { __typename: 'ProductCreated' as const };
    const result = handleMutationResult(data, {
      successType: 'ProductCreated',
      successMessage: 'Product created!',
    });

    expect(result).toBe(true);
    expect(toast.success).toHaveBeenCalledWith('Product created!');
  });

  it('calls onSuccess callback on success', () => {
    const onSuccess = vi.fn();
    const data = { __typename: 'ProductCreated' as const };
    handleMutationResult(data, {
      successType: 'ProductCreated',
      onSuccess,
    });

    expect(onSuccess).toHaveBeenCalledWith(data);
  });

  it('does not show success toast if no successMessage provided', () => {
    const data = { __typename: 'ProductCreated' as const };
    handleMutationResult(data, {
      successType: 'ProductCreated',
    });

    expect(toast.success).not.toHaveBeenCalled();
  });

  it('returns false and shows error toast on error type', () => {
    const data = { __typename: 'ApplicationError' as const, message: 'Product not found' };
    const result = handleMutationResult(data, {
      successType: 'ProductCreated',
    });

    expect(result).toBe(false);
    expect(toast.error).toHaveBeenCalledWith('Product not found');
  });

  it('calls onError callback on error', () => {
    const onError = vi.fn();
    const data = { __typename: 'ValidationError' as const, message: 'Invalid input' };
    handleMutationResult(data, {
      successType: 'ProductCreated',
      onError,
    });

    expect(onError).toHaveBeenCalledWith(data);
  });

  it('shows fallback error message when message is empty', () => {
    const data = { __typename: 'ApplicationError' as const, message: '' };
    handleMutationResult(data, {
      successType: 'ProductCreated',
    });

    expect(toast.error).toHaveBeenCalledWith('Operation failed');
  });
});
