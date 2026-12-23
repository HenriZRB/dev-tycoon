"""Fabrique les textures du jeu (toutes raccordables bord à bord), à partir de bruit et de dessin."""
import numpy as np
from PIL import Image
import os
SORTIE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'textures')
os.makedirs(SORTIE, exist_ok=True)

def bruit(n, beta=2.0, graine=0, ax=1.0, ay=1.0, coupe=0):
    """Bruit périodique de spectre 1/f^beta. ax, ay étirent le motif."""
    r = np.random.default_rng(graine)
    fx = np.fft.fftfreq(n)[None, :] * n * ax
    fy = np.fft.fftfreq(n)[:, None] * n * ay
    f = np.sqrt(fx**2 + fy**2)
    f[0, 0] = 1
    amp = f ** (-beta / 2)
    if coupe: amp *= f >= coupe
    amp[0, 0] = 0
    s = np.fft.ifft2(np.fft.fft2(r.normal(size=(n, n))) * amp).real
    s -= s.min(); s /= s.max()
    return s

def normale(h, force):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * force
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * force
    n = np.dstack([-dx, dy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5

def melange(a, b, t):
    return np.array(a) * (1 - t[..., None]) + np.array(b) * t[..., None]

def sauver(nom, img, q=88):
    a = np.clip(img, 0, 1)
    im = Image.fromarray((a * 255 + 0.5).astype(np.uint8))
    im.save(f'{SORTIE}/{nom}.webp', quality=q, method=6)
    print(nom, im.size, os.path.getsize(f'{SORTIE}/{nom}.webp') // 1024, 'Ko')

def lisse(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def hexa(h):
    return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))

# --- Parquet : 8 lames de 20 cm sur 1,6 m, joints décalés
def parquet(n=1024):
    y, x = np.mgrid[0:n, 0:n] / n
    r = np.random.default_rng(3)
    lames = 8
    i = np.floor(x * lames).astype(int)
    fx = x * lames - i
    dec = r.random(lames)[i]
    longueur = 1  # une coupe par lame et par tuile, décalée
    v = (y + dec) % 1
    fv = v * longueur
    piece = i * 2 + (np.floor((y + dec)).astype(int) % 2)
    ton = r.random(64)[piece % 64]
    grain = np.zeros((n, n))
    for k in range(3):
        g = bruit(n, 1.5, 20 + k, ax=1.0, ay=9.0)
        grain += np.where(piece % 3 == k, np.roll(g, int(r.integers(n)), 0), 0)
    veine = bruit(n, 2.4, 40, ax=0.7, ay=5.0)
    veines = 0.5 + 0.5 * np.sin((veine * 9 + fx * 1.2 + ton * 7) * 6.28)
    joint = lisse(np.minimum(fx, 1 - fx), 0.0, 0.018) * lisse(np.minimum(fv, 1 - fv), 0.0, 0.0035)
    clair, fonce = hexa('#c79a6b'), hexa('#8d5f3a')
    t = np.clip(0.25 + 0.4 * (ton - 0.5) + 0.42 * (grain - 0.45) + 0.18 * veines, 0, 1)
    c = melange(clair, fonce, t)
    c = c * (0.35 + 0.65 * joint)[..., None]
    h = joint * 1.0 + 0.10 * grain
    sauver('parquet', c)
    sauver('parquet-n', normale(h, 2.2))
    rugo = np.clip(0.42 + 0.22 * grain + 0.35 * (1 - joint), 0, 1)
    sauver('parquet-r', np.dstack([np.zeros_like(rugo), rugo, np.zeros_like(rugo)]), 80)

# --- Briques : tuile de 1 m, 12 rangs, 4 briques par rang
def briques(n=1024):
    y, x = np.mgrid[0:n, 0:n] / n
    r = np.random.default_rng(8)
    rangs, cols = 12, 4
    j = np.floor(y * rangs).astype(int)
    fy = y * rangs - j
    xx = (x * cols + 0.5 * (j % 2)) % cols
    i = np.floor(xx).astype(int)
    fx = xx - i
    b = bruit(n, 1.8, 11)
    fin = bruit(n, 0.9, 12)
    bordx = np.minimum(fx, 1 - fx) / cols
    bordy = np.minimum(fy, 1 - fy) / rangs
    d = np.minimum(bordx, bordy) + (b - 0.5) * 0.006
    brique = lisse(d, 0.003, 0.0075)
    ton = r.random((rangs, cols))[j, i]
    ton2 = r.random((rangs, cols))[j, i] if False else np.roll(r.random((rangs, cols)), 1)[j, i]
    c1, c2, c3 = hexa('#a4553c'), hexa('#7b3a2a'), hexa('#c07a58')
    c = melange(c1, c2, np.clip(ton * 0.9 + (b - 0.5) * 0.9, 0, 1))
    c = c * (1 - 0.35 * lisse(ton2, 0.72, 0.8)[..., None]) + np.array(c3) * 0.35 * lisse(ton2, 0.72, 0.8)[..., None]
    c *= (0.82 + 0.36 * fin)[..., None]
    mortier = np.array(hexa('#a89a8a')) * (0.75 + 0.4 * fin)[..., None]
    c = mortier * (1 - brique[..., None]) + c * brique[..., None]
    h = brique * (0.8 + 0.35 * ton) + 0.35 * fin * brique + 0.12 * b
    sauver('briques', c)
    sauver('briques-n', normale(h, 3.0))

# --- Béton
def beton(n=1024):
    a, b, f = bruit(n, 2.2, 21), bruit(n, 1.4, 22), bruit(n, 0.3, 23)
    t = 0.55 * a + 0.3 * b + 0.15 * f
    c = melange(hexa('#8f8d89'), hexa('#c0bdb7'), lisse(t, 0.25, 0.75))
    trous = lisse(bruit(n, 0.6, 24), 0.86, 0.93)
    c *= (1 - 0.35 * trous)[..., None]
    sauver('beton', c, 85)
    sauver('beton-n', normale(0.25 * b + 0.25 * f - 0.5 * trous, 2.4), 85)

# --- Bitume
def bitume(n=1024):
    a, f, g = bruit(n, 2.0, 31), bruit(n, 0.1, 32), bruit(n, 0.7, 33)
    grains = lisse(f, 0.60, 0.78)
    c = melange(hexa('#3a3b3f'), hexa('#55565a'), np.clip(0.6 * a + 0.4 * g, 0, 1))
    c = c + grains[..., None] * 0.10
    fissure = 1 - lisse(np.abs(bruit(n, 2.6, 35) - 0.5), 0.0, 0.006)
    c *= (1 - 0.55 * fissure * lisse(a, 0.45, 0.6))[..., None]
    sauver('bitume', c, 85)
    sauver('bitume-n', normale(0.5 * f + 0.4 * g - 0.5 * fissure, 2.6), 85)

# --- Dalles de trottoir : tuile de 2 m, 4 x 4 dalles
def trottoir(n=1024):
    y, x = np.mgrid[0:n, 0:n] / n
    r = np.random.default_rng(5)
    k = 4
    i, j = np.floor(x * k).astype(int), np.floor(y * k).astype(int)
    fx, fy = x * k - i, y * k - j
    d = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy))
    dalle = lisse(d, 0.008, 0.03)
    ton = r.random((k, k))[j, i]
    a, f = bruit(n, 1.8, 51), bruit(n, 0.4, 52)
    c = melange(hexa('#a29d95'), hexa('#c4beb4'), np.clip(0.5 * a + 0.35 * ton + 0.15 * f, 0, 1))
    c *= (0.5 + 0.5 * dalle)[..., None] * (0.92 + 0.16 * f)[..., None]
    sauver('trottoir', c, 85)
    sauver('trottoir-n', normale(dalle * 0.8 + 0.25 * f + 0.1 * a, 2.0), 85)

# --- Bois de meuble, neutre pour être teinté
def bois(n=512):
    g = bruit(n, 1.5, 61, ax=1.0, ay=9.0)
    v = bruit(n, 2.4, 62, ax=0.8, ay=5.0)
    veines = 0.5 + 0.5 * np.sin(v * 7 * 6.28)
    t = np.clip(0.5 + 0.5 * (g - 0.5) + 0.22 * (veines - 0.5), 0, 1)
    c = melange((1.0, 0.985, 0.96), (0.70, 0.62, 0.54), t)
    sauver('bois', c)
    sauver('bois-n', normale(0.4 * g + 0.1 * veines, 1.2), 85)

# --- Enduit de mur : relief discret
def enduit(n=512):
    a, f = bruit(n, 1.6, 71), bruit(n, 0.8, 72)
    sauver('enduit-n', normale(0.7 * a + 0.35 * f, 1.4), 85)

# --- Tissu : tissage
def tissu(n=512):
    y, x = np.mgrid[0:n, 0:n] / n
    k = 64
    s = np.sin(x * k * np.pi * 2) * np.cos(y * k * np.pi) * 0.5 + np.sin(y * k * np.pi * 2) * np.cos(x * k * np.pi) * 0.5
    b = bruit(n, 1.5, 81)
    sauver('tissu-n', normale(0.35 * s + 0.6 * b, 1.6), 85)

# --- Bardage de hangar : nervures verticales, tuile de 1 m
def bardage(n=512):
    y, x = np.mgrid[0:n, 0:n] / n
    f = (x * 4) % 1
    h = lisse(f, 0.08, 0.2) - lisse(f, 0.55, 0.67)
    b = bruit(n, 1.8, 91)
    sauver('bardage-n', normale(h * 6 + 0.25 * b, 1.0), 90)
    t = np.clip(0.88 + 0.12 * b - 0.08 * (1 - h), 0, 1)
    sauver('bardage', np.dstack([t, t, t]), 85)

# --- Carton
def carton(n=512):
    a, f = bruit(n, 1.5, 101, ax=1.0, ay=4.0), bruit(n, 0.5, 102)
    c = melange(hexa('#b98a5c'), hexa('#d2a878'), np.clip(0.6 * a + 0.4 * f, 0, 1))
    sauver('carton', c, 85)

# --- Nuages : deux bruits dans deux canaux
def nuages(n=512):
    a, b = bruit(n, 2.6, 111), bruit(n, 2.0, 112)
    sauver('nuages', np.dstack([a, b, bruit(n, 1.2, 113)]), 85)

for f in (parquet, briques, beton, bitume, trottoir, bois, enduit, tissu, bardage, carton, nuages):
    f()
