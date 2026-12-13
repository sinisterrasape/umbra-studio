import React, { useEffect, useMemo, useState } from "react";
import { continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { AlasMosquito } from "./Animales";

/*
 * Modelos descargados para un vídeo (Sketchfab, etc.): viven en public/modelos/temp/ (fuera de git), se usan
 * y se borran después. Si falta un archivo, el actor se dibuja con su versión por código (Animales.tsx).
 * Cada modelo se gira con `rot` para que mire a +X con el lomo hacia +Y, y se escala a `largo` en X.
 */
export type CfgTemp = {
  archivo: string;
  largo: number;
  rot: [number, number, number];
  nadar?: string;
  atacar?: string;
  /** sin niebla: el agua no lo apaga (se ve con contraste aunque esté lejos) */
  sinNiebla?: boolean;
  /** modelos sin animación de vuelo: se ocultan las alas cuyo nombre encaje y se dibujan alas que baten */
  alas?: { ocultar?: RegExp; pos: [number, number, number]; escala: number };
};

/*
 * rot (XYZ, radianes) medido en su PC el 2026-12-13: la trucha de Sketchfab trae la cabeza en −Z → [0, −π/2, 0];
 * el mosquito ya mira a +X. Conversión: empaquetar el gltf tal cual en .glb (no pasarlo por Blender, que lo descoloca).
 */
export const MODELOS_TEMP: Record<string, CfgTemp> = {
  trucha: { archivo: "trucha.glb", largo: 3.2, rot: [0, -Math.PI / 2, 0], nadar: "Casual_Swim", atacar: "Surge_Swim", sinNiebla: true },
  mosquito: { archivo: "mosquito.glb", largo: 0.45, rot: [0, 0, 0], alas: { ocultar: /wing|ala/i, pos: [0.02, 0.04, 0], escala: 1.1 } },
};

export type ModeloTemp = { escena: THREE.Group; clips: THREE.AnimationClip[]; mixer: THREE.AnimationMixer };
export type ModelosTemp = { listo: boolean; modelos: Record<string, ModeloTemp> };

function normalizar(gltf: THREE.Group, cfg: CfgTemp): THREE.Group {
  const { largo, rot } = cfg;
  const interior = new THREE.Group();
  interior.rotation.set(...rot);
  interior.add(gltf);
  const raiz = new THREE.Group();
  raiz.add(interior);
  raiz.updateMatrixWorld(true);
  const caja = new THREE.Box3().setFromObject(raiz, true);
  const tam = caja.getSize(new THREE.Vector3());
  const esc = largo / Math.max(tam.x, 1e-4);
  interior.scale.setScalar(esc);
  raiz.updateMatrixWorld(true);
  const c = new THREE.Box3().setFromObject(raiz, true).getCenter(new THREE.Vector3());
  interior.position.sub(c);
  raiz.traverse((o) => {
    const m = o as THREE.Mesh;
    if (cfg.alas?.ocultar && cfg.alas.ocultar.test(o.name)) o.visible = false;
    if (m.isMesh) {
      m.castShadow = true;
      m.frustumCulled = false;
      if (cfg.sinNiebla) {
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((x) => ((x as THREE.MeshStandardMaterial).fog = false));
      }
    }
  });
  return raiz;
}

export function useModelosTemp(): ModelosTemp {
  const [estado, setEstado] = useState<ModelosTemp>({ listo: false, modelos: {} });
  const [handle] = useState(() => delayRender("Cargando modelos descargados"));
  useEffect(() => {
    let vivo = true;
    const modelos: Record<string, ModeloTemp> = {};
    Promise.all(
      Object.entries(MODELOS_TEMP).map(async ([tipo, cfg]) => {
        const url = staticFile(`modelos/temp/${cfg.archivo}`);
        const r = await fetch(url, { method: "HEAD" }).catch(() => null);
        if (!r || !r.ok) return;
        const gltf = await new GLTFLoader().loadAsync(url).catch(() => null);
        if (!gltf) return;
        const escena = normalizar(gltf.scene, cfg);
        modelos[tipo] = { escena, clips: gltf.animations, mixer: new THREE.AnimationMixer(gltf.scene) };
      }),
    ).finally(() => {
      if (vivo) setEstado({ listo: true, modelos });
    });
    return () => {
      vivo = false;
    };
  }, []);
  useEffect(() => {
    if (estado.listo) continueRender(handle);
  }, [estado, handle]);
  return estado;
}

/** Pone el modelo en el segundo `t` del clip indicado (determinista) y lo dibuja. */
export const ModeloTempVista: React.FC<{ m: ModeloTemp; cfg: CfgTemp; clip?: string; t: number }> = ({ m, cfg, clip, t }) => {
  const c = useMemo(() => m.clips.find((x) => x.name === clip) ?? m.clips[0], [m, clip]);
  if (c) {
    m.mixer.stopAllAction();
    const a = m.mixer.clipAction(c);
    a.reset();
    a.play();
    a.time = t % c.duration;
    m.mixer.update(0);
  }
  return (
    <>
      <primitive object={m.escena} />
      {cfg.alas ? (
        <group position={cfg.alas.pos}>
          <AlasMosquito t={t} escala={cfg.alas.escala} />
        </group>
      ) : null}
    </>
  );
};
