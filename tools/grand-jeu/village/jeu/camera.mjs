// La vue de haut : un point regardé, une hauteur. De près on voit les gens, de loin on relève la tête et la Cime apparaît.
import { Vector3, MathUtils as M } from "../../chapitre-1/lib/three.mjs";
const CLES = [[0, 7.5, 34, 34], [0.35, 21, 46, 36], [0.7, 40, 47, 40], [1, 66, 21.8, 57]];                      // zoom, distance, inclinaison en degrés, ouverture
export class Vue {
  constructor(cam) { this.cam = cam; this.x = 0; this.z = 2; this.zoom = 0.6; this.y = 0.4; this.monte = 0; }
  poser(x, z, zoom, monte = 0) { this.x = x; this.z = z; this.zoom = zoom; this.monte = monte; this.appliquer(); }
  appliquer() {
    const z = M.clamp(this.zoom, 0, 1); let i = 0; while (i < CLES.length - 2 && z > CLES[i + 1][0]) i++; const a = CLES[i], b = CLES[i + 1], t = M.smoothstep(z, a[0], b[0]), [d, p, f] = [1, 2, 3].map((k) => a[k] + (b[k] - a[k]) * t), r = (p * Math.PI) / 180, k = M.smoothstep(z, 0.7, 1), x = this.x * (1 - k) - 0.4 * k, zz = this.z * (1 - k) + 13 * k;
    const c = this.cam; c.position.set(x, this.y + Math.sin(r) * d, zz - Math.cos(r) * d); c.fov = f; c.lookAt(new Vector3(x, this.y, zz)); if (this.monte) c.rotateX(this.monte); c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
}
