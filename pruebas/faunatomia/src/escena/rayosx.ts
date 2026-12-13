import * as THREE from "three";
import { RIG_GLSL, type Rig } from "./rig";

/**
 * Carcasa en rayos X: translúcida, con el borde brillante (Fresnel) y un relleno muy tenue.
 * En las referencias es un corte seco (1 fotograma) con la misma cámara, así que no hace falta interpolar:
 * se cambia el material de la carcasa y los órganos (opacos, colores planos) quedan a la vista.
 */
export function crearMaterialRayosX(color: string, fuerza = 1, rig?: Rig, piel = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(color).multiplyScalar(fuerza) },
      ...(rig ?? {}),
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      ${rig ? RIG_GLSL : ""}
      varying vec3 vNormal;
      varying vec3 vVista;
      void main() {
        ${
          piel
            ? `#include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        vNormal = normalize(normalMatrix * objectNormal);
        #include <begin_vertex>
        #include <skinning_vertex>
        vec3 pos = transformed;`
            : `vNormal = normalize(normalMatrix * normal);
        vec3 pos = position;`
        }
        ${rig ? "vec4 rigW = modelMatrix * vec4(pos, 1.0); rigW.xyz = rig(rigW.xyz); pos = (inverse(modelMatrix) * rigW).xyz;" : ""}
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        vVista = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vVista;
      void main() {
        float f = 1.0 - abs(dot(normalize(vNormal), normalize(vVista)));
        float borde = pow(f, 2.6);
        vec3 c = uColor * (0.26 + 1.05 * borde);
        float a = 0.22 + 0.6 * borde;
        gl_FragColor = vec4(c * a, a);
      }
    `,
  });
}
