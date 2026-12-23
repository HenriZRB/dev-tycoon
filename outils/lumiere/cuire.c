// Calcule la lumière indirecte de chaque sommet du décor par lancer de rayons.
// cuire scene.bin lumiere.f32 [qualité] [choix] : « choix » contient un octet 0 ou 1 par lot, 1 pour le calculer.
// Sortie, par lot à éclairer : ciel direct, lampes directes, ciel rebondi, lampes rebondies, puis validité.
#include <math.h>
#include <pthread.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

typedef struct { float x, y, z; } V;
static inline V v(float x, float y, float z) { V r = { x, y, z }; return r; }
static inline V add(V a, V b) { return v(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V sub(V a, V b) { return v(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline V mul(V a, float k) { return v(a.x * k, a.y * k, a.z * k); }
static inline V mulv(V a, V b) { return v(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static inline V borner(V a, float m) { float x = fmaxf(a.x, fmaxf(a.y, a.z)); return x > m ? mul(a, m / x) : a; }
static inline V norm(V a) { float l = sqrtf(dot(a, a)); return l > 1e-12f ? mul(a, 1 / l) : v(0, 1, 0); }

enum { CUIRE = 1, EMISSIF = 2, DOUBLE = 8, AJOURE = 16 };
typedef struct { int id, drapeaux, groupe, nv, nt; float albedo[3], emission; V *p, *n, *c; uint32_t *i; V *ciel, *lampe, *ciel2, *lampe2; uint8_t *valide; } Lot;
typedef struct { V a, e1, e2; } Tri;
typedef struct { V couleur, normale; int drapeaux; } Info;
typedef struct { float min[3], max[3]; int gauche, nombre; } Noeud; // nombre > 0 : feuille

static Lot *lots; static int nlots;
static Tri *tris; static Info *infos; static int ntris;
static Noeud *noeuds; static int nnoeuds;

typedef struct { V a, e1, e2, n, L; float aire, poids; } Lampe;
static Lampe *lampes[8]; static int nlampes[8]; static float *cumul[8];

static inline uint32_t suivant(uint64_t *s) { *s = *s * 6364136223846793005ULL + 1442695040888963407ULL; uint32_t x = (uint32_t)(((*s >> 18u) ^ *s) >> 27u); int r = (int)(*s >> 59u); return (x >> r) | (x << ((-r) & 31)); }
static inline float alea(uint64_t *s) { return (suivant(s) >> 8) * (1.0f / 16777216.0f); }

/* Arbre de boîtes, découpe par surface */
static int *ordre; static V *centres; static V *bmin, *bmax;
static void englober(Noeud *n, int d, int k) {
  for (int a = 0; a < 3; a++) { n->min[a] = 1e30f; n->max[a] = -1e30f; }
  for (int i = d; i < d + k; i++) { V lo = bmin[ordre[i]], hi = bmax[ordre[i]]; float l[3] = { lo.x, lo.y, lo.z }, h[3] = { hi.x, hi.y, hi.z }; for (int a = 0; a < 3; a++) { if (l[a] < n->min[a]) n->min[a] = l[a]; if (h[a] > n->max[a]) n->max[a] = h[a]; } }
}
static float aire(const float *lo, const float *hi) { float x = hi[0] - lo[0], y = hi[1] - lo[1], z = hi[2] - lo[2]; return x < 0 ? 0 : x * y + y * z + z * x; }
#define CASES 16
static void construire(int id, int d, int k) {
  Noeud *n = &noeuds[id]; englober(n, d, k);
  if (k <= 3) { n->gauche = d; n->nombre = k; return; }
  float cmin[3] = { 1e30f, 1e30f, 1e30f }, cmax[3] = { -1e30f, -1e30f, -1e30f };
  for (int i = d; i < d + k; i++) { float c[3] = { centres[ordre[i]].x, centres[ordre[i]].y, centres[ordre[i]].z }; for (int a = 0; a < 3; a++) { if (c[a] < cmin[a]) cmin[a] = c[a]; if (c[a] > cmax[a]) cmax[a] = c[a]; } }
  float mieux = 1e30f; int axe = -1, coupe = 0;
  for (int a = 0; a < 3; a++) {
    float e = cmax[a] - cmin[a]; if (e < 1e-6f) continue;
    int nb[CASES] = { 0 }; float lo[CASES][3], hi[CASES][3];
    for (int b = 0; b < CASES; b++) for (int j = 0; j < 3; j++) { lo[b][j] = 1e30f; hi[b][j] = -1e30f; }
    for (int i = d; i < d + k; i++) { int t = ordre[i]; float c = a == 0 ? centres[t].x : a == 1 ? centres[t].y : centres[t].z; int b = (int)((c - cmin[a]) / e * CASES); if (b >= CASES) b = CASES - 1; nb[b]++; float l[3] = { bmin[t].x, bmin[t].y, bmin[t].z }, h[3] = { bmax[t].x, bmax[t].y, bmax[t].z }; for (int j = 0; j < 3; j++) { if (l[j] < lo[b][j]) lo[b][j] = l[j]; if (h[j] > hi[b][j]) hi[b][j] = h[j]; } }
    float dA[CASES], gA[CASES]; int dN[CASES], gN[CASES]; float L[3] = { 1e30f, 1e30f, 1e30f }, H[3] = { -1e30f, -1e30f, -1e30f }; int m = 0;
    for (int b = 0; b < CASES; b++) { m += nb[b]; for (int j = 0; j < 3; j++) { if (lo[b][j] < L[j]) L[j] = lo[b][j]; if (hi[b][j] > H[j]) H[j] = hi[b][j]; } gN[b] = m; gA[b] = aire(L, H); }
    m = 0; for (int j = 0; j < 3; j++) { L[j] = 1e30f; H[j] = -1e30f; }
    for (int b = CASES - 1; b >= 0; b--) { m += nb[b]; for (int j = 0; j < 3; j++) { if (lo[b][j] < L[j]) L[j] = lo[b][j]; if (hi[b][j] > H[j]) H[j] = hi[b][j]; } dN[b] = m; dA[b] = aire(L, H); }
    for (int b = 0; b < CASES - 1; b++) { if (!gN[b] || !dN[b + 1]) continue; float cout = gN[b] * gA[b] + dN[b + 1] * dA[b + 1]; if (cout < mieux) { mieux = cout; axe = a; coupe = b; } }
  }
  int m = d;
  if (axe < 0) m = d + k / 2;
  else {
    float e = cmax[axe] - cmin[axe]; int j = d + k - 1; m = d;
    while (m <= j) { int t = ordre[m]; float c = axe == 0 ? centres[t].x : axe == 1 ? centres[t].y : centres[t].z; int b = (int)((c - cmin[axe]) / e * CASES); if (b >= CASES) b = CASES - 1; if (b <= coupe) m++; else { ordre[m] = ordre[j]; ordre[j] = t; j--; } }
    if (m == d || m == d + k) m = d + k / 2;
  }
  int g = nnoeuds; nnoeuds += 2; n->gauche = g; n->nombre = 0;
  construire(g, d, m - d); construire(g + 1, m, d + k - m);
}

static inline float boite(const Noeud *n, const float *o, const float *inv, float tmax) {
  float t0 = 0, t1 = tmax;
  for (int a = 0; a < 3; a++) { float u = (n->min[a] - o[a]) * inv[a], w = (n->max[a] - o[a]) * inv[a]; float lo = u < w ? u : w, hi = u < w ? w : u; t0 = lo > t0 ? lo : t0; t1 = hi < t1 ? hi : t1; }
  return t0 <= t1 ? t0 : 1e30f;
}
/* ombre = 1 : n'importe quel obstacle suffit */
static int tracer(V o, V d, float tmax, int ombre, uint64_t *s, float *tr) {
  float O[3] = { o.x, o.y, o.z }, I[3] = { 1 / (fabsf(d.x) > 1e-9f ? d.x : 1e-9f), 1 / (fabsf(d.y) > 1e-9f ? d.y : 1e-9f), 1 / (fabsf(d.z) > 1e-9f ? d.z : 1e-9f) };
  int pile[64], sp = 0, id = 0, trouve = -1; float t = tmax;
  for (;;) {
    const Noeud *n = &noeuds[id];
    if (n->nombre) {
      for (int i = n->gauche; i < n->gauche + n->nombre; i++) {
        const Tri *T = &tris[i]; V p = cross(d, T->e2); float det = dot(T->e1, p); if (fabsf(det) < 1e-12f) continue; float inv = 1 / det; V q = sub(o, T->a); float u = dot(q, p) * inv; if (u < 0 || u > 1) continue; V r = cross(q, T->e1); float w = dot(d, r) * inv; if (w < 0 || u + w > 1) continue; float k = dot(T->e2, r) * inv;
        if (k > 1e-4f && k < t) { if ((infos[i].drapeaux & AJOURE) && alea(s) < 0.45f) continue; if (ombre) return 1; t = k; trouve = i; }
      }
    } else {
      int g = n->gauche; float a = boite(&noeuds[g], O, I, t), b = boite(&noeuds[g + 1], O, I, t);
      if (a > b) { float x = a; a = b; b = x; if (b < 1e29f) pile[sp++] = g; if (a < 1e29f) { id = g + 1; continue; } }
      else { if (b < 1e29f) pile[sp++] = g + 1; if (a < 1e29f) { id = g; continue; } }
    }
    if (!sp) break; id = pile[--sp];
  }
  *tr = t; return ombre ? 0 : trouve;
}

static inline V cosinus(V n, float u1, float u2) {
  float r = sqrtf(u1), a = 6.2831853f * u2, x = r * cosf(a), y = r * sinf(a), z = sqrtf(fmaxf(0, 1 - u1));
  float s = n.z >= 0 ? 1.0f : -1.0f, k = -1 / (s + n.z), b = n.x * n.y * k; V t = v(1 + s * n.x * n.x * k, s * b, -s * n.x), w = v(b, s + n.y * n.y * k, -n.y);
  return add(add(mul(t, x), mul(w, y)), mul(n, z));
}
static inline V eclairage(int g, V o, V n, const float *cdf, float total, uint64_t *s) {
  int N = nlampes[g]; if (!N || total <= 0) return v(0, 0, 0);
  float x = alea(s) * total; int lo = 0, hi = N - 1; while (lo < hi) { int m = (lo + hi) / 2; if (cdf[m] < x) lo = m + 1; else hi = m; }
  const Lampe *L = &lampes[g][lo]; float pdf = (cdf[lo] - (lo ? cdf[lo - 1] : 0)) / total; if (pdf <= 0) return v(0, 0, 0);
  float a = sqrtf(alea(s)), b = alea(s); V y = add(L->a, add(mul(L->e1, 1 - a), mul(L->e2, a * b)));
  V d = sub(y, o); float d2 = dot(d, d), l = sqrtf(d2); d = mul(d, 1 / l); float c = dot(n, d), cl = -dot(L->n, d); if (c <= 0 || cl <= 0) return v(0, 0, 0);
  float t; if (tracer(o, d, l - 2e-3f, 1, s, &t)) return v(0, 0, 0);
  return mul(L->L, c * cl * L->aire / (3.14159265f * fmaxf(d2, 2e-3f) * pdf));
}
typedef struct { V a, e1, e2, n; float aire; } Portail;
static Portail *portails[8]; static int nportails[8];
static inline V ciel(V d);
/* Jour entrant par une vitre ou une porte : ciel, ou façade d'en face éclairée. */
static inline V jourParPortail(int g, V o, V n, uint64_t *s) {
  int N = nportails[g]; float cdf[64], tot = 0;
  for (int i = 0; i < N; i++) { V m = add(portails[g][i].a, mul(add(portails[g][i].e1, portails[g][i].e2), 1 / 3.0f)); V d = sub(m, o); tot += portails[g][i].aire / fmaxf(dot(d, d), 0.25f); cdf[i] = tot; }
  float x = alea(s) * tot; int k = 0; while (k < N - 1 && cdf[k] < x) k++;
  const Portail *P = &portails[g][k]; float pdf = (cdf[k] - (k ? cdf[k - 1] : 0)) / tot;
  float a = sqrtf(alea(s)), b = alea(s); V y = add(P->a, add(mul(P->e1, 1 - a), mul(P->e2, a * b)));
  V d = sub(y, o); float d2 = dot(d, d), l = sqrtf(d2); d = mul(d, 1 / l); float c = dot(n, d), cl = dot(P->n, d); if (c <= 0 || cl <= 0) return v(0, 0, 0);
  float t; if (l > 4e-3f && tracer(o, d, l - 2e-3f, 1, s, &t)) return v(0, 0, 0);
  int h = tracer(add(y, mul(d, 0.02f)), d, 1e9f, 0, s, &t); V L;
  if (h < 0) L = ciel(d);
  else { const Info *I = &infos[h]; if (I->couleur.x < 0 || (dot(I->normale, d) > 0 && !(I->drapeaux & DOUBLE))) return v(0, 0, 0); L = mul(I->couleur, 0.62f); }
  return mul(L, c * cl * P->aire / (3.14159265f * fmaxf(d2, 0.01f) * pdf));
}
static inline V ciel(V d) { return d.y > -0.02f ? v(1, 1, 1) : v(0.3f, 0.3f, 0.3f); }

static int echantillons[8] = { 110, 1000, 260, 220, 220, 1, 1, 1 };
static volatile int prochain = 0; static int *tacheLot, *tacheDebut; static int ntaches;
#define BLOC 256
static void *ouvrier(void *arg) {
  uint64_t s = 1234567ULL + (uint64_t)(intptr_t)arg * 7919ULL;
  float *cdf = malloc(sizeof(float) * 200000);
  for (;;) {
    int k = __sync_fetch_and_add(&prochain, 1); if (k >= ntaches) break;
    Lot *L = &lots[tacheLot[k]]; int g = L->groupe, S = echantillons[g]; int fin = tacheDebut[k] + BLOC; if (fin > L->nv) fin = L->nv;
    for (int i = tacheDebut[k]; i < fin; i++) {
      s = (uint64_t)(tacheLot[k] * 1000003LL + i) * 0x9E3779B97F4A7C15ULL + 99; suivant(&s);
      V n = L->n[i], p = L->p[i]; int deux = L->drapeaux & DOUBLE; V jour = v(0, 0, 0), lampe = v(0, 0, 0), jour1 = v(0, 0, 0), lampe1 = v(0, 0, 0); int dos = 0, vus = 0;
      float r1 = alea(&s), r2 = alea(&s);
      for (int k2 = 0; k2 < S; k2++) {
        V nn = deux && (k2 & 1) ? mul(n, -1) : n; V o = add(p, mul(nn, 1.5e-3f));
        float u1 = fmodf(r1 + k2 * 0.754877666f, 1), u2 = fmodf(r2 + k2 * 0.569840291f, 1); V d = cosinus(nn, u1, u2), thr = v(1, 1, 1);
        for (int b = 0; b < 5; b++) {
          float t; int h = tracer(o, d, 1e9f, 0, &s, &t);
          if (h < 0) { if (!nportails[g]) { if (b) jour = add(jour, mulv(thr, ciel(d))); else jour1 = add(jour1, ciel(d)); } if (!b) vus++; break; }
          const Info *I = &infos[h]; float c = dot(I->normale, d);
          if (c > 0 && !(I->drapeaux & DOUBLE)) { if (!b && t < 4) dos++; break; }
          if (!b) vus++;
          if (I->drapeaux & EMISSIF && I->couleur.x < 0) break;
          V nh = c > 0 ? mul(I->normale, -1) : I->normale; thr = mulv(thr, I->couleur); o = add(add(o, mul(d, t)), mul(nh, 1.5e-3f));
          if (nlampes[g]) lampe = add(lampe, mulv(thr, borner(eclairage(g, o, nh, cumul[g], cumul[g][nlampes[g] - 1], &s), g == 1 ? 1.2f : 2.5f)));
          if (nportails[g]) jour = add(jour, mulv(thr, borner(jourParPortail(g, o, nh, &s), 1.5f)));
          float m = fmaxf(thr.x, fmaxf(thr.y, thr.z)); if (b >= 1) { float q = fminf(0.95f, m); if (alea(&s) > q) break; thr = mul(thr, 1 / q); }
          d = cosinus(nh, alea(&s), alea(&s));
        }
      }
      jour = mul(jour, 1.0f / S); lampe = mul(lampe, 1.0f / S); jour1 = mul(jour1, 1.0f / S);
      // Lumière directe des lampes : on privilégie les proches.
      int N = nlampes[g];
      if (N) {
        float tot = 0; for (int q = 0; q < N; q++) { V d = sub(lampes[g][q].a, p); float w = lampes[g][q].poids / fmaxf(dot(d, d), 0.02f); tot += w; cdf[q] = tot; }
        int M = g == 1 ? 320 : g ? 128 : 48; V e = v(0, 0, 0);
        for (int q = 0; q < M; q++) { V nn = deux && (q & 1) ? mul(n, -1) : n; e = add(e, eclairage(g, add(p, mul(nn, 1.5e-3f)), nn, cdf, tot, &s)); }
        lampe1 = mul(e, 1.0f / M);
      }
      if (nportails[g]) {
        int M = g == 1 ? 480 : 192; V e = v(0, 0, 0);
        for (int q = 0; q < M; q++) { V nn = deux && (q & 1) ? mul(n, -1) : n; e = add(e, jourParPortail(g, add(p, mul(nn, 1.5e-3f)), nn, &s)); }
        jour1 = mul(e, 1.0f / M);
      }
      L->ciel[i] = jour1; L->lampe[i] = lampe1; L->ciel2[i] = jour; L->lampe2[i] = lampe; L->valide[i] = dos < (dos + vus) * 0.45f;
    }
  }
  free(cdf); return NULL;
}

static void lireOuMourir(void *d, size_t t, size_t n, FILE *f) { if (fread(d, t, n, f) != n) { fprintf(stderr, "fichier tronqué\n"); exit(1); } }
int main(int argc, char **argv) {
  FILE *f = fopen(argv[1], "rb"); if (!f) return 1; if (argc > 3) { float k = atof(argv[3]); for (int i = 0; i < 8; i++) echantillons[i] = (int)fmaxf(4, echantillons[i] * k); }
  lireOuMourir(&nlots, 4, 1, f); lots = calloc(nlots, sizeof(Lot));
  for (int i = 0; i < nlots; i++) {
    Lot *L = &lots[i]; lireOuMourir(&L->id, 4, 5, f); lireOuMourir(L->albedo, 4, 4, f);
    L->p = malloc(sizeof(V) * L->nv); L->n = malloc(sizeof(V) * L->nv); L->c = malloc(sizeof(V) * L->nv); L->i = malloc(12 * (size_t)L->nt);
    lireOuMourir(L->p, sizeof(V), L->nv, f); lireOuMourir(L->n, sizeof(V), L->nv, f); lireOuMourir(L->c, sizeof(V), L->nv, f); lireOuMourir(L->i, 12, L->nt, f); ntris += L->nt;
    if (L->drapeaux & CUIRE) { L->ciel = calloc(L->nv, sizeof(V)); L->lampe = calloc(L->nv, sizeof(V)); L->ciel2 = calloc(L->nv, sizeof(V)); L->lampe2 = calloc(L->nv, sizeof(V)); L->valide = malloc(L->nv); }
  }
  int np = 0; lireOuMourir(&np, 4, 1, f);
  for (int i = 0; i < np; i++) {
    float d[10]; lireOuMourir(d, 4, 10, f); int g = (int)d[0]; portails[g] = realloc(portails[g], sizeof(Portail) * (nportails[g] + 1)); Portail *P = &portails[g][nportails[g]++];
    P->a = v(d[1], d[2], d[3]); P->e1 = sub(v(d[4], d[5], d[6]), P->a); P->e2 = sub(v(d[7], d[8], d[9]), P->a); V c = cross(P->e1, P->e2); P->aire = sqrtf(dot(c, c)) * 0.5f; P->n = norm(c);
  }
  for (int g = 0; g < 8; g++) if (nportails[g]) fprintf(stderr, "groupe %d : %d portails\n", g, nportails[g]);
  fclose(f);
  Tri *T = malloc(sizeof(Tri) * ntris); Info *I = malloc(sizeof(Info) * ntris); centres = malloc(sizeof(V) * ntris); bmin = malloc(sizeof(V) * ntris); bmax = malloc(sizeof(V) * ntris); ordre = malloc(4 * (size_t)ntris); int k = 0;
  for (int i = 0; i < nlots; i++) {
    Lot *L = &lots[i];
    for (int t = 0; t < L->nt; t++, k++) {
      uint32_t *q = &L->i[t * 3]; V a = L->p[q[0]], b = L->p[q[1]], c = L->p[q[2]]; T[k].a = a; T[k].e1 = sub(b, a); T[k].e2 = sub(c, a);
      V m = mul(add(add(L->c[q[0]], L->c[q[1]]), L->c[q[2]]), 1 / 3.0f); V g = cross(T[k].e1, T[k].e2); float A = sqrtf(dot(g, g)) * 0.5f; V n = norm(g);
      // La normale suit celle des sommets : certaines formes sont retournées.
      V ns = add(add(L->n[q[0]], L->n[q[1]]), L->n[q[2]]); if (!(L->drapeaux & DOUBLE) && dot(ns, n) < 0) n = mul(n, -1);
      I[k].normale = n; I[k].drapeaux = L->drapeaux;
      if (L->drapeaux & EMISSIF) {
        V E = mul(m, L->emission); float p = (E.x + E.y + E.z) * A;
        if (p > 1e-7f && E.x + E.y + E.z > 0.15f) { int gr = L->groupe; if (nlampes[gr] % 1024 == 0) lampes[gr] = realloc(lampes[gr], sizeof(Lampe) * (nlampes[gr] + 1024)); Lampe *z = &lampes[gr][nlampes[gr]++]; z->a = a; z->e1 = T[k].e1; z->e2 = T[k].e2; z->n = n; z->L = E; z->aire = A; z->poids = p; }
        I[k].couleur = L->emission > 1.5f && L->emission < 3 ? v(0.05f, 0.06f, 0.07f) : v(-1, 0, 0);
      } else { V al = v(m.x * L->albedo[0], m.y * L->albedo[1], m.z * L->albedo[2]); al.x = fminf(al.x, 0.85f); al.y = fminf(al.y, 0.85f); al.z = fminf(al.z, 0.85f); I[k].couleur = al; }
      V lo = v(fminf(a.x, fminf(b.x, c.x)), fminf(a.y, fminf(b.y, c.y)), fminf(a.z, fminf(b.z, c.z))), hi = v(fmaxf(a.x, fmaxf(b.x, c.x)), fmaxf(a.y, fmaxf(b.y, c.y)), fmaxf(a.z, fmaxf(b.z, c.z)));
      bmin[k] = lo; bmax[k] = hi; centres[k] = mul(add(lo, hi), 0.5f); ordre[k] = k;
    }
  }
  for (int g = 0; g < 8; g++) { cumul[g] = malloc(sizeof(float) * (nlampes[g] + 1)); float t = 0; for (int i = 0; i < nlampes[g]; i++) { t += lampes[g][i].poids; cumul[g][i] = t; } if (nlampes[g]) fprintf(stderr, "groupe %d : %d triangles lumineux\n", g, nlampes[g]); }
  noeuds = malloc(sizeof(Noeud) * (2 * (size_t)ntris + 2)); nnoeuds = 1; construire(0, 0, ntris);
  tris = malloc(sizeof(Tri) * ntris); infos = malloc(sizeof(Info) * ntris); for (int i = 0; i < ntris; i++) { tris[i] = T[ordre[i]]; infos[i] = I[ordre[i]]; }
  free(T); free(I);
  char *choix = malloc(nlots); memset(choix, '1', nlots); if (argc > 4) { FILE *c = fopen(argv[4], "rb"); if (c) { if (fread(choix, 1, nlots, c) != (size_t)nlots) memset(choix, '1', nlots); fclose(c); } }
  for (int i = 0; i < nlots; i++) if (lots[i].drapeaux & CUIRE && choix[i] == '1') ntaches += (lots[i].nv + BLOC - 1) / BLOC;
  tacheLot = malloc(4 * (size_t)ntaches); tacheDebut = malloc(4 * (size_t)ntaches); k = 0;
  for (int i = 0; i < nlots; i++) if (lots[i].drapeaux & CUIRE && choix[i] == '1') for (int d = 0; d < lots[i].nv; d += BLOC) { tacheLot[k] = i; tacheDebut[k++] = d; }
  struct timespec t0, t1; clock_gettime(CLOCK_MONOTONIC, &t0);
  pthread_t th[2]; for (intptr_t i = 0; i < 2; i++) pthread_create(&th[i], NULL, ouvrier, (void *)(i + 1));
  while (prochain < ntaches) { struct timespec p = { 8, 0 }; nanosleep(&p, NULL); int q = prochain < ntaches ? prochain : ntaches; clock_gettime(CLOCK_MONOTONIC, &t1); fprintf(stderr, "%d / %d blocs, %ld s\n", q, ntaches, t1.tv_sec - t0.tv_sec); }
  for (int i = 0; i < 2; i++) pthread_join(th[i], NULL);
  clock_gettime(CLOCK_MONOTONIC, &t1); fprintf(stderr, "%d triangles, calcul en %ld s\n", ntris, t1.tv_sec - t0.tv_sec);
  f = fopen(argv[2], "wb"); for (int i = 0; i < nlots; i++) { Lot *L = &lots[i]; if (!(L->drapeaux & CUIRE)) continue; fwrite(L->ciel, sizeof(V), L->nv, f); fwrite(L->lampe, sizeof(V), L->nv, f); fwrite(L->ciel2, sizeof(V), L->nv, f); fwrite(L->lampe2, sizeof(V), L->nv, f); fwrite(L->valide, 1, L->nv, f); } fclose(f); return 0;
}
