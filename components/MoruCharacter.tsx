"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { MoruClipName } from "@/lib/moru-controller";
import { MORU_CLIPS } from "@/lib/moru-controller";

interface MoruCharacterProps {
  animation?: MoruClipName;
  onAnimationEnd?: (finishedClip: MoruClipName) => void;
  onClipsLoaded?: (clipNames: string[]) => void;
  className?: string;
  height?: number;
  showStatusBadge?: boolean;
}

export default function MoruCharacter({
  animation = "Idle",
  onAnimationEnd,
  onClipsLoaded,
  className = "",
  height = 300,
  showStatusBadge = true,
}: MoruCharacterProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const clipsRef = useRef<THREE.AnimationClip[]>([]);
  const currentActionRef = useRef<THREE.AnimationAction | null>(null);
  const currentNameRef = useRef<MoruClipName>("Idle");
  const playFnRef = useRef<((name: MoruClipName) => void) | null>(null);
  const onAnimationEndRef = useRef(onAnimationEnd);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeClip, setActiveClip] = useState<MoruClipName>("Idle");

  useEffect(() => {
    onAnimationEndRef.current = onAnimationEnd;
  }, [onAnimationEnd]);

  // Trigger smooth crossfade whenever `animation` prop changes
  useEffect(() => {
    if (playFnRef.current && animation) {
      playFnRef.current(animation);
    }
  }, [animation]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let frameId = 0;
    let renderer: THREE.WebGLRenderer | null = null;

    const width = container.clientWidth || 320;
    const h = container.clientHeight || height;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(34, width / h, 0.1, 100);
    camera.position.set(0, 1.35, 4.3);

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "low-power",
      });
    } catch {
      setError("WebGL unavailable on this device.");
      setLoading(false);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Friendly bright lighting to match the clean white UI
    const hemi = new THREE.HemisphereLight(0xffffff, 0xe8f6e8, 1.35);
    hemi.position.set(0, 10, 0);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.25);
    keyLight.position.set(3, 5, 4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc9f2cc, 0.55);
    rimLight.position.set(-3, 2, -2);
    scene.add(rimLight);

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
      currentNameRef.current = name;
      setActiveClip(name);
    };

    playFnRef.current = play;

    const loader = new GLTFLoader();
    loader.load(
      "/models/Tilly_rigged.glb",
      (gltf) => {
        if (disposed) return;

        const model = gltf.scene;

        // Auto-frame the model cleanly without modifying rig bones or eyelid/book/pen tracks
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 2.15 / maxDim;
        model.scale.setScalar(scale);
        model.position.set(
          -center.x * scale,
          -box.min.y * scale - 0.88,
          -center.z * scale
        );

        scene.add(model);

        const mixer = new THREE.AnimationMixer(model);
        mixerRef.current = mixer;
        clipsRef.current = gltf.animations;

        onClipsLoaded?.(gltf.animations.map((c) => c.name));

        // Return one-time animations (Hi_Wave, Jump) back to Idle smoothly
        mixer.addEventListener("finished", (e) => {
          const finishedName = e.action.getClip().name as MoruClipName;
          onAnimationEndRef.current?.(finishedName);
          if (finishedName !== "Idle") {
            play("Idle");
          }
        });

        setLoading(false);
        play(animation || "Idle");
      },
      undefined,
      () => {
        if (disposed) return;
        setError("Could not load Tilly_rigged.glb");
        setLoading(false);
      }
    );

    const handleResize = () => {
      if (!container || !renderer || disposed) return;
      const w = container.clientWidth || 320;
      const nextH = container.clientHeight || height;
      camera.aspect = w / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(w, nextH);
    };

    window.addEventListener("resize", handleResize);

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
      window.removeEventListener("resize", handleResize);
      window.cancelAnimationFrame(frameId);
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
  }, [height]);

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden ${className}`}
      style={{ height }}
    >
      {/* WebGL Canvas Container */}
      <div
        ref={containerRef}
        className={`h-full w-full ${error ? "hidden" : "block"}`}
        aria-label="Moru 3D animated mascot"
      />

      {/* Loading overlay */}
      {loading && !error && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-transparent">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-[#E8F6E8] border-t-[#38A943]" />
          <span className="text-xs font-semibold text-[#747E76]">
            Loading Moru...
          </span>
        </div>
      )}

      {/* Honest fallback if WebGL or GLB fails */}
      {error && (
        <div className="flex flex-col items-center justify-center gap-2 p-4 text-center">
          <img
            src="/references/moru-character.png"
            alt="Moru mascot fallback"
            className="h-44 w-44 object-contain"
          />
          <span className="rounded-full bg-[#E8F6E8] px-3 py-1 text-xs font-semibold text-[#176B45]">
            {error}
          </span>
        </div>
      )}

      {/* Subtle active animation badge */}
      {showStatusBadge && !loading && !error && (
        <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full border border-[#E8F6E8] bg-white/90 px-3 py-1 text-[11px] font-bold tracking-wide text-[#176B45] shadow-sm backdrop-blur">
          {activeClip}
        </div>
      )}
    </div>
  );
}
