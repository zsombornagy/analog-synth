# Draws the bones and tubes of the Biomech theme as small SVG files, which the stylesheet repeats.
# Usage: python3 art/biomech.py
# Shapes look round because each is drawn several times: dark and wide first, then lighter, thinner and shifted.
from pathlib import Path

OUT = Path(__file__).parent.parent / 'src/assets/themes'
LAYERS = [('#0c0d0b', 1, 0), ('#4a4a3f', 0.76, 0.03), ('#6f6b5a', 0.46, 0.1), ('#a39c84', 0.16, 0.2)]


def tube(path, width):
    out = ''
    for colour, share, shift in LAYERS:
        move = f' transform="translate({-width * shift:.1f} {-width * shift:.1f})"' if shift else ''
        out += f'<path d="{path}" stroke="{colour}" stroke-width="{width * share:.1f}"{move}/>'
    return out


def save(name, width, height, body, defs=''):
    lines = f'<g fill="none" stroke-linecap="round" stroke-linejoin="round">{body}</g>'
    (OUT / name).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">{defs}{lines}</svg>')


BONE = (
    '<defs><radialGradient id="a" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#cfc6aa"/>'
    '<stop offset=".4" stop-color="#807a66"/><stop offset="1" stop-color="#11120f"/></radialGradient></defs>'
)

# A spine, one vertebra per tile: the cord, two wings, the body with the hole in the middle, and the disc below.
spine = '<path d="M14 0v30" stroke="#0b0c0a" stroke-width="12"/><path d="M12.5 0v30" stroke="#35352d" stroke-width="5"/>'
spine += tube('M8 13C4 12 2 16 1 21', 5) + tube('M20 13C24 12 26 16 27 21', 5)
spine += '<ellipse cx="14" cy="14" rx="9" ry="8" fill="url(#a)" stroke="#0b0c0a"/>'
spine += '<ellipse cx="14" cy="16" rx="3" ry="2.6" fill="#0b0c0a"/><path d="M8 25h12" stroke="#5d5a4b" stroke-width="3"/>'
save('spine.svg', 28, 30, spine, BONE)

# Ribs for the page behind everything: low in contrast, curving away on both sides of a cord.
ribs = '<path d="M0 0h240v80H0z" fill="#121310"/>'
for y in range(-20, 100, 20):
    for side in (-1, 1):
        rib = f'M120 {y}C{120 + side * 50} {y - 14} {120 + side * 96} {y + 2} {120 + side * 120} {y + 26}'
        for colour, width in (('#0a0b09', 15), ('#1c1d18', 11), ('#26261f', 4)):
            ribs += f'<path d="{rib}" stroke="{colour}" stroke-width="{width}"/>'
ribs += '<path d="M120-5v90" stroke="#0a0b09" stroke-width="16"/><path d="M118-5v90" stroke="#23231d" stroke-width="8"/>'
ribs += ''.join(f'<path d="M113 {y}h14" stroke="#0a0b09" stroke-width="2"/>' for y in range(5, 85, 10))
save('ribs.svg', 240, 80, ribs)

# A frame of tubes with joints at the corners, for border-image.
frame = ''.join(tube(path, 8) for path in ('M8 14V46', 'M52 14V46', 'M14 8H46', 'M14 52H46'))
for n in (20, 27, 34, 41):
    frame += f'<path d="M4 {n}h8M48 {n}h8M{n} 4v8M{n} 48v8" stroke="#0c0d0b" stroke-width="1.5"/>'
for x in (8, 52):
    for y in (8, 52):
        frame += f'<circle cx="{x}" cy="{y}" r="7.5" fill="url(#a)" stroke="#0b0c0a"/><circle cx="{x}.5" cy="{y}.5" r="2" fill="#0b0c0a"/>'
save('frame.svg', 60, 60, frame, BONE)

# A hose, for the edges of the header and the piano.
hose = '<path d="M0 7h24" stroke="#0b0c0a" stroke-width="14" stroke-linecap="butt"/>'
for x in (3, 11, 19):
    hose += f'<path d="M{x} 2.5q3 4.5 0 9" stroke="#4a4a3f" stroke-width="5"/><path d="M{x} 2.5q3 4.5 0 9" stroke="#8b8571" stroke-width="2"/>'
save('hose.svg', 24, 14, hose)
