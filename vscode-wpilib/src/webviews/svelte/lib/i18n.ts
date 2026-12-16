import formatMessage from '../../../formatter';

type MessageInput = string | [string, string];
type Messages = Record<string, string>;

const domains = new Map<string, Messages>();

function loadDomain(domain: string): Messages {
  let messages = domains.get(domain);
  if (!messages) {
    const element = document.querySelector(`script[data-locale][data-domain="${domain}"]`);
    messages = JSON.parse(element?.textContent ?? '{}') as Messages;
    domains.set(domain, messages);
  }
  return messages;
}

export function createTranslator(domain: string) {
  const messages = loadDomain(domain);
  return (message: MessageInput, ...args: unknown[]): string => {
    const [key, defaultText] = typeof message === 'string' ? [message, message] : message;
    return formatMessage(messages[key] ?? defaultText, args);
  };
}
