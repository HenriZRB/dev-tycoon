# Nettoie, lisse et compresse la lumière calculée. Sortie : assets/lumiere.bin.gz
import gzip, json, struct, sys
import numpy as np
from scipy import sparse
from scipy.spatial import cKDTree
from reserve import lire_scene, ranger, reprendre
dossier, sortie, qualite = sys.argv[1], sys.argv[2], float(sys.argv[3])
choix = open(f'{dossier}/choix').read()
g = open(f'{dossier}/lumiere.f32', 'rb')
lots = {}
CIEL_MAX = 1.2
res = {}
for k, L, p, nm, idx in lire_scene(dossier):
    lots[k] = L; nv, nt = L['nv'], L['nt']
    if not L['drapeaux'] & 1: continue
    brut = np.frombuffer(g.read(48 * nv), '<f4').reshape(4, nv, 3); ok = np.frombuffer(g.read(nv), 'u1') > 0
    # Lot recalculé : on le range. Sinon on reprend celui de la réserve.
    # Un aperçu rapide ne remplace jamais un vrai calcul.
    if choix[k] == '0': brut, ok = reprendre(L, p, nm)
    elif qualite >= 1: ranger(L, p, nm, brut, ok)
    ciel, lampe, ciel2, lampe2 = (brut[i].astype(np.float64) for i in range(4))
    v = np.concatenate([ciel, lampe, ciel2, lampe2], 1)
    # Sommets confondus : même position et même orientation
    cle = np.concatenate([np.round(p * 400), np.round(nm * 6)], 1).astype(np.int64)
    _, inv = np.unique(cle, axis=0, return_inverse=True); inv = inv.ravel(); m = inv.max() + 1
    poids = np.bincount(inv, ok.astype(float), m); somme = np.stack([np.bincount(inv, v[:, c] * ok, m) for c in range(12)], 1)
    valide = poids > 0; val = np.where(valide[:, None], somme / np.maximum(poids, 1)[:, None], 0)
    P = np.zeros((m, 3)); P[inv] = p; N = np.zeros((m, 3)); N[inv] = nm
    # Voisinage par les arêtes
    a = np.concatenate([idx[:, 0], idx[:, 1], idx[:, 2]]); b = np.concatenate([idx[:, 1], idx[:, 2], idx[:, 0]]); a, b = inv[a], inv[b]; garde = a != b; a, b = a[garde], b[garde]
    A = sparse.coo_matrix((np.ones(len(a) * 2), (np.concatenate([a, b]), np.concatenate([b, a]))), (m, m)).tocsr(); A.data[:] = 1; A = A.tocoo()
    accord = np.clip((N[A.row] * N[A.col]).sum(1), 0, 1) ** 8; longueur = np.linalg.norm(P[A.row] - P[A.col], axis=1)
    W = sparse.csr_matrix((accord / (0.05 + longueur) + 1e-6, (A.row, A.col)), (m, m))
    # Bouche les sommets enfouis avec leurs voisins
    for _ in range(40):
        manque = ~valide
        if not manque.any(): break
        w = W @ valide.astype(float); r = W @ (val * valide[:, None]); peut = manque & (w > 1e-9)
        if not peut.any(): break
        val[peut] = r[peut] / w[peut, None]; valide = valide | peut
    if (~valide).any(): val[~valide] = val[valide].mean(0) if valide.any() else 0.2
    # Le direct garde ses bords nets, les rebonds sont doux : on les lisse davantage.
    w = np.asarray(W.sum(1)).ravel(); peut = (w > 1e-4)[:, None]
    for tour in range(9):
        moy = (W @ val) / np.maximum(w, 1e-9)[:, None]; lisse = np.where(peut, val * 0.45 + moy * 0.55, val)
        val[:, 6:] = lisse[:, 6:]
        if tour < 1: val[:, :6] = lisse[:, :6]
    # Grandes surfaces planes de l'appartement : un flou plus large, sans déborder sur les autres plans.
    matiere = L['nom'].split('/')[1]
    if L['groupe'] == 1 and matiere in ('enduit', 'briques', 'parquet'):
        arbre = cKDTree(P); d = arbre.sparse_distance_matrix(arbre, 0.62, output_type='coo_matrix'); i, j, dist = d.row, d.col, d.data
        plan_ij = np.abs(((P[j] - P[i]) * N[i]).sum(1)) < 0.02; meme = (N[i] * N[j]).sum(1) > 0.97
        g2 = np.exp(-dist ** 2 / (2 * 0.24 ** 2)) * plan_ij * meme
        G = sparse.csr_matrix((np.concatenate([g2, np.ones(m)]), (np.concatenate([i, np.arange(m)]), np.concatenate([j, np.arange(m)]))), (m, m))
        somme_g = np.asarray(G.sum(1)).ravel()[:, None]
        flou = (G @ val) / somme_g
        val[:, 6:] = flou[:, 6:]
        plafond = N[:, 1] < -0.9
        val[plafond, :6] = flou[plafond, :6]
    # Rideaux : la lumière saute d'un pli à l'autre, on l'étale.
    if matiere == 'voilage':
        for _ in range(10):
            moy = (W @ val) / np.maximum(w, 1e-9)[:, None]; val = np.where(peut, val * 0.4 + moy * 0.6, val)
    val = val[:, :6] + val[:, 6:]
    res[k] = val[inv]
# Échelle des lampes et niveaux moyens, par groupe
groupes = {}
for grp in sorted({lots[k]['groupe'] for k in res}):
    t = np.concatenate([res[k] for k in res if lots[k]['groupe'] == grp]); l = t[:, 3:].max(1)
    groupes[grp] = {'lampes': float(max(1e-4, np.percentile(l, 99.6))), 'cielMoyen': float(t[:, :3].mean()), 'lampesMoyen': float(t[:, 3:].mean())}
print(json.dumps(groupes, indent=1))
def plan(t):
    r, v, b = t[:, 0].astype(np.int32), t[:, 1].astype(np.int32), t[:, 2].astype(np.int32)
    return [v, r - v, b - v]
def delta(x):
    x = np.asarray(x, dtype=np.int32); d = np.empty_like(x); d[0] = x[0]; d[1:] = x[1:] - x[:-1]; return (d & 255).astype(np.uint8).tobytes()
entete, corps = [], []
for k in res:
    L = lots[k]; val = np.maximum(res[k], 0); e = groupes[L['groupe']]['lampes']
    ciel = np.round(np.sqrt(np.minimum(val[:, :3] / CIEL_MAX, 1)) * 255).astype(np.uint8); lampe = np.round(np.sqrt(np.minimum(val[:, 3:] / e, 1)) * 255).astype(np.uint8)
    gris = L['groupe'] == 0
    plans = ([np.round(np.sqrt(np.minimum(val[:, :3].mean(1) / CIEL_MAX, 1)) * 255).astype(np.int32)] if gris else plan(ciel)) + plan(lampe)
    entete.append({'nom': L['nom'], 'n': L['nv'], 'gris': gris}); corps += [delta(x) for x in plans]
h = json.dumps({'cielMax': CIEL_MAX, 'groupes': groupes, 'lots': entete}, separators=(',', ':')).encode()
donnees = struct.pack('<I', len(h)) + h + b''.join(corps)
z = gzip.compress(donnees, 9, mtime=0)
open(sortie, 'wb').write(z)
print(len(donnees) // 1024, 'Ko bruts,', len(z) // 1024, 'Ko compressés')
