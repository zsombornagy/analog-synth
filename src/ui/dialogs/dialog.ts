import { button, h } from '../dom';

/** Opens a modal dialog. Esc, a click outside or its Close button shuts it. Returns a function that does too. */
export function openDialog(className: string, title: string, content: Node[], { closeLabel = 'Close', onClose = () => {} } = {}): () => void {
  const close = () => dialog.close();
  const dialog: HTMLDialogElement = h('dialog', { class: className, attrs: { 'aria-label': title } },
    h('div', { class: 'modal', tabIndex: -1, autofocus: true }, h('h3', null, title), ...content, button(closeLabel, closeLabel, close)),
  );
  dialog.addEventListener('click', (e) => e.target === dialog && close());
  dialog.addEventListener('close', () => {
    dialog.remove();
    onClose();
  });
  document.body.append(dialog);
  // The panel itself takes the focus. A button would, and opening would scroll down to it.
  dialog.showModal();
  return close;
}

export const isDialogOpen = () => document.querySelector('dialog[open]') !== null;
