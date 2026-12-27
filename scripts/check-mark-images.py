#!/usr/bin/env python3
"""
The icons in pixels, compared with the official logos.

Renders the favicons and the macOS icon sets again into a temporary folder and compares each file
with the one in the repository. The other half of `check:marks`: check-marks.ts compares the files
that are text.

A picture may differ a little, because another version of the renderer smooths an edge in another
way. It may not differ by a new color or a new shape.
"""
import importlib.util
import os
import sys
import tempfile

from PIL import Image, ImageChops, ImageStat

# The two scripts it loads are no packages, so nothing of them is kept.
sys.dont_write_bytecode = True

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
# How far the pixels may be apart on average, out of 255. A wrong cyan in one thin line is above 1.
TOLERANCE = 0.4


def load(name):
    spec = importlib.util.spec_from_file_location(name.replace('-', '_'), os.path.join(HERE, f'{name}.py'))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def difference(a, b):
    """The mean distance of two pictures, over what is visible in either of them."""
    one, two = Image.open(a).convert('RGBA'), Image.open(b).convert('RGBA')
    if one.size != two.size:
        return 255
    def on(color):
        return [Image.alpha_composite(Image.new('RGBA', one.size, color), picture).convert('RGB') for picture in (one, two)]
    # Transparent pixels have no color, so look at both pictures on black and on white.
    return max(max(ImageStat.Stat(ImageChops.difference(*on(color))).mean) for color in ('black', 'white'))


def main():
    problems = []
    count = 0
    with tempfile.TemporaryDirectory() as tmp:
        favicons, icons = load('make-favicons'), load('make-appiconset')
        fresh = {'logos/favicons': os.path.join(tmp, 'favicons'), 'site/public': os.path.join(tmp, 'public')}
        for folder in fresh.values():
            os.makedirs(folder)
        favicons.FAV, favicons.OUT = fresh['logos/favicons'], fresh['site/public']
        favicons.main(quiet=True)
        for product in favicons.PRODUCTS:
            folder = f'logos/app-icons/{product}.appiconset'
            fresh[folder] = os.path.join(tmp, product)
            icons.build(product, fresh[folder])

        for folder, made in fresh.items():
            for name in sorted(os.listdir(made)):
                count += 1
                path = os.path.join(REPO, folder, name)
                if not os.path.exists(path):
                    problems.append(f'{folder}/{name} is missing')
                elif name.endswith('.png'):
                    if difference(path, os.path.join(made, name)) > TOLERANCE:
                        problems.append(f'{folder}/{name} shows another logo')
                elif open(path).read() != open(os.path.join(made, name)).read():
                    problems.append(f'{folder}/{name} does not show the drawings')
            # site/public also holds files that are no logos.
            if folder != 'site/public':
                for name in sorted(set(os.listdir(os.path.join(REPO, folder))) - set(os.listdir(made))):
                    problems.append(f'{folder}/{name} has no drawing')

    if problems:
        print(f'\n✗ {len(problems)} icon(s) are not made from logos/app-icons:\n', file=sys.stderr)
        for problem in problems:
            print(f'    {problem}', file=sys.stderr)
        print('\n  FIX: bun run marks\n', file=sys.stderr)
        sys.exit(1)
    print(f'marks: {count} icons show the logos in logos/app-icons')


if __name__ == '__main__':
    main()
