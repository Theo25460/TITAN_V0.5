/* Une étoffe pendant un geste : des points reliés par des longueurs fixes, un peu de raideur, l'air, et le corps qui la repousse.
   Tout est en mètres et en secondes. Compilé à la demande par etoffe.py. */
#include <math.h>

/* un petit pas de temps. x, xp : places et places d'avant ; C, L, K : paires de points, longueur, raideur de 0 à 1 ;
   but, tenue : la place voulue par le corps et sa force ; p, n, dp : le point du corps le plus proche, sa direction, son déplacement pendant ce pas */
void pas(int nv, double *x, double *xp, int nc, const int *C, const double *L, const double *K,
         const double *but, const double *tenue, const double *p, const double *n, const double *dp, const double *jeu, const double *large,
         double h, double amorti, double air, const double *vent, double frotte, double sol, int tours)
{
    double a = exp(-amorti * h), b = 1 - exp(-air * h);
    for (int i = 0; i < nv; i++) {
        for (int k = 0; k < 3; k++) {
            double v = (x[3 * i + k] - xp[3 * i + k]) / h * a;
            v += (vent[k] - v) * b;
            if (k == 2) v -= 9.81 * h;
            if (v > 7) v = 7;
            if (v < -7) v = -7;
            xp[3 * i + k] = x[3 * i + k];
            x[3 * i + k] += v * h;
        }
    }
    for (int t = 0; t < tours; t++) {
        for (int q = 0; q < nc; q++) {
            int c = (t & 1) ? nc - 1 - q : q;
            int i = C[2 * c], j = C[2 * c + 1];
            double wi = 1 - tenue[i], wj = 1 - tenue[j], w = wi + wj;
            if (w < 1e-6) continue;
            double d[3], l = 0;
            for (int k = 0; k < 3; k++) { d[k] = x[3 * j + k] - x[3 * i + k]; l += d[k] * d[k]; }
            l = sqrt(l) + 1e-12;
            double e = (l - L[c]) / l / w * K[c];
            for (int k = 0; k < 3; k++) { x[3 * i + k] += wi * e * d[k]; x[3 * j + k] -= wj * e * d[k]; }
        }
        for (int i = 0; i < nv; i++) {
            if (tenue[i] > 0)
                for (int k = 0; k < 3; k++) x[3 * i + k] += (but[3 * i + k] - x[3 * i + k]) * (tenue[i] >= 1 ? 1 : tenue[i] * .5);
            if (tenue[i] >= .98) continue;
            {   /* jamais plus loin que ce que la coupe permet : un pan ne se retourne pas sur l'épaule */
                double g[3], r = 0;
                for (int k = 0; k < 3; k++) { g[k] = x[3 * i + k] - but[3 * i + k]; r += g[k] * g[k]; }
                r = sqrt(r);
                if (r > large[i])
                    for (int k = 0; k < 3; k++) x[3 * i + k] -= g[k] * (1 - large[i] / r) * .6;
            }
            double e = 0;
            for (int k = 0; k < 3; k++) e += (x[3 * i + k] - p[3 * i + k]) * n[3 * i + k];
            if (e < jeu[i]) {
                double s = jeu[i] - e, m[3], mn = 0;
                if (s > .05) s = .05;
                for (int k = 0; k < 3; k++) x[3 * i + k] += s * n[3 * i + k];
                for (int k = 0; k < 3; k++) { m[k] = x[3 * i + k] - xp[3 * i + k] - dp[3 * i + k]; mn += m[k] * n[3 * i + k]; }
                for (int k = 0; k < 3; k++) x[3 * i + k] -= (m[k] - mn * n[3 * i + k]) * frotte;
            }
            if (x[3 * i + 2] < sol) x[3 * i + 2] = sol;
        }
    }
}
