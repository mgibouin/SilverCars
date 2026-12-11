// Étalonnage de l'image : un réglage pour l'écran du PC, un autre pour le casque.
//
// En casque, l'image paraissait surexposée et terne : le réglage de l'écran (ACES, exposition 1,05) écrase les
// hautes lumières et désature les couleurs, et l'écran du casque est plus lumineux qu'un moniteur. Le profil VR :
//   - tonemapping « neutral » (Khronos PBR Neutral) : garde la teinte et la saturation des matériaux ;
//   - gain global (aussi sur la vidéo 360° et les écrans, qui ne passent pas par le tonemapping) ;
//   - saturation globale.
// Gain et saturation sont des uniformes partagés injectés dans tous les matériaux (juste avant la conversion
// sRGB) : les changer ne recompile rien. Coût : 3 instructions par pixel, sans passe de post-traitement.
//
// Réglables sans toucher au code (paramètres d'URL, à ajuster dans le casque) :
//   ?vrExposure=0.95  ?vrGain=0.85  ?vrSaturation=1.2  ?vrTone=neutral|aces|agx
//   ?grade=vr  : applique le profil VR sur l'écran du PC (pour comparer).

const THREE = AFRAME.THREE;
const params = new URLSearchParams(location.search);
const num = (name, fallback, min, max) => {
  const v = Number(params.get(name));
  return params.has(name) && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
};
const TONES = { neutral: THREE.NeutralToneMapping, aces: THREE.ACESFilmicToneMapping, agx: THREE.AgXToneMapping };

export const GRADES = {
  desktop: { tone: 'aces', exposure: 1.05, gain: 1, saturation: 1 },
  vr: {
    tone: TONES[params.get('vrTone')] ? params.get('vrTone') : 'neutral',
    exposure: num('vrExposure', 0.95, 0.3, 2),
    gain: num('vrGain', 0.85, 0.3, 1.5),
    saturation: num('vrSaturation', 1.2, 0, 2),
  },
};

const uniforms = { ciGain: { value: 1 }, ciSaturation: { value: 1 } };
const SNIPPET = 'gl_FragColor.rgb = mix(vec3(dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722))), gl_FragColor.rgb, ciSaturation) * ciGain;\n';

function patchMaterial(material) {
  if (!material || material.userData.ciGraded || material.isShaderMaterial) return;
  material.userData.ciGraded = true;
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer);
    if (!shader.fragmentShader.includes('#include <colorspace_fragment>')) return;
    shader.uniforms.ciGain = uniforms.ciGain;
    shader.uniforms.ciSaturation = uniforms.ciSaturation;
    shader.fragmentShader = `uniform float ciGain;\nuniform float ciSaturation;\n${shader.fragmentShader
      .replace('#include <colorspace_fragment>', `${SNIPPET}#include <colorspace_fragment>`)}`;
  };
  // Programme distinct des matériaux non étalonnés (sinon ils partageraient un shader sans ces uniformes).
  const previousKey = material.customProgramCacheKey;
  material.customProgramCacheKey = function () { return `${previousKey.call(this)}|ci-grade`; };
  material.needsUpdate = true;
}

function patchTree(object3D) {
  object3D?.traverse((o) => {
    if (!o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) patchMaterial(m);
  });
}

export function attachGrading({ scene }) {
  const renderer = scene.renderer;
  patchTree(scene.object3D);
  // Tout ce qui arrive ensuite (habitacle GLB, mains, panneaux, sphères 360°) est étalonné aussi.
  scene.addEventListener('object3dset', (e) => patchTree(e.target.object3D));
  scene.addEventListener('model-loaded', (e) => patchTree(e.target.object3D));

  let current = '';
  function apply(name) {
    const g = GRADES[name];
    patchTree(scene.object3D);
    renderer.toneMapping = TONES[g.tone];
    renderer.toneMappingExposure = g.exposure;
    uniforms.ciGain.value = g.gain;
    uniforms.ciSaturation.value = g.saturation;
    current = name;
    document.body.dataset.grade = name;
  }
  const desktopGrade = () => (params.get('grade') === 'vr' ? 'vr' : 'desktop');
  scene.addEventListener('enter-vr', () => { if (scene.is('vr-mode')) apply('vr'); });
  scene.addEventListener('exit-vr', () => apply(desktopGrade()));
  apply(desktopGrade());
  return { apply, get current() { return current; }, uniforms };
}
