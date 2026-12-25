import { toast as baseToast } from 'sonner';
import { isLanguage } from './translate';
import { translateMessage } from './toast-i18n';

type Message = Parameters<typeof baseToast>[0];
type Options = Parameters<typeof baseToast>[1];

// Read the active document language at the event, never in server module state.
// This preserves Sonner's API and does not mutate its shared singleton.
function localize<T>(message: T): T | string {
  const language = typeof document === 'undefined' ? 'bn' : document.documentElement.lang;
  return typeof message === 'string' ? translateMessage(message, isLanguage(language) ? language : 'bn') : message;
}
function options(data: Options): Options {
  if (!data) return data;
  return {
    ...data,
    ...(typeof data.description === 'string' ? { description: localize(data.description) } : {}),
    ...(data.action && typeof data.action === 'object' && 'label' in data.action ? { action: { ...data.action, label: localize(data.action.label) } } : {}),
    ...(data.cancel && typeof data.cancel === 'object' && 'label' in data.cancel ? { cancel: { ...data.cancel, label: localize(data.cancel.label) } } : {}),
  };
}

export const toast: typeof baseToast = Object.assign(
  (message: Message, data?: Options) => baseToast(localize(message), options(data)),
  {
    custom: baseToast.custom,
    promise: baseToast.promise,
    dismiss: baseToast.dismiss,
    getHistory: baseToast.getHistory,
    getToasts: baseToast.getToasts,
    success: (message: Message, data?: Options) => baseToast.success(localize(message), options(data)),
    error: (message: Message, data?: Options) => baseToast.error(localize(message), options(data)),
    info: (message: Message, data?: Options) => baseToast.info(localize(message), options(data)),
    warning: (message: Message, data?: Options) => baseToast.warning(localize(message), options(data)),
    loading: (message: Message, data?: Options) => baseToast.loading(localize(message), options(data)),
    message: (message: Message, data?: Options) => baseToast.message(localize(message), options(data)),
  },
);