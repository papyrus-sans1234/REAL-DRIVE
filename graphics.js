import * as THREE_NS from 'three';
import { EffectComposer } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/BokehPass.js';
import { Reflector } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/objects/Reflector.js';

const MotionBlurShader = {
    uniforms: {
        tDiffuse: { value: null },
        strength: { value: 0 },
        resolution: { value: new THREE_NS.Vector2(1, 1) }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float strength;
        uniform vec2 resolution;
        varying vec2 vUv;
        void main() {
            vec2 offset = vec2(0.0, strength / max(resolution.y, 1.0));
            vec4 c = texture2D(tDiffuse, vUv) * 0.34;
            c += texture2D(tDiffuse, vUv + offset) * 0.22;
            c += texture2D(tDiffuse, vUv - offset) * 0.22;
            c += texture2D(tDiffuse, vUv + offset * 2.0) * 0.11;
            c += texture2D(tDiffuse, vUv - offset * 2.0) * 0.11;
            gl_FragColor = c;
        }
    `
};

const ColorGradeShader = {
    uniforms: {
        tDiffuse: { value: null },
        saturation: { value: 1.06 },
        contrast: { value: 1.035 },
        vignette: { value: 0.18 }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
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
            float luma = dot(tex.rgb, vec3(0.2126, 0.7152, 0.0722));
            vec3 color = mix(vec3(luma), tex.rgb, saturation);
            color = (color - 0.5) * contrast + 0.5;
            float d = distance(vUv, vec2(0.5));
            color *= 1.0 - smoothstep(0.25, 0.78, d) * vignette;
            gl_FragColor = vec4(color, tex.a);
        }
    `
};

function canvasTexture(THREE, draw, width = 256, height = 256) {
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

function makeAsphalt(THREE) {
    return canvasTexture(THREE, (ctx, w, h) => {
        const image = ctx.createImageData(w, h);

        for (let i = 0; i < image.data.length; i += 4) {
            const n = 48 + Math.random() * 18;

            image.data[i] = n;
            image.data[i + 1] = n + 3;
            image.data[i + 2] = n + 5;
            image.data[i + 3] = 255;
        }

        ctx.putImageData(image, 0, 0);
    });
}

function makeRoughness(THREE) {
    return canvasTexture(THREE, (ctx, w, h) => {
        const image = ctx.createImageData(w, h);

        for (let i = 0; i < image.data.length; i += 4) {
            const n = 150 + Math.random() * 85;

            image.data[i] = n;
            image.data[i + 1] = n;
            image.data[i + 2] = n;
            image.data[i + 3] = 255;
        }

        ctx.putImageData(image, 0, 0);
    });
}

function makeEnvironment(THREE) {
    const texture = canvasTexture(THREE, (ctx, w, h) => {
        const sky = ctx.createLinearGradient(0, 0, 0, h);

        sky.addColorStop(0, '#344d70');
        sky.addColorStop(0.4, '#91b2c0');
        sky.addColorStop(0.62, '#d9c9a8');
        sky.addColorStop(1, '#435c4c');

        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        for (let i = 0; i < 18; i++) {
            const x = Math.random() * w;
            const y = Math.random() * h * 0.48;
            const r = 18 + Math.random() * 65;

            const g = ctx.createRadialGradient(x, y, 1, x, y, r);

            g.addColorStop(0, 'rgba(255,255,255,.2)');
            g.addColorStop(1, 'rgba(255,255,255,0)');

            ctx.fillStyle = g;
            ctx.fillRect(x - r, y - r, r * 2, r * 2);
        }
    }, 512, 256);

    texture.mapping = THREE.EquirectangularReflectionMapping;

    return texture;
}

function makeShadowTexture(THREE) {
    return canvasTexture(THREE, (ctx, w, h) => {
        const g = ctx.createRadialGradient(
            w / 2, h / 2, 2,
            w / 2, h / 2, w * 0.48
        );

        g.addColorStop(0, 'rgba(0,0,0,.5)');
        g.addColorStop(0.5, 'rgba(0,0,0,.2)');
        g.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
    });
}

function upgradeCarMaterials(THREE, root, roughnessMap) {
    if (!root || typeof root.traverse !== 'function') return;

    root.traverse(object => {
        if (!object.isMesh || !object.material) return;

        const upgrade = old => {
            if (!old || old.userData?.realDriveUpgraded) {
                return old;
            }

            // Preserve tyres and matte rubber materials.
            if (
                typeof old.roughness === 'number' &&
                old.roughness > 0.72
            ) {
                return old;
            }

            // Construct a new physical material.
            // Never use old.copy() or physical.copy(old).
            const material = new THREE.MeshPhysicalMaterial({
                name: old.name || 'REAL DRIVE PAINT',

                color: old.color
                    ? old.color.clone()
                    : 0xffffff,

                map: old.map || null,
                alphaMap: old.alphaMap || null,

                aoMap: old.aoMap || null,
                aoMapIntensity: old.aoMapIntensity ?? 1,

                emissive: old.emissive
                    ? old.emissive.clone()
                    : 0x000000,

                emissiveMap: old.emissiveMap || null,
                emissiveIntensity: old.emissiveIntensity ?? 1,

                metalness: old.metalness ?? 0.65,
                roughness: old.roughness ?? 0.28,

                transparent: old.transparent ?? false,
                opacity: old.opacity ?? 1,

                alphaTest: old.alphaTest ?? 0,

                side: old.side ?? THREE.FrontSide,

                depthWrite: old.depthWrite ?? true,
                depthTest: old.depthTest ?? true,

                vertexColors: old.vertexColors ?? false,
                flatShading: old.flatShading ?? false,
                wireframe: old.wireframe ?? false,

                blending: old.blending ?? THREE.NormalBlending,

                clearcoat: old.transparent ? 0.04 : 0.9,
                clearcoatRoughness: 0.13,

                envMapIntensity: 1.15
            });

            if (
                !old.transparent &&
                (old.roughness ?? 0.5) < 0.55
            ) {
                material.roughnessMap = roughnessMap;
            }

            material.userData.realDriveUpgraded = true;
            material.needsUpdate = true;

            return material;
        };

        object.material = Array.isArray(object.material)
            ? object.material.map(upgrade)
            : upgrade(object.material);
    });
}

export function createGraphics({
    THREE,
    scene,
    renderer,
    camera,
    road,
    car,
    sun
}) {
    if (!THREE || !scene || !renderer || !camera) {
        throw new Error(
            'REAL-DRIVE graphics: THREE, scene, renderer and camera are required.'
        );
    }

    const params = new URLSearchParams(location.search);
    const requestedQuality = params.get('graphics');

    const lowMemory = (navigator.deviceMemory || 4) <= 2;

    const quality = ['low', 'balanced', 'high'].includes(requestedQuality)
        ? requestedQuality
        : (lowMemory ? 'low' : 'balanced');

    const high = quality === 'high';
    const low = quality === 'low';

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // HDRI-style environment.
    const environment = makeEnvironment(THREE);

    scene.environment = environment;
    scene.background = environment;

    if ('environmentIntensity' in scene) {
        scene.environmentIntensity = 0.75;
    }

    scene.fog = new THREE.FogExp2(
        0x9aabb0,
        high ? 0.002 : 0.0025
    );

    const asphalt = makeAsphalt(THREE);
    const roughnessMap = makeRoughness(THREE);

    // Roughness is a data texture, not a display-color texture.
    roughnessMap.colorSpace = THREE.NoColorSpace;

    for (const texture of [asphalt, roughnessMap]) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(1, 1);
    }

    // Road material.
    if (road?.isMesh && road.geometry) {
        const uv = road.geometry.attributes.uv;

        if (uv) {
            for (let i = 0; i < uv.count; i++) {
                const u = uv.getX(i);
                const v = uv.getY(i);

                uv.setXY(i, u, v * 45);
            }

            uv.needsUpdate = true;
        }

        road.material = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: asphalt,
            roughness: 0.92,
            roughnessMap,
            bumpMap: asphalt,
            bumpScale: 0.025,
            metalness: 0.04
        });

        road.material.needsUpdate = true;
    }

    // Car material upgrades.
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

    // Contact shadow.
    const shadowTexture = makeShadowTexture(THREE);

    const contactShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 5.4),

        new THREE.MeshBasicMaterial({
            map: shadowTexture,
            transparent: true,
            opacity: 0.58,
            depthWrite: false,
            toneMapped: false
        })
    );

    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.028;
    contactShadow.renderOrder = 2;

    scene.add(contactShadow);

    // God-ray approximation.
    const rayTexture = canvasTexture(
        THREE,
        (ctx, w, h) => {
            const g = ctx.createLinearGradient(0, 0, 0, h);

            g.addColorStop(0, 'rgba(255,245,215,.36)');
            g.addColorStop(0.4, 'rgba(255,245,215,.13)');
            g.addColorStop(1, 'rgba(255,245,215,0)');

            ctx.fillStyle = g;
            ctx.fillRect(0, 0, w, h);
        },
        64,
        256
    );

    const rayGroup = new THREE.Group();

    const rayMaterial = new THREE.MeshBasicMaterial({
        map: rayTexture,
        color: 0xffedcf,
        transparent: true,
        opacity: high ? 0.13 : 0.07,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false
    });

    for (let i = 0; i < 3; i++) {
        const ray = new THREE.Mesh(
            new THREE.PlaneGeometry(
                16 + i * 9,
                90 + i * 16
            ),
            rayMaterial
        );

        ray.position.set(
            (i - 1) * 13,
            25 + i * 2,
            -60
        );

        ray.rotation.z = (i - 1) * 0.13;

        rayGroup.add(ray);
    }

    scene.add(rayGroup);

    // Particle system.
    const particleCount = low ? 24 : 48;

    const particlePositions = new Float32Array(
        particleCount * 3
    );

    const particleGeometry = new THREE.BufferGeometry();

    particleGeometry.setAttribute(
        'position',
        new THREE.BufferAttribute(particlePositions, 3)
    );

    const particleMaterial = new THREE.PointsMaterial({
        color: 0xc7c9c5,
        size: 0.55,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        sizeAttenuation: true
    });

    const particles = new THREE.Points(
        particleGeometry,
        particleMaterial
    );

    particles.frustumCulled = false;

    scene.add(particles);

    const particleLife = new Float32Array(particleCount);

    const particleVelocity = Array.from(
        { length: particleCount },
        () => new THREE.Vector3()
    );

    let particleCursor = 0;

    function spawnParticle(position, velocity) {
        const i = particleCursor++ % particleCount;

        particlePositions[i * 3] = position.x;
        particlePositions[i * 3 + 1] = position.y;
        particlePositions[i * 3 + 2] = position.z;

        particleLife[i] = 1;

        particleVelocity[i]
            .copy(velocity || new THREE.Vector3())
            .multiplyScalar(-0.1);

        particleVelocity[i].y +=
            0.45 + Math.random() * 0.45;
    }

    // Post-processing.
    const pixelRatio = Math.min(
        window.devicePixelRatio || 1,
        low ? 0.8 : (high ? 1.35 : 1)
    );

    const composer = new EffectComposer(renderer);

    composer.setPixelRatio(pixelRatio);

    composer.setSize(
        window.innerWidth,
        window.innerHeight
    );

    composer.addPass(
        new RenderPass(scene, camera)
    );

    // Depth of field.
    let bokehPass = null;

    if (high) {
        bokehPass = new BokehPass(
            scene,
            camera,
            {
                focus: 24,
                aperture: 0.00001,
                maxblur: 0.0025,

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

    // Motion blur.
    const motionBlurPass = new ShaderPass(
        MotionBlurShader
    );

    motionBlurPass.uniforms.resolution.value.set(
        innerWidth * pixelRatio,
        innerHeight * pixelRatio
    );

    composer.addPass(motionBlurPass);

    // Color grading.
    const colorGradePass = new ShaderPass(
        ColorGradeShader
    );

    composer.addPass(colorGradePass);

    // Neon bloom.
    const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(
            innerWidth * pixelRatio,
            innerHeight * pixelRatio
        ),

        high ? 0.38 : (low ? 0.12 : 0.2),
        0.5,
        0.84
    );

    composer.addPass(bloomPass);

    // Planar reflection — high quality only.
    let planarReflection = null;

    if (high && road?.geometry) {
        planarReflection = new Reflector(
            road.geometry.clone(),
            {
                clipBias: 0.002,
                textureWidth: 256,
                textureHeight: 256,
                color: 0x7c8990
            }
        );

        planarReflection.position.y = 0.031;

        planarReflection.material.transparent = true;
        planarReflection.material.opacity = 0.1;
        planarReflection.material.depthWrite = false;

        planarReflection.renderOrder = 1;

        scene.add(planarReflection);
    }

    let speedAmount = 0;
    let disposed = false;

    // Per-frame updates.
    function update(dt, data = {}) {
        if (disposed) return;

        const delta = Math.min(
            Math.max(Number(dt) || 0, 0),
            0.05
        );

        const activeCar = data.car || currentCar;

        if (activeCar?.position) {
            contactShadow.position.x =
                activeCar.position.x;

            contactShadow.position.z =
                activeCar.position.z;

            if (activeCar.rotation) {
                contactShadow.rotation.z =
                    -activeCar.rotation.y;
            }

            const velocity = data.velocity;

            const speed = Math.abs(
                Number(data.speed) ||
                (velocity?.length?.() || 0)
            );

            const handbrake = !!data.handbrake;

            const lateral = velocity
                ? Math.abs(velocity.x) + Math.abs(velocity.z)
                : 0;

            speedAmount = THREE.MathUtils.damp(
                speedAmount,
                Math.min(1, speed / 58),
                3.5,
                delta
            );

            motionBlurPass.uniforms.strength.value =
                speedAmount * (high ? 2.6 : 1.5);

            if (
                (handbrake && speed > 7) ||
                lateral > 18
            ) {
                const rear = new THREE.Vector3(
                    0,
                    0.35,
                    1.65
                );

                rear.applyQuaternion(activeCar.quaternion);

                if (Math.random() < (low ? 0.12 : 0.25)) {
                    spawnParticle(
                        activeCar.position.clone().add(rear),
                        velocity
                    );
                }
            }
        }

        // Update particles.
        for (let i = 0; i < particleCount; i++) {
            if (particleLife[i] <= 0) continue;

            particleLife[i] = Math.max(
                0,
                particleLife[i] - delta * 0.7
            );

            particlePositions[i * 3] +=
                particleVelocity[i].x * delta;

            particlePositions[i * 3 + 1] +=
                particleVelocity[i].y * delta;

            particlePositions[i * 3 + 2] +=
                particleVelocity[i].z * delta;

            particleVelocity[i].multiplyScalar(
                Math.max(0, 1 - delta * 0.7)
            );
        }

        particleGeometry.attributes.position.needsUpdate = true;

        // Move god rays with camera.
        if (sun?.position && camera) {
            rayGroup.position.copy(camera.position);

            rayGroup.position.add(
                sun.position
                    .clone()
                    .normalize()
                    .multiplyScalar(72)
            );

            rayGroup.quaternion.copy(camera.quaternion);
        }
    }

    // Render through the composer.
    function render() {
        if (!disposed) {
            composer.render();
        }
    }

    // Window resize.
    function resize(
        width = window.innerWidth,
        height = window.innerHeight
    ) {
        if (disposed) return;

        const ratio = Math.min(
            window.devicePixelRatio || 1,
            low ? 0.8 : (high ? 1.35 : 1)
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

    // Cleanup.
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

        scene.remove(
            contactShadow,
            rayGroup,
            particles
        );
    }

    return {
        quality,
        setVehicle,
        update,
        render,
        resize,
        dispose
    };
}
