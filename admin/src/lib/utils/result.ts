import { toast } from 'sonner';

interface MutationSuccess {
  __typename: string;
}

interface MutationError {
  __typename: string;
  message: string;
  code?: string;
}

interface ValidationError {
  __typename: 'ValidationError';
  message: string;
  fields?: Array<{ field: string; message: string }>;
}

type MutationResult = MutationSuccess | MutationError | ValidationError;

export function handleMutationResult<T extends MutationResult>(
  result: T | undefined | null,
  options: {
    successType: string;
    successMessage?: string;
    onSuccess?: (data: T) => void;
    onError?: (error: T) => void;
  },
): boolean {
  if (!result) {
    toast.error('No response received');
    return false;
  }

  if (result.__typename === options.successType) {
    if (options.successMessage) {
      toast.success(options.successMessage);
    }
    options.onSuccess?.(result);
    return true;
  }

  const error = result as MutationError;
  toast.error(error.message || 'Operation failed');
  options.onError?.(result);
  return false;
}
