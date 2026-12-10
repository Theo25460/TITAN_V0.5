// Engine smoke test: the four character styles, a bike with a rider, the phone, captions and the end card.
import { THREE, P, V, kf, loadVoices, captions, endCard, makePhone, shockRing, burst } from "../../engine/kit.mjs";
import { makeCharacter, runPose, idlePose, setFace, makeBike, ridePose, resetPose } from "../../engine/rig.mjs";
export default async function (stage) {
  const { scene, camera } = stage;
  scene.background = new THREE.Color(P.bg1);
  scene.add(new THREE.HemisphereLight(0xbfd8e0, 0x101418, 1.2));
  const key = new THREE.DirectionalLight(0xffffff, 2.5); key.position.set(3, 6, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); scene.add(key);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: 0x1a2129, roughness: 0.9 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const chars = ["block", "athlete", "toon", "armor"].map((s, i) => { const c = makeCharacter(s, { top: [0x2b6cb0, 0x1c242c, 0xc0392b, 0x1e262f][i], hairStyle: i === 2 ? "long" : undefined }); c.root.position.set(-1.8 + i * 1.2, 0, 0); scene.add(c.root); return c; });
  const bike = makeBike(); bike.group.position.set(0, 0, -2.2); bike.group.rotation.y = Math.PI / 2; scene.add(bike.group);
  const rider = makeCharacter("athlete", { top: 0x0f5964 }); bike.group.add(rider.root);
  const phone = await makePhone(["moment", "qg"]); phone.group.position.set(1.6, 1.6, 1.2); phone.group.scale.setScalar(0.7); scene.add(phone.group);
  const ring = shockRing(); scene.add(ring.mesh); const b = burst(80); scene.add(b.points);
  const voices = await loadVoices();
  const cap = captions(stage.ui, voices, [{ key: "v1_n1", at: 0.3 }]);
  const card = endCard(stage.ui, { tagline: "Change les règles du jeu.", ctaLead: "Commence gratuitement", cta: "titan-app.fr" });
  const film = { duration: 6, fps: 30, thumbAt: 1,
    update(t) {
      camera.position.set(Math.sin(t * 0.3) * 1 + 0.2, 1.6, 5.2); camera.lookAt(0, 0.9, -0.4); camera.fov = 52; camera.updateProjectionMatrix();
      chars.forEach((c, i) => { resetPose(c); if (i % 2) runPose(c, t * 1.4, 0.7); else idlePose(c, t); setFace(c, { mouth: (Math.sin(t * 8) + 1) / 2, brow: Math.sin(t * 2), smile: 0.5, blink: t % 2 < 0.1 ? 1 : 0 }); });
      bike.set(t * 6, t * 8); ridePose(rider, bike, { t, effort: 0.6 });
      phone.draw(t < 3 ? "moment" : "qg"); phone.group.rotation.y = -0.4;
      ring.set(t, 0.5, 1, 2.5); b.set(t, 0.5, { origin: V(0, 0.5, 0) });
      cap.update(t, { hidden: t > 4 }); card.update(t, 4.2);
    } };
  return film;
}
