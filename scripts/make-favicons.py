#!/usr/bin/env python3
"""
Build the favicons of every product, and the docs site's own from the Nockerl Design icon.

The site is the documentation for one product, so it leads with that product's icon
rather than the parent mark. Its files are made twice: site/src/icons is what the pages link
to, because the build gives each of them a name that changes when the icon does. The same
files in site/public are for whoever asks for one at its fixed address.

    bun run marks        (this script, and everything else that is made from the logos)

Outputs, and why each is what it is:

  favicon.svg          Both colour cuts in one file, switched by prefers-color-scheme, so
                       the mark stays legible on a light and a dark tab bar. This is the
                       favicon modern browsers actually use.
  favicon-16.png       The LIGHT cut (dark ink). A raster cannot adapt, and the places a
  favicon-32.png       PNG fallback still shows up (bookmark lists, history, older
                       browsers) are predominantly light.
  apple-touch-icon.png The plate treatment, because iOS composites a home screen icon onto
                       an opaque tile and a transparent one reads as broken. This is the
                       app icon case, so it uses the app icon geometry.
  favicon.ico          The LIGHT cut in three sizes, only in site/public. A browser asks for
                       it on every page that names no icon, and the pages that only lead to
                       another one name none.
"""
import os
import re
import struct
import subprocess
import sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICONS = os.path.join(REPO, 'logos', 'app-icons')
SITE = [os.path.join(REPO, 'site', 'src', 'icons'), os.path.join(REPO, 'site', 'public')]
PLATE_DARK = '#15171a'

# Shared with make-appiconset.py: Apple's plate margin and corner radius, and the largest
# centred square that fits inside that rounded plate.
RADIUS_RATIO = 0.2237
ART_IN_PLATE = 1 - 2 * RADIUS_RATIO * (1 - 2 ** -0.5)


def read(product, variant):
    """The box of a drawing, what is in it, and the name of its product."""
    path = os.path.join(ICONS, f'{product}-{variant}.svg' if variant else f'{product}.svg')
    if not os.path.exists(path):
        sys.exit(f'missing {path}')
    text = open(path).read()
    vb, name = re.search(r'viewBox="([^"]+)"', text), re.search(r'aria-label="([^"]+)"', text)
    if not vb or not name:
        sys.exit(f'{path}: no viewBox or no name')
    return vb.group(1), text.split('>', 1)[1].rsplit('</svg>', 1)[0], name.group(1)


def render(svg, px, name, out_dir):
    tmp = f'/tmp/_favicon_{px}_{name}.svg'
    open(tmp, 'w').write(svg)
    os.makedirs(out_dir, exist_ok=True)
    subprocess.run(
        ['rsvg-convert', '-w', str(px), '-h', str(px), tmp, '-o', os.path.join(out_dir, name)],
        check=True, capture_output=True,
    )
    os.unlink(tmp)


PRODUCTS = sorted(f[:-len('-on-dark.svg')] for f in os.listdir(ICONS) if f.endswith('-on-dark.svg'))
FAV = os.path.join(REPO, 'logos', 'favicons')
# The sizes the existing set already used. Bare art, no plate, both colour cuts.
RASTER_SIZES = (16, 32, 48, 180)


def adaptive_svg(view_box, light, dark, name):
    """One file that carries both cuts and lets the browser pick. What modern browsers use."""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view_box}" width="512" height="512" '
        f'role="img" aria-label="{name}">\n'
        f'  <title>{name}</title>\n'
        f'  <style>\n'
        f'    .nk-fav--dark {{ display: none; }}\n'
        f'    @media (prefers-color-scheme: dark) {{\n'
        f'      .nk-fav--light {{ display: none; }}\n'
        f'      .nk-fav--dark {{ display: inline; }}\n'
        f'    }}\n'
        f'  </style>\n'
        f'  <g class="nk-fav--light">{light}</g>\n'
        f'  <g class="nk-fav--dark">{dark}</g>\n'
        f'</svg>\n'
    )


def bare(view_box, inner, name):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view_box}" '
            f'role="img" aria-label="{name}">{inner}</svg>')


def tile(view_box, dark, px=180):
    """The home screen tile: opaque, because iOS composites onto a solid square anyway."""
    pad = px * 0.10
    plate = px - 2 * pad
    art = plate * ART_IN_PLATE
    off = pad + (plate - art) / 2
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{px}" height="{px}" viewBox="0 0 {px} {px}">'
        f'<rect width="{px}" height="{px}" fill="{PLATE_DARK}"/>'
        f'<rect x="{pad}" y="{pad}" width="{plate}" height="{plate}" rx="{plate * RADIUS_RATIO}" '
        f'fill="{PLATE_DARK}"/>'
        f'<svg x="{off}" y="{off}" width="{art}" height="{art}" viewBox="{view_box}">{dark}</svg></svg>'
    )


def ico(files, path):
    """Several sizes in one file, which is only a list in front of the pictures as they are."""
    pictures = [open(file, 'rb').read() for file in files]
    head, place = struct.pack('<HHH', 0, 1, len(files)), 6 + 16 * len(files)
    for picture in pictures:
        width, height = struct.unpack('>II', picture[16:24])
        head += struct.pack('<BBBBHHII', width, height, 0, 0, 1, 32, len(picture), place)
        place += len(picture)
    open(path, 'wb').write(head + b''.join(pictures))


def main(quiet=False):
    # Every product gets a set, in the flat naming the directory already used, so nothing
    # has to learn a second layout. The adaptive SVG per product is new.
    for product in PRODUCTS:
        view_box, light, name = read(product, None)
        _, dark, _ = read(product, 'on-dark')

        open(os.path.join(FAV, f'{product}.svg'), 'w').write(adaptive_svg(view_box, light, dark, name))
        for cut, inner in (('light', light), ('dark', dark)):
            for px in RASTER_SIZES:
                render(bare(view_box, inner, name), px, f'{product}-{cut}-{px}.png', FAV)
        if not quiet:
            print(f'  favicons/{product}')

    # The docs site documents ONE product, so it serves that product's set. The raster
    # fallbacks take the light cut: a raster cannot adapt, and the surfaces that still show
    # one (bookmark lists, history, older browsers) are predominantly light.
    view_box, light, name = read('design', None)
    _, dark, _ = read('design', 'on-dark')
    for folder in SITE:
        os.makedirs(folder, exist_ok=True)
        open(os.path.join(folder, 'favicon.svg'), 'w').write(adaptive_svg(view_box, light, dark, name))
        for px in (16, 32):
            render(bare(view_box, light, name), px, f'favicon-{px}.png', folder)
        render(tile(view_box, dark), 180, 'apple-touch-icon.png', folder)
        if not quiet:
            print(f'  design wired into {os.path.relpath(folder, REPO)}')
    ico([os.path.join(FAV, f'design-light-{px}.png') for px in (16, 32, 48)], os.path.join(SITE[-1], 'favicon.ico'))


if __name__ == '__main__':
    main()
