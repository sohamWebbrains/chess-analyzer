import io
import pathlib

import cairosvg
import numpy as np
from PIL import Image

HERE = pathlib.Path(__file__).parent
PUBLIC = HERE / 'lila/public'
LUCAS_PIECES = HERE / 'lucaschess/Resources/Pieces'
CLASSES = list('.PNBRQKpnbrqk')
ART = 96

NOT_PIECES = {'disguised', 'horsey', 'letter', 'mono', 'shahi-ivory-brown', 'shapes'}
NO_LICENCE = ['reillycraig', 'riohacha']
HOLDOUT = ['california', 'chessnut', 'leipzig', 'rhosgfx', 'staunty']
OPEN = ['cburnett', 'celtic', 'chessnut', 'fantasy', 'firi', 'kiwen-suwi', 'merida', 'mpchess',
        'papercut', 'pirouetti', 'rhosgfx', 'spatial', 'totoy']
LUCAS = ['AlfonsoX', 'Balestegui', 'Berlin', 'Book Classic', 'Book Diagram', 'Book Strategie', 'Caballo-R-MM',
         'Caballo-R-RC-C', 'Chessicons', 'Condal', 'JinAlpha', 'Kilfiger', 'Kilfiger2', 'Magnetic', 'Maya', 'Pirat',
         'QwertyXP20000', 'Regular', 'Regular2']
COPIES_HELD_OUT = ['Balestegui']


def all_styles():
    return [folder.name for folder in sorted((PUBLIC / 'piece').iterdir()) if folder.name not in NOT_PIECES]


def training_styles(choice):
    if choice == 'open':
        return OPEN
    kept_out = NO_LICENCE + (HOLDOUT + COPIES_HELD_OUT if choice == 'compare' else [])
    return [style for style in all_styles() + LUCAS if style not in kept_out]


def load_piece(style, letter):
    side = 'w' if letter.isupper() else 'b'
    drawing = PUBLIC / 'piece' / style / f'{side}{letter.upper()}.svg'
    if style in LUCAS:
        drawing = LUCAS_PIECES / style / f'{side}{letter.lower()}.svg'
    if drawing.exists():
        source = io.BytesIO(cairosvg.svg2png(url=str(drawing), output_width=ART, output_height=ART))
    else:
        source = drawing.with_suffix('.webp')
    return np.asarray(Image.open(source).convert('RGBA').resize((ART, ART), Image.Resampling.LANCZOS))


def load_style(style):
    return {letter: load_piece(style, letter) for letter in CLASSES[1:]}
