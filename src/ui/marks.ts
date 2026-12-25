import { button, svg } from './dom';

/** The marks on the buttons that play, drawn so that they are all the same size in every browser. */
const MARKS = {
  play: 'M3 1.5v13L14.5 8z',
  stop: 'M2.5 2.5h11v11h-11z',
  pause: 'M2.5 1.5h4v13h-4zM9.5 1.5h4v13h-4z',
  next: 'M1.5 1.5v13L10.5 8zM11 1.5h3v13h-3z',
  previous: 'M14.5 1.5v13L5.5 8zM2 1.5h3v13H2z',
  loop: 'M1 2v6h6L4.8 5.8A4.4 4.4 0 1 1 3.9 10H1.7A6.5 6.5 0 1 0 3.2 4.2z',
  edit: 'M8 2a6 6 0 1 0 .01 0z',
  ring: 'M8 1.5a6.5 6.5 0 1 0 .01 0zM8 4a4 4 0 1 1-.01 0z',
};

/**
 * A button with marks in place of a word. If there are several, the stylesheet shows one of them: Safari forgets a click
 * if what is under it is replaced meanwhile.
 */
export function marked(marks: (keyof typeof MARKS)[], title: string, run: (e: MouseEvent) => void, className: string): HTMLButtonElement {
  const el = button('', title, run, className);
  el.append(...marks.map((mark) => svg('svg', { class: `tmark ${mark}-mark`, viewBox: '0 0 16 16', 'aria-hidden': 'true' }, svg('path', { d: MARKS[mark] }))));
  return el;
}
