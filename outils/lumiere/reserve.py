"""Réserve des lumières déjà calculées : un lot dont la forme n'a pas bougé n'est pas recalculé.
   python3 reserve.py dossier [tout]  écrit « choix », un caractère 0 ou 1 par lot."""
import json, os, struct, sys
import numpy as np

RESERVE = os.path.join(os.path.expanduser('~'), '.cache', 'ia-factory', 'lumiere')


def lire_scene(dossier):
    """Lots de la scène : (numéro, description, positions, normales, triangles)."""
    lots = json.load(open(f'{dossier}/lots.json'))
    with open(f'{dossier}/scene.bin', 'rb') as f:
        n = struct.unpack('<i', f.read(4))[0]
        for k in range(n):
            f.read(36)
            nv, nt = lots[k]['nv'], lots[k]['nt']
            p, nm, _ = (np.frombuffer(f.read(12 * nv), '<f4').reshape(-1, 3) for _ in range(3))
            yield k, lots[k], p, nm, np.frombuffer(f.read(12 * nt), '<u4').reshape(-1, 3).astype(np.int64)


def relatif(lot, p):
    """Positions dans le repère du bâtiment : déplacer un hangar ne change rien à sa lumière."""
    x, z = lot.get('origine', [0, 0])
    return p - np.array([x, 0, z], 'f4')


def fichier(lot):
    return os.path.join(RESERVE, f"{lot['nom'].replace('/', '-')}.npz")


def ranger(lot, p, nm, brut, valide):
    os.makedirs(RESERVE, exist_ok=True)
    np.savez(fichier(lot), p=relatif(lot, p), n=nm, brut=brut, valide=valide)


def reprendre(lot, p, nm):
    """(lumière brute, validité) du même lot calculé plus tôt, ou None s'il a changé."""
    if not os.path.exists(fichier(lot)):
        return None
    d = np.load(fichier(lot))
    if d['p'].shape != p.shape or np.abs(d['p'] - relatif(lot, p)).max() > 0.003 or np.abs(d['n'] - nm).max() > 0.02:
        return None
    return d['brut'], d['valide']


if __name__ == '__main__':
    dossier = sys.argv[1]
    tout = len(sys.argv) > 2 and sys.argv[2] == 'tout'
    choix, sommets = [], 0
    for _, lot, p, nm, _ in lire_scene(dossier):
        neuf = bool(lot['drapeaux'] & 1) and (tout or reprendre(lot, p, nm) is None)
        choix.append('1' if neuf else '0')
        sommets += lot['nv'] if neuf else 0
    open(f'{dossier}/choix', 'w').write(''.join(choix))
    print(f"{choix.count('1')} lots à calculer, {sommets} sommets")
