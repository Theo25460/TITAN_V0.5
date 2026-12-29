/* Des montagnes creusées par l'eau : loi de puissance du courant, résolue d'un bloc (méthode de Braun et Willett, 2013), et pente limite de la roche.
   gcc -O3 -march=native -shared -fPIC erosion.c -o erosion.so */
#include <stdlib.h>
#include <math.h>
static unsigned g_ = 7; static inline float ha(void) { g_ ^= g_ << 13; g_ ^= g_ >> 17; g_ ^= g_ << 5; return (g_ & 0xffffff) / 16777216.f; }
static const int DX[8] = {1, 1, 0, -1, -1, -1, 0, 1}, DY[8] = {0, 1, 1, 1, 0, -1, -1, -1};
void user(float *h, const float *u, const float *sc, const float *k, const unsigned char *base, float *aire, int n, float pas, float dt, float m, int tours) {
  int N = n * n; int *rec = malloc(N * 4), *deb = malloc((N + 1) * 4), *don = malloc(N * 4), *pile = malloc(N * 4); float *dl = malloc(N * 4);
  for (int t = 0; t < tours; t++) {
    for (int i = 0; i < N; i++) {
      rec[i] = i; dl[i] = pas; if (base[i]) continue; int x = i % n, y = i / n; float best = 0;
      for (int d = 0; d < 8; d++) { int a = x + DX[d], b = y + DY[d]; if (a < 0 || b < 0 || a >= n || b >= n) continue; int j = b * n + a; float l = pas * ((d & 1) ? 1.41421356f : 1.f), s = (h[i] - h[j]) / l; if (s <= 0) continue; s *= .55f + .9f * ha(); if (s > best) { best = s; rec[i] = j; dl[i] = l; }    /* un peu de hasard : sans lui, l'eau suit la grille */ }
    }
    for (int i = 0; i <= N; i++) deb[i] = 0;
    for (int i = 0; i < N; i++) if (rec[i] != i) deb[rec[i] + 1]++;
    for (int i = 0; i < N; i++) deb[i + 1] += deb[i];
    { int *c = malloc(N * 4); for (int i = 0; i < N; i++) c[i] = deb[i]; for (int i = 0; i < N; i++) if (rec[i] != i) don[c[rec[i]]++] = i; free(c); }
    int np = 0; for (int i = 0; i < N; i++) if (rec[i] == i) pile[np++] = i;
    for (int q = 0; q < np; q++) { int i = pile[q]; for (int j = deb[i]; j < deb[i + 1]; j++) pile[np++] = don[j]; }
    for (int i = 0; i < N; i++) aire[i] = pas * pas;
    for (int q = np - 1; q >= 0; q--) { int i = pile[q]; if (rec[i] != i) aire[rec[i]] += aire[i]; }
    for (int q = 0; q < np; q++) {
      int i = pile[q]; if (base[i]) continue; float H = h[i] + dt * u[i];
      if (rec[i] != i) { float F = k[i] * dt * powf(aire[i], m) / dl[i], hr = h[rec[i]]; H = (H + F * hr) / (1.f + F); float lim = hr + sc[i] * dl[i] * (.82f + .36f * ha()); if (H > lim) H = lim; }
      h[i] = H;
    }
  }
  free(rec); free(deb); free(don); free(pile); free(dl);
}
