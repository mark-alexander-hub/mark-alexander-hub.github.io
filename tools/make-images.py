"""Builds the polaroid pictures in img/ from each project's own screenshots.

Run from the portfolio folder:   python -P -E tools/make-images.py

Sources: the docs/ screenshots inside each project folder (paths below) and
tools/sources/church-*.png, made with:  node tools/shots.mjs tools/church-jobs.json
Every picture is 720 x 540 (4:3): a coloured backdrop with a little paper grain,
the app shown as a phone or a window, with a soft shadow.
"""
import os
from PIL import Image, ImageDraw, ImageFilter

W, H = 720, 540
P = 'C:/Users/mark/PhpstormProjects/'
J = 'C:/Users/mark/jodi/'
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'img')
SRC = os.path.join(HERE, 'sources')


def backdrop(color):
    base = Image.new('RGB', (W, H), color)
    grain = Image.effect_noise((W, H), 40).convert('L')
    base = Image.blend(base, Image.merge('RGB', (grain, grain, grain)), 0.05)
    # gentle light from the top left, darker towards the bottom right corner
    shade = Image.new('L', (W, H), 0)
    ImageDraw.Draw(shade).ellipse((-W * 0.35, -H * 0.45, W * 1.05, H * 1.0), fill=255)
    shade = shade.filter(ImageFilter.GaussianBlur(90))
    dark = Image.new('RGB', (W, H), tuple(int(c * 0.86) for c in base.getpixel((W // 2, H // 2))))
    return Image.composite(base, dark, shade)


def rounded_mask(size, radius):
    m = Image.new('L', size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size[0] - 1, size[1] - 1), radius=radius, fill=255)
    return m


def load(path, blur=(), crop=None):
    s = Image.open(path).convert('RGB')
    for box in blur:
        s.paste(s.crop(box).filter(ImageFilter.GaussianBlur(16)), box)
    if crop:
        s = s.crop(crop)
    return s


def phone(shot, screen_h):
    sw = round(shot.width * screen_h / shot.height)
    shot = shot.resize((sw, screen_h), Image.LANCZOS)
    b = 10
    body = Image.new('RGBA', (sw + 2 * b, screen_h + 2 * b), (0, 0, 0, 0))
    d = ImageDraw.Draw(body)
    d.rounded_rectangle((0, 0, body.width - 1, body.height - 1), radius=34, fill=(24, 24, 26, 255), outline=(78, 78, 84, 255), width=2)
    body.paste(shot, (b, b), rounded_mask((sw, screen_h), 26))
    return body


def window(shot, width):
    h = round(shot.height * width / shot.width)
    shot = shot.resize((width, h), Image.LANCZOS)
    win = Image.new('RGBA', (width + 2, h + 2), (0, 0, 0, 0))
    ImageDraw.Draw(win).rounded_rectangle((0, 0, width + 1, h + 1), radius=12, fill=(40, 36, 30, 120))
    win.paste(shot, (1, 1), rounded_mask((width, h), 11))
    return win


def place(canvas, item, x, y, angle=0.0):
    item = item.rotate(angle, resample=Image.BICUBIC, expand=True)
    alpha = item.split()[3]
    shadow = alpha.point(lambda a: int(a * 0.42)).filter(ImageFilter.GaussianBlur(13))
    canvas.paste(Image.new('RGB', item.size, (34, 26, 18)), (x + 12, y + 16), shadow)
    canvas.paste(item, (x, y), item)


def save(canvas, name):
    path = os.path.join(OUT, name + '.webp')
    canvas.save(path, 'WEBP', quality=78, method=6)
    print(name, canvas.size, os.path.getsize(path) // 1024, 'KB')


os.makedirs(OUT, exist_ok=True)

# Windows apps
c = backdrop((185, 208, 236)); place(c, window(load(P + 'winvitals/docs/screenshot-home.png'), 650), 34, 48, -2); save(c, 'winvitals')
c = backdrop((240, 208, 119)); place(c, window(load(P + 'salvage/docs/window-map.png'), 610), 56, 40, 1.6); save(c, 'salvage')
c = backdrop((195, 217, 176)); place(c, window(load(P + 'router-doctor/docs/report-dark.png', crop=(0, 0, 900, 780)), 600), 58, 36, -1.4); save(c, 'router-doctor')

# Phone apps: two phones each, bleeding off the bottom like a desk photo
c = backdrop((241, 191, 178))
place(c, phone(load(P + 'home-sense/docs/wifi-walk.png'), 640), 70, 34, -5)
place(c, phone(load(P + 'home-sense/docs/drill-safe.png'), 640), 380, 70, 4)
save(c, 'home-sense')

c = backdrop((203, 195, 230))
# the live-view address (local IP + key) is blurred before it is used
place(c, phone(load(P + 'spare-eye/docs/armed.png', blur=[(40, 715, 680, 795)]), 640), 70, 40, -4)
place(c, phone(load(P + 'spare-eye/docs/camera.png'), 640), 380, 64, 3.5)
save(c, 'spare-eye')

c = backdrop((168, 214, 207))
place(c, phone(load(P + 'honk-orchestra/docs/playing.png'), 640), 76, 36, -4.5)
place(c, phone(load(P + 'honk-orchestra/docs/deck.png'), 640), 384, 66, 4)
save(c, 'honk-orchestra')

c = backdrop((231, 214, 187))
place(c, phone(load(os.path.join(SRC, 'church-en.png')), 640), 72, 36, -4)
place(c, phone(load(os.path.join(SRC, 'church-kn.png')), 640), 382, 62, 3.5)
save(c, 'church')

# Web apps
c = backdrop((242, 198, 205)); place(c, window(load(J + 'docs/screens.png', crop=(430, 0, 1730, 910)), 680), 22, 70, -1.8); save(c, 'jodi')
c = backdrop((195, 213, 239)); place(c, window(load(P + 'polyglot-dsa/docs/screenshots/home.png', crop=(0, 0, 1280, 980)), 640), 40, 40, -1.6); save(c, 'polyglot-dsa')
