
import * as THREE_NS from 'three';

import { EffectComposer } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/BokehPass.js';
import { Reflector } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/objects/Reflector.js';

// ============================================
// REAL-DRIVE GRAPHICS ENGINE
// Three.js 0.160.0
// ============================================

// MOTION BLUR

const MotionBlurShader = {
    uniforms: {
        tDiffuse: { value: null },
        strength: { value: 0 },
        resolution: { value: null }
    },

    vertexShader: `
        varying vec2 vUv;

        void main() {
            vUv = uv;
            gl_Position = projectionMatrix *
                modelViewMatrix *
                vec4(position, 1.0);
        }
    `,

    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float strength;
        uniform vec2 resolution;

        varying vec2 vUv;

        void main() {
            vec2 offset = vec2(
                0.0,
                strength / max(resolution.y, 1.0)
            );

            vec4 color =
                texture2D(tDiffuse, vUv) * 0.34;

            color +=
                texture2D(tDiffuse, vUv + offset) * 0.22;

            color +=
                texture2D(tDiffuse, vUv - offset) * 0.22;

            color +=
                texture2D(tDiffuse, vUv + offset * 2.0) * 0.11;

            color +=
                texture2D(tDiffuse, vUv - offset * 2.0) * 0.11;

            gl_FragColor = color;
        }
    `
};

// COLOR GRADING

const ColorGradeShader = {
    uniforms: {
        tDiffuse: { value: null },
        saturation: { value: 1.06 },
        contrast: { value: 1.035 },
        vignette: { value: 0.22 }
    },

    vertexShader: `
        varying vec2 vUv;

        void main() {
            vUv = uv;
            gl_Position = projectionMatrix *
                modelViewMatrix *
                vec4(position, 1.0);
        }
    `,

    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float saturation;
        uniform float contrast;
        uniform float vignette;

        varying vec2 vUv;

        void main() {
            vec4 tex = texture2D(tDiffuse, vUv);

            float luma = dot(
                tex.rgb,
                vec3(0.2126, 0.7152, 0.0722)
            );

            vec3 color = mix(
                vec3(luma),
                tex.rgb,
                saturation
            );

            color = (color - 0.5) * contrast + 0.5;

            float distanceFromCenter =
                distance(vUv, vec2(0.5));

            float shade = smoothstep(
                0.25,
                0.78,
                distanceFromCenter
            ) * vignette;

            color *= 1.0 - shade;

            gl_FragColor = vec4(color, tex.a);
        }
    `
};

// ============================================
// TEXTURE GENERATORS
// ============================================

function makeCanvasTexture(
    THREE,
    draw,
    width = 512,
    height = 512
) {
    const canvas = document.createElement('canvas');

    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');

    draw(ctx, width, height);

    const texture = new THREE.CanvasTexture(canvas);

    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 2;

    return texture;
}

// ASPHALT TEXTURE

function makeAsphaltTexture(THREE) {
    return makeCanvasTexture(THREE, (ctx, w, h) => {
        ctx.fillStyle = '#34383b';
        ctx.fillRect(0, 0, w, h);

        const image = ctx.getImageData(0, 0, w, h);

        for (let i = 0; i < image.data.length; i += 4) {
            const noise = Math.random() * 30 - 15;

            image.data[i] = 54 + noise;
            image.data[i + 1] = 58 + noise;
            image.data[i + 2] = 61 + noise;
            image.data[i + 3] = 255;
        }

        ctx.putImageData(image, 0, 0);

        for (let i = 0; i < 1700; i++) {
            const x = Math.random() * w;
            const y = Math.random() * h;

            ctx.fillStyle =
                Math.random() > 0.5
                    ? '#72787a55'
                    : '#11171966';

            ctx.fillRect(
                x,
                y,
                Math.random() * 2 + 0.4,
                Math.random() * 5 + 1
            );
        }
    });
}

// ROUGHNESS TEXTURE

function makeRoughnessTexture(THREE) {
    return makeCanvasTexture(THREE, (ctx, w, h) => {
        const image = ctx.createImageData(w, h);

        for (let i = 0; i < image.data.length; i += 4) {
            const value = 150 + Math.random() * 85;

            image.data[i] = value;
            image.data[i + 1] = value;
            image.data[i + 2] = value;
            image.data[i + 3] = 255;
        }

        ctx.putImageData(image, 0, 0);
    });
}

// PROCEDURAL HDRI-STYLE ENVIRONMENT

function makeEnvironmentTexture(THREE) {
    const texture = makeCanvasTexture(
        THREE,
        (ctx, w, h) => {
            const sky = ctx.createLinearGradient(
                0, 0, 0, h
            );

            sky.addColorStop(0, '#344d70');
            sky.addColorStop(0.38, '#91b2c0');
            sky.addColorStop(0.56, '#e2d5b5');
            sky.addColorStop(0.72, '#7d927c');
            sky.addColorStop(1, '#344d3e');

            ctx.fillStyle = sky;
            ctx.fillRect(0, 0, w, h);

            for (let i = 0; i < 28; i++) {
                const x = Math.random() * w;
                const y = Math.random() * h * 0.48;

                const radius = 25 + Math.random() * 125;

                const cloud = ctx.createRadialGradient(
                    x, y, 1,
                    x, y, radius
                );

                cloud.addColorStop(
                    0,
                    'rgba(255,255,255,.22)'
                );

                cloud.addColorStop(
                    1,
                    'rgba(255,255,255,0)'
                );

                ctx.fillStyle = cloud;

                ctx.fillRect(
                    x - radius,
                    y - radius,
                    radius * 2,
                    radius * 2
                );
            }
        },
        512,
        256
    );

    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.colorSpace = THREE.SRGBColorSpace;

    return texture;
}

// GOD RAY TEXTURE

function makeGodRayTexture(THREE) {
    return makeCanvasTexture(
        THREE,
        (ctx, w, h) => {
            const gradient = ctx.createLinearGradient(
                0, 0, 0, h
            );

            gradient.addColorStop(
                0,
                'rgba(255,245,215,.45)'
            );

            gradient.addColorStop(
                0.35,
                'rgba(255,245,215,.18)'
            );

            gradient.addColorStop(
                1,
                'rgba(255,245,215,0)'
            );

            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, w, h);

            const side = ctx.createLinearGradient(
                0, 0, w, 0
            );

            side.addColorStop(
                0,
                'rgba(255,255,255,0)'
            );

            side.addColorStop(
                0.5,
                'rgba(255,255,255,.55)'
            );

            side.addColorStop(
                1,
                'rgba(255,255,255,0)'
            );

            ctx.globalCompositeOperation =
                'destination-in';

            ctx.fillStyle = side;
            ctx.fillRect(0, 0, w, h);
        },
        128,
        512
    );
}

// ============================================
// SAFE CAR MATERIAL UPGRADE
// ============================================

function upgradeCarMaterials(
    THREE,
    root,
    roughnessMap
) {
    if (!root) return;

    root.traverse(object => {
        if (!object.isMesh || !object.material) {
            return;
        }

        function upgrade(old) {
            if (old.userData?.realDriveUpgraded) {
                return old;
            }

            // Preserve matte rubber and dark trim.
            if (
                old.roughness !== undefined &&
                old.roughness > 0.72
            ) {
                return old;
            }

            // IMPORTANT:
            // Do not call MeshPhysicalMaterial.copy().
            // Some source materials contain undefined
            // properties that cause Vector2.copy crashes.

            const material = new THREE.MeshPhysicalMaterial({
                color: old.color
                    ? old.color.clone()
                    : new THREE.Color(0xffffff),

                map: old.map || null,
                alphaMap: old.alphaMap || null,

                aoMap: old.aoMap || null,
                aoMapIntensity: old.aoMapIntensity ?? 1,

                emissive: old.emissive
                    ? old.emissive.clone()
                    : new THREE.Color(0x000000),

                emissiveMap: old.emissiveMap || null,

                emissiveIntensity:
                    old.emissiveIntensity ?? 1,

                metalness: old.metalness ?? 0,
                roughness: old.roughness ?? 0.5,

                transparent: old.transparent ?? false,
                opacity: old.opacity ?? 1,

                alphaTest: old.alphaTest ?? 0,

                side: old.side ?? THREE.FrontSide,

                depthWrite: old.depthWrite ?? true,
                depthTest: old.depthTest ?? true,

                wireframe: old.wireframe ?? false,

                vertexColors: old.vertexColors ?? false,

                flatShading: old.flatShading ?? false,

                fog: old.fog ?? true,

                blending: old.blending ?? THREE.NormalBlending,

                clearcoat: old.transparent ? 0.05 : 0.92,

                clearcoatRoughness: 0.12,

                envMapIntensity: 1.2
            });

            // Preserve texture transforms.
            for (const key of [
                'map',
                'alphaMap',
                'aoMap',
                'emissiveMap'
            ]) {
                const oldTexture = old[key];
                const newTexture = material[key];

                if (oldTexture && newTexture) {
                    newTexture.offset.copy(oldTexture.offset);
                    newTexture.repeat.copy(oldTexture.repeat);
                    newTexture.center.copy(oldTexture.center);

                    newTexture.rotation = oldTexture.rotation;
                    newTexture.wrapS = oldTexture.wrapS;
                    newTexture.wrapT = oldTexture.wrapT;
                }
            }

            if (
                !old.transparent &&
                old.roughness < 0.55
            ) {
                material.roughnessMap = roughnessMap;
            }

            material.name = old.name || 'REAL DRIVE UPGRADED';

            material.userData.realDriveUpgraded = true;

            material.needsUpdate = true;

            return material;
        }

        if (Array.isArray(object.material)) {
            object.material = object.material.map(upgrade);
        } else {
            object.material = upgrade(object.material);
        }
    });
}

// ============================================
// MAIN GRAPHICS CREATOR
// ============================================

export function createGraphics({
    THREE,
    scene,
    renderer,
    camera,
    road,
    car,
    sun
}) {
    const queryQuality =
        new URLSearchParams(location.search).get('graphics');

    const lowMemory =
        (navigator.deviceMemory || 4) <= 2;

    const quality =
        queryQuality ||
        (lowMemory ? 'low' : 'balanced');

    const highQuality = quality === 'high';

    // ========================================
    // RENDERER SETTINGS
    // ========================================

    renderer.outputColorSpace = THREE.SRGBColorSpace;

    renderer.toneMapping = THREE.ACESFilmicToneMapping;

    renderer.toneMappingExposure = 1.16;

    renderer.shadowMap.enabled = true;

    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // ========================================
    // ENVIRONMENT
    // ========================================

    const environment = makeEnvironmentTexture(THREE);

    scene.environment = environment;

    scene.environmentIntensity = 0.8;

    scene.background = environment;

    // ========================================
    // VOLUMETRIC-STYLE FOG
    // ========================================

    scene.fog = new THREE.FogExp2(
        0x9aabb0,
        highQuality ? 0.00205 : 0.0025
    );

    // ========================================
    // ROAD TEXTURES
    // ========================================

    const asphalt = makeAsphaltTexture(THREE);

    asphalt.wrapS = THREE.RepeatWrapping;
    asphalt.wrapT = THREE.RepeatWrapping;

    asphalt.repeat.set(1, 1);

    const roughnessMap = makeRoughnessTexture(THREE);

    roughnessMap.wrapS = THREE.RepeatWrapping;
    roughnessMap.wrapT = THREE.RepeatWrapping;

    roughnessMap.repeat.set(1, 1);

    if (road && road.isMesh) {
        const position = road.geometry.attributes.position;
        const uv = road.geometry.attributes.uv;

        if (uv) {
            for (let i = 0; i < uv.count; i += 2) {
                const v =
                    i / Math.max(2, uv.count - 2) * 45;

                uv.setXY(i, 0, v);

                if (i + 1 < uv.count) {
                    uv.setXY(i + 1, 1, v);
                }
            }

            uv.needsUpdate = true;
        }

        road.material = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: asphalt,
            roughness: 0.9,
            roughnessMap,
            bumpMap: asphalt,
            bumpScale: 0.045,
            metalness: 0.08
        });

        road.material.needsUpdate = true;

        // Subtle surface displacement.

        if (
            position &&
            !road.geometry.userData.realDriveDisplaced
        ) {
            for (let i = 0; i < position.count; i++) {
                const x = position.getX(i);
                const z = position.getZ(i);

                const ripple =
                    Math.sin(x * 2.7 + z * 0.9) *
                    Math.cos(z * 2.1 - x * 0.4) *
                    0.008;

                position.setY(
                    i,
                    position.getY(i) + ripple
                );
            }

            position.needsUpdate = true;

            road.geometry.computeVertexNormals();

            road.geometry.userData.realDriveDisplaced = true;
        }
    }

    // ========================================
    // VEHICLE MATERIALS
    // ========================================

    let currentCar = null;

    function setVehicle(nextCar) {
        if (!nextCar) return;

        currentCar = nextCar;

        upgradeCarMaterials(
            THREE,
            currentCar,
            roughnessMap
        );
    }

    setVehicle(car);

    // ========================================
    // AMBIENT OCCLUSION APPROXIMATION
    // ========================================

    const shadowTexture = makeCanvasTexture(
        THREE,
        (ctx, w, h) => {
            const gradient = ctx.createRadialGradient(
                w / 2,
                h / 2,
                2,
                w / 2,
                h / 2,
                w * 0.48
            );

            gradient.addColorStop(
                0,
                'rgba(0,0,0,.55)'
            );

            gradient.addColorStop(
                0.45,
                'rgba(0,0,0,.25)'
            );

            gradient.addColorStop(
                1,
                'rgba(0,0,0,0)'
            );

            ctx.fillStyle = gradient;

            ctx.fillRect(0, 0, w, h);
        }
    );

    const contactShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 5.4),

        new THREE.MeshBasicMaterial({
            map: shadowTexture,
            transparent: true,
            opacity: 0.62,
            depthWrite: false,
            toneMapped: false
        })
    );

    contactShadow.rotation.x = -Math.PI / 2;

    contactShadow.position.y = 0.028;

    contactShadow.renderOrder = 2;

    scene.add(contactShadow);

    // ========================================
    // GOD RAYS
    // ========================================

    const rayTexture = makeGodRayTexture(THREE);

    const rayGroup = new THREE.Group();

    const rayMaterial = new THREE.MeshBasicMaterial({
        map: rayTexture,
        color: 0xffedcf,
        transparent: true,
        opacity: highQuality ? 0.15 : 0.085,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false
    });

    for (let i = 0; i < 4; i++) {
        const ray = new THREE.Mesh(
            new THREE.PlaneGeometry(
                15 + i * 8,
                100 + i * 18
            ),
            rayMaterial
        );

        ray.position.set(
            (i - 1.5) * 8,
            28 + i * 2,
            -55 - i * 5
        );

        ray.rotation.z = (i - 1.5) * 0.12;

        rayGroup.add(ray);
    }

    scene.add(rayGroup);

    // ========================================
    // PARTICLE SYSTEM
    // ========================================

    const particleCount =
        quality === 'low' ? 36 : 72;

    const particlePositions =
        new Float32Array(particleCount * 3);

    const particleLife =
        new Float32Array(particleCount);

    const particleGeometry =
        new THREE.BufferGeometry();

    particleGeometry.setAttribute(
        'position',
        new THREE.BufferAttribute(
            particlePositions,
            3
        )
    );

    particleGeometry.setAttribute(
        'aLife',
        new THREE.BufferAttribute(
            particleLife,
            1
        )
    );

    const particleMaterial = new THREE.PointsMaterial({
        color: 0xc7c9c5,
        size: 0.72,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        sizeAttenuation: true
    });

    const particles = new THREE.Points(
        particleGeometry,
        particleMaterial
    );

    particles.frustumCulled = false;

    scene.add(particles);

    let particleCursor = 0;

    const particleVelocities =
        Array.from(
            { length: particleCount },
            () => new THREE.Vector3()
        );

    function spawnParticle(position, velocity) {
        const i = particleCursor++ % particleCount;

        particlePositions[i * 3] = position.x;
        particlePositions[i * 3 + 1] = position.y;
        particlePositions[i * 3 + 2] = position.z;

        particleLife[i] = 1;

        particleVelocities[i]
            .copy(velocity)
            .multiplyScalar(-0.12);

        particleVelocities[i].y +=
            0.8 + Math.random() * 0.7;
    }

    // ========================================
    // POST PROCESSING
    // ========================================

    const pixelRatio = Math.min(
        window.devicePixelRatio || 1,
        highQuality ? 1.5 : 1.15
    );

    const composer = new EffectComposer(renderer);

    composer.setPixelRatio(pixelRatio);

    composer.setSize(innerWidth, innerHeight);

    composer.addPass(
        new RenderPass(scene, camera)
    );

    // DEPTH OF FIELD

    let bokehPass = null;

    if (highQuality) {
        bokehPass = new BokehPass(
            scene,
            camera,
            {
                focus: 24,
                aperture: 0.000012,
                maxblur: 0.0035,
                width: Math.max(
                    1,
                    Math.floor(innerWidth * pixelRatio)
                ),
                height: Math.max(
                    1,
                    Math.floor(innerHeight * pixelRatio)
                )
            }
        );

        composer.addPass(bokehPass);
    }

    // MOTION BLUR

    const motionBlurPass = new ShaderPass(
        MotionBlurShader
    );

    motionBlurPass.uniforms.resolution.value.set(
        innerWidth * pixelRatio,
        innerHeight * pixelRatio
    );

    composer.addPass(motionBlurPass);

    // COLOR GRADING

    const colorGradePass = new ShaderPass(
        ColorGradeShader
    );

    composer.addPass(colorGradePass);

    // NEON BLOOM

    const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(
            innerWidth * pixelRatio,
            innerHeight * pixelRatio
        ),
        highQuality ? 0.42 : 0.2,
        0.55,
        0.82
    );

    composer.addPass(bloomPass);

    // ========================================
    // PLANAR REFLECTION
    // ========================================

    let planarReflection = null;

    if (highQuality && road && road.geometry) {
        planarReflection = new Reflector(
            road.geometry.clone(),
            {
                clipBias: 0.002,
                textureWidth: 384,
                textureHeight: 384,
                color: 0x7c8990
            }
        );

        planarReflection.position.y = 0.031;

        planarReflection.material.transparent = true;

        planarReflection.material.opacity = 0.14;

        planarReflection.material.depthWrite = false;

        planarReflection.renderOrder = 1;

        scene.add(planarReflection);
    }

    // ========================================
    // UPDATE
    // ========================================

    let speedAmount = 0;

    let disposed = false;

    function update(dt, data = {}) {
        if (disposed) return;

        const activeCar = data.car || currentCar;

        if (activeCar) {
            contactShadow.position.x =
                activeCar.position.x;

            contactShadow.position.z =
                activeCar.position.z;

            contactShadow.rotation.z =
                -activeCar.rotation.y;

            const speed = Math.abs(
                data.speed ||
                (data.velocity
                    ? data.velocity.length()
                    : 0)
            );

            const handbrake = !!data.handbrake;

            const lateral = data.velocity
                ? Math.abs(data.velocity.x) +
                  Math.abs(data.velocity.z)
                : 0;

            speedAmount = THREE.MathUtils.damp(
                speedAmount,
                Math.min(1, speed / 58),
                3.5,
                dt
            );

            motionBlurPass.uniforms.strength.value =
                speedAmount * (
                    highQuality ? 3.2 : 2.0
                );

            if (
                (handbrake && speed > 7) ||
                lateral > 18
            ) {
                const rear = new THREE.Vector3(
                    0,
                    0.35,
                    1.65
                );

                rear.applyQuaternion(
                    activeCar.quaternion
                );

                const spawnAt =
                    activeCar.position.clone().add(rear);

                if (
                    Math.random() <
                    (quality === 'low' ? 0.22 : 0.42)
                ) {
                    spawnParticle(
                        spawnAt,
                        data.velocity ||
                        new THREE.Vector3()
                    );
                }
            }
        }

        // Particle movement.

        for (let i = 0; i < particleCount; i++) {
            if (particleLife[i] <= 0) continue;

            particleLife[i] = Math.max(
                0,
                particleLife[i] - dt * 0.65
            );

            particlePositions[i * 3] +=
                particleVelocities[i].x * dt;

            particlePositions[i * 3 + 1] +=
                particleVelocities[i].y * dt;

            particlePositions[i * 3 + 2] +=
                particleVelocities[i].z * dt;

            particleVelocities[i].multiplyScalar(
                1 - dt * 0.7
            );
        }

        particleGeometry.attributes.position.needsUpdate = true;

        particleGeometry.attributes.aLife.needsUpdate = true;

        // God rays follow camera direction.

        if (sun && camera) {
            rayGroup.position.copy(camera.position);

            rayGroup.position.add(
                sun.position.clone()
                    .normalize()
                    .multiplyScalar(72)
            );

            rayGroup.quaternion.copy(camera.quaternion);
        }
    }

    // ========================================
    // RENDER
    // ========================================

    function render() {
        if (disposed) return;

        composer.render();
    }

    // ========================================
    // RESIZE
    // ========================================

    function resize(
        width = innerWidth,
        height = innerHeight
    ) {
        if (disposed) return;

        const ratio = Math.min(
            window.devicePixelRatio || 1,
            highQuality ? 1.5 : 1.15
        );

        composer.setPixelRatio(ratio);

        composer.setSize(width, height);

        renderer.setPixelRatio(ratio);

        renderer.setSize(width, height);

        motionBlurPass.uniforms.resolution.value.set(
            width * ratio,
            height * ratio
        );
    }

    // ========================================
    // CLEANUP
    // ========================================

    function dispose() {
        if (disposed) return;

        disposed = true;

        composer.dispose();

        environment.dispose();

        asphalt.dispose();

        roughnessMap.dispose();

        shadowTexture.dispose();

        rayTexture.dispose();

        particleGeometry.dispose();

        particleMaterial.dispose();

        contactShadow.geometry.dispose();

        contactShadow.material.dispose();

        rayMaterial.dispose();

        if (planarReflection) {
            scene.remove(planarReflection);

            planarReflection.geometry.dispose();

            planarReflection.material.dispose();
        }

        scene.remove(contactShadow);

        scene.remove(rayGroup);

        scene.remove(particles);
    }

    // ========================================
    // PUBLIC API
    // ========================================

    return {
        quality,
        setVehicle,
        update,
        render,
        resize,
        dispose
    };
}
