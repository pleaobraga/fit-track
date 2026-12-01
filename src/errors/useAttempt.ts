import { ValidationError } from '@/db/types';
import { reportError } from '@/errors/reportError';
import { useToast } from '@/ui/toast/useToast';

/**
 * Runs a write for a screen under the project's error policy: a rule the user broke
 * (`ValidationError`) is shown as an aviso toast with its own message, any other failure goes through
 * `reportError` with the screen and the action. Gives back whether the write went through.
 */
export function useAttempt(screen: string): (action: string, work: () => void) => boolean {
  const toast = useToast();
  return (action, work) => {
    try {
      work();
      return true;
    } catch (error) {
      if (error instanceof ValidationError) {
        toast.warn({ message: error.message });
      } else {
        reportError(error, { screen, action });
      }
      return false;
    }
  };
}
