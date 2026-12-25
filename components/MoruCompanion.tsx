"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { MoruClipName } from "@/lib/moru-controller";
import { MORU_CLIPS } from "@/lib/moru-controller";

export interface MoruPosition {
  /** Percentage from left of viewport (0–100) */
  xPct: number;
  /** Percentage from bottom of viewport (0–100) */
  bottomPct: number;
}

interface MoruCompanionProps {
  animation: MoruClipName;
  position: MoruPosition;
  speech: string;
  onAnimationEnd?: (finishedClip: MoruClipName) => void;
  onWalkingChange?: (walking: boolean) => void;
  hidden?: boolean;
}

/** Union of Moru's silhouette across sampled frames of every clip. */
function measureAnimatedBounds(
  root: THREE.Object3D,
  model: THREE.Object3D,
  clips: THREE.AnimationClip[]
) {
  const bounds = new THREE.Box3();
  const vertex = new THREE.Vector3();
  const mixer = new THREE.AnimationMixer(model);
  const framesPerClip = 16;

  for (const clip of clips) {
    mixer.stopAllAction();
    mixer.clipAction(clip).play();

    for (let frame = 0; frame < framesPerClip; frame += 1) {
      mixer.setTime((clip.duration * frame) / framesPerClip);
      root.updateMatrixWorld(true);
      root.traverseVisible((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const { count } = object.geometry.attributes.position;
        const stride = Math.max(1, Math.floor(count / 3000));
        for (let i = 0; i < count; i += stride) {
          object.getVertexPosition(i, vertex).applyMatrix4(object.matrixWorld);
          bounds.expandByPoint(vertex);
        }
      });
    }
  }

  mixer.stopAllAction();
  mixer.uncacheRoot(model);
  return bounds;
}

function frameCamera(camera: THREE.PerspectiveCamera, bounds: THREE.Box3) {
  const margin = 1.06;
  const halfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  // Symmetric, so turning Moru left or right cannot push him out of frame.
  const halfWidth = Math.max(-bounds.min.x, bounds.max.x) * margin;
  const halfHeight = ((bounds.max.y - bounds.min.y) / 2) * margin;
  const centerY = (bounds.max.y + bounds.min.y) / 2;
  const distance =
    bounds.max.z +
    Math.max(halfHeight / halfTan, halfWidth / (halfTan * camera.aspect));

  camera.position.set(0, centerY, distance);
  camera.lookAt(0, centerY, 0);
  camera.updateMatrixWorld();
}

/**
 * Floating, completely transparent 3D Moru companion.
 * - Zero rectangular box/card behind Moru.
 * - Full head-to-feet bounding-box camera framing so Moru is never cut off.
 * - Smoothly glides between safe viewport positions while playing `Walk`.
 * - Speech bubble tracks directly above Moru's head with a small pointer.
 */
export default function MoruCompanion({
  animation,
  position,
  speech,
  onAnimationEnd,
  onWalkingChange,
  hidden = false,
}: MoruCompanionProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const clipsRef = useRef<THREE.AnimationClip[]>([]);
  const currentActionRef = useRef<THREE.AnimationAction | null>(null);
  const playFnRef = useRef<((name: MoruClipName) => void) | null>(null);
  const headBoneRef = useRef<THREE.Object3D | null>(null);
  const onAnimationEndRef = useRef(onAnimationEnd);
  const onWalkingChangeRef = useRef(onWalkingChange);

  const [loaded, setLoaded] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [isWalking, setIsWalking] = useState(false);
  const [displayPos, setDisplayPos] = useState<MoruPosition>(position);
  const [facingRight, setFacingRight] = useState(true);
  const moveTimerRef = useRef<number | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    onAnimationEndRef.current = onAnimationEnd;
  }, [onAnimationEnd]);

  useEffect(() => {
    onWalkingChangeRef.current = onWalkingChange;
  }, [onWalkingChange]);

  // Smoothly move Moru across safe viewport positions using the Walk clip
  useEffect(() => {
    const dx = position.xPct - displayPos.xPct;
    const dy = position.bottomPct - displayPos.bottomPct;
    const dist = Math.hypot(dx, dy);

    if (dist > 4) {
      if (Math.abs(dx) > 1) {
        setFacingRight(dx >= 0);
      }
      setIsWalking(true);
      onWalkingChangeRef.current?.(true);
      playFnRef.current?.("Walk");
      setDisplayPos(position);

      if (moveTimerRef.current) window.clearTimeout(moveTimerRef.current);
      moveTimerRef.current = window.setTimeout(() => {
        setIsWalking(false);
        onWalkingChangeRef.current?.(false);
        playFnRef.current?.(animation === "Walk" ? "Idle" : animation);
      }, 950);
    } else {
      setDisplayPos(position);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [position.xPct, position.bottomPct]);

  // Play requested reaction clip (if not currently walking between spots)
  useEffect(() => {
    if (!isWalking && playFnRef.current && animation) {
      playFnRef.current(animation);
    }
  }, [animation, isWalking]);

  // Turn the model slightly toward walking direction
  useEffect(() => {
    if (modelGroupRef.current) {
      modelGroupRef.current.rotation.y = facingRight ? 0.14 : -0.14;
    }
  }, [facingRight]);

  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    let disposed = false;
    let frameId = 0;
    let renderer: THREE.WebGLRenderer | null = null;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 1.05, 5.6);
    camera.lookAt(0, 0.9, 0);
    let bounds: THREE.Box3 | null = null;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        premultipliedAlpha: false,
        powerPreference: "low-power",
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const fitStage = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (!renderer || !width || !height) return;

      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();

      if (bounds) {
        frameCamera(camera, bounds);
        const ground = new THREE.Vector3(0, 0, 0).project(camera);
        const shadow = shadowRef.current;
        if (shadow) {
          const groundPx = ((ground.y + 1) / 2) * height;
          shadow.style.bottom = `${groundPx - shadow.offsetHeight / 2}px`;
        }
      }
      renderer.render(scene, camera);
    };
    const resizeObserver = new ResizeObserver(fitStage);
    resizeObserver.observe(container);

    const hemi = new THREE.HemisphereLight(0xffffff, 0xe8f6e8, 1.45);
    hemi.position.set(0, 10, 0);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.25);
    keyLight.position.set(3, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd7f7da, 0.55);
    rimLight.position.set(-3, 2, -2);
    scene.add(rimLight);

    const outerGroup = new THREE.Group();
    outerGroup.rotation.y = 0.14;
    modelGroupRef.current = outerGroup;
    scene.add(outerGroup);

    const clock = new THREE.Clock();

    const play = (name: MoruClipName) => {
      const mixer = mixerRef.current;
      const clips = clipsRef.current;
      if (!mixer || clips.length === 0) return;

      const clip = THREE.AnimationClip.findByName(clips, name);
      if (!clip) return;

      const next = mixer.clipAction(clip);
      const spec = MORU_CLIPS[name];
      if (currentActionRef.current === next && spec.loop) return;

      next.reset();
      next.enabled = true;
      next.setEffectiveTimeScale(1);
      next.setEffectiveWeight(1);

      if (spec.loop) {
        next.setLoop(THREE.LoopRepeat, Infinity);
        next.clampWhenFinished = false;
      } else {
        next.setLoop(THREE.LoopOnce, 1);
        next.clampWhenFinished = true;
      }

      next.play();
      if (currentActionRef.current && currentActionRef.current !== next) {
        currentActionRef.current.crossFadeTo(next, 0.3, false);
      }
      currentActionRef.current = next;
    };

    playFnRef.current = play;

    const loader = new GLTFLoader();
    loader.load(
      "/models/Tilly_rigged.glb",
      (gltf) => {
        if (disposed) return;

        const model = gltf.scene;
        const head = model.getObjectByName("head");
        if (head) headBoneRef.current = head;

        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 2.05 / maxDim;

        model.scale.setScalar(scale);
        model.position.set(
          -center.x * scale,
          -box.min.y * scale,
          -center.z * scale
        );

        outerGroup.add(model);

        bounds = measureAnimatedBounds(outerGroup, model, gltf.animations);
        fitStage();

        const mixer = new THREE.AnimationMixer(model);
        mixerRef.current = mixer;
        clipsRef.current = gltf.animations;

        mixer.addEventListener("finished", (e) => {
          const finishedName = e.action.getClip().name as MoruClipName;
          onAnimationEndRef.current?.(finishedName);
          if (finishedName !== "Idle") {
            play("Idle");
          }
        });

        setLoaded(true);
        play(animation || "Idle");
      },
      undefined,
      () => {
        if (disposed) return;
        setWebglError(true);
      }
    );

    const animate = () => {
      if (disposed) return;
      frameId = window.requestAnimationFrame(animate);
      if (document.hidden) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      mixerRef.current?.update(delta);
      renderer?.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      resizeObserver.disconnect();
      window.cancelAnimationFrame(frameId);
      if (moveTimerRef.current) window.clearTimeout(moveTimerRef.current);
      playFnRef.current = null;
      if (mixerRef.current) {
        mixerRef.current.stopAllAction();
        mixerRef.current = null;
      }
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className={`pointer-events-none fixed z-40 flex flex-col items-center transition-[left,bottom] duration-[950ms] ease-[cubic-bezier(0.22,1,0.36,1)] [--moru-half:100px] md:[--moru-half:120px] ${
        hidden ? "invisible" : ""
      }`}
      style={{
        left: `clamp(var(--moru-half), ${displayPos.xPct}%, calc(100% - var(--moru-half)))`,
        bottom: `${displayPos.bottomPct}%`,
        transform: "translateX(-50%)",
      }}
    >
      {/* Contextual Speech Bubble floating right above Moru's head */}
      {speech && (
        <div className="relative mb-[-18px] max-w-[190px] rounded-2xl border border-[#DCE8DD] bg-white px-3.5 py-2 text-center text-xs font-extrabold leading-snug text-[#17231D] shadow-[0_8px_24px_rgba(23,35,29,0.12)] transition-all duration-300">
          <span>{speech}</span>
          <span
            aria-hidden="true"
            className="absolute -bottom-[6px] left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-b border-r border-[#DCE8DD] bg-white"
          />
        </div>
      )}

      {/* Completely transparent 3D stage — zero box, zero border, zero card */}
      <div className="relative flex h-[220px] w-[200px] items-end justify-center md:h-[260px] md:w-[240px]">
        <div
          ref={stageRef}
          className={`flex h-full w-full items-center justify-center ${
            webglError ? "hidden" : "block"
          }`}
          aria-label="Moru 3D companion"
        />

        {/* WebGL fallback image with transparent integration */}
        {webglError && (
          <img
            src="/references/moru-character.png"
            alt="Moru"
            className="h-44 w-44 object-contain drop-shadow-[0_14px_18px_rgba(23,107,69,0.18)]"
          />
        )}

        {/* Natural grounded contact shadow beneath Moru's feet */}
        <div
          ref={shadowRef}
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-3 left-1/2 h-4 w-24 -translate-x-1/2 rounded-full bg-[#17231D]/15 blur-[6px] ${
            loaded || webglError ? "" : "opacity-0"
          }`}
        />
      </div>
    </div>
  );
}
