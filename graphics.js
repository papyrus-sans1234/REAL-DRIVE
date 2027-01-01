
// REAL-DRIVE graphics.js
// Graphics pipeline for the EXISTING REAL-DRIVE project.
// Three.js version: 0.160.0 (matches index.html import map).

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
        resolution: { value: null }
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
            vec2 stepUV = vec2(0.0, strength / max(resolution.y, 1.0));
            vec4 color = texture2D(tDiffuse, vUv) * 0.34;
            color += texture2D(tDiffuse, vUv + stepUV) * 0.22;
            color += texture2D(tDiffuse, vUv - stepUV) * 0.22;
            color += texture2D(tDiffuse, vUv + stepUV * 2.0) * 0.11;
            color += texture2D(tDiffuse, vUv - stepUV * 2.0) * 0.11;
            gl_FragColor = color;
        }
    `
};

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
            float shade = smoothstep(0.25, 0.78, d) * vignette;
            color *= 1.0 - shade;
            gl_FragColor = vec4(color, tex.a);
        }
    `
};

function makeCanvasTexture(THREE, draw, width = 512, height = 512) {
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

function makeAsphaltTexture(THREE) {
    return makeCanvasTexture(THREE, (ctx, w, h) => {
        ctx.fillStyle = '#34383b';
        ctx.fillRect(0, 0, w, h);
        const image = ctx.getImageData(0, 0, w, h);
        for (let i = 0; i < image.data.length; i += 4) {
            const n = Math.random() * 30 - 15;
            image.data[i] = Math.max(0, Math.min(255, 54 + n));
            image.data[i + 1] = Math.max(0, Math.min(255, 58 + n));
            image.data[i + 2] = Math.max(0, Math.min(255, 61 + n));
            image.data[i + 3] = 255;
        }
        ctx.putImageData(image, 0, 0);
        // Fine aggregate flecks and faint tyre-wear streaks.
        for (let i = 0; i < 1700; i++) {
            const x = Math.random() * w, y = Math.random() * h;
            ctx.fillStyle = Math.random() > .5 ? '#72787a55' : '#11171966';
            ctx.fillRect(x, y, Math.random() * 2 + .4, Math.random() * 5 + 1);
        }
        const streak = ctx.createLinearGradient(0, 0, w, 0);
        streak.addColorStop(0, '#ffffff00');
        streak.addColorStop(.5, '#ffffff12');
        streak.addColorStop(1, '#ffffff00');
        ctx.fillStyle = streak;
        ctx.fillRect(0, 0, w, h);
    });
}

function makeRoughnessTexture(THREE) {
    return makeCanvasTexture(THREE, (ctx, w, h) => {
        ctx.fillStyle = '#b8b8b8';
        ctx.fillRect(0, 0, w, h);
        const image = ctx.getImageData(0, 0, w, h);
        for (let i = 0; i < image.data.length; i += 4) {
            const n = 150 + Math.random() * 85;
            image.data[i] = image.data[i + 1] = image.data[i + 2] = n;
            image.data[i + 3] = 255;
        }
        ctx.putImageData(image, 0, 0);
    });
}

function makeEnvironmentTexture(THREE) {
    const texture = makeCanvasTexture(THREE, (ctx, w, h) => {
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#344d70');
        sky.addColorStop(.38, '#91b2c0');
        sky.addColorStop(.56, '#e2d5b5');
        sky.addColorStop(.72, '#7d927c');
        sky.addColorStop(1, '#344d3e');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        // Soft cloud bands to give car paint something to reflect.
        for (let i = 0; i < 28; i++) {
            const y = Math.random() * h * .48;
            const x = Math.random() * w;
            const rw = 25 + Math.random() * 125;
            const rh = 3 + Math.random() * 15;
            const cloud = ctx.createRadialGradient(x, y, 1, x, y, rw);
            cloud.addColorStop(0, 'rgba(255,255,255,.22)');
            cloud.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = cloud;
            ctx.fillRect(x - rw, y - rh, rw * 2, rh * 2);
        }
        const horizon = ctx.createLinearGradient(0, h * .48, 0, h * .76);
        horizon.addColorStop(0, 'rgba(255,238,205,0)');
        horizon.addColorStop(.5, 'rgba(255,238,205,.24)');
        horizon.addColorStop(1, 'rgba(255,238,205,0)');
        ctx.fillStyle = horizon;
        ctx.fillRect(0, h * .45, w, h * .34);
    }, 512, 256);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

function makeGodRayTexture(THREE) {
    return makeCanvasTexture(THREE, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, 'rgba(255,245,215,.45)');
        g.addColorStop(.35, 'rgba(255,245,215,.18)');
        g.addColorStop(1, 'rgba(255,245,215,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        const side = ctx.createLinearGradient(0, 0, w, 0);
        side.addColorStop(0, 'rgba(255,255,255,0)');
        side.addColorStop(.5, 'rgba(255,255,255,.55)');
        side.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalCompositeOperation = 'destination-in';
        ctx.fillStyle = side;
        ctx.fillRect(0, 0, w, h);
    }, 128, 512);
}

function upgradeCarMaterials(THREE, root, roughnessMap) {
    if (!root) return;
    root.traverse(object => {
        if (!object.isMesh || !object.material) return;
        const upgrade = old => {
            if (old.userData && old.userData.realDriveUpgraded) return old;
            // Rubber, tyres and dark trim keep their intentionally matte response.
            if (old.roughness !== undefined && old.roughness > .72) return old;
            const material = old.clone();
            if (material.isMeshPhysicalMaterial) {
                material.clearcoat = material.transparent ? 0.08 : 0.92;
                material.clearcoatRoughness = material.transparent ? .2 : .12;
                material.envMapIntensity = 1.25;
            } else {
                const physical = new THREE.MeshPhysicalMaterial();
                physical.copy(material);
                physical.clearcoat = material.transparent ? .05 : .9;
                physical.clearcoatRoughness = material.transparent ? .2 : .13;
                physical.envMapIntensity = 1.2;
                material.dispose();
                return physical;
            }
            if (!material.transparent && material.roughness < .55) {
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
    const queryQuality = new URLSearchParams(location.search).get('graphics');
    const lowMemory = (navigator.deviceMemory || 4) <= 2;
    const quality = queryQuality || (lowMemory ? 'low' : 'balanced');
    const highQuality = quality === 'high';

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // HDRI-style procedural sky/environment, no external image download.
    const environment = makeEnvironmentTexture(THREE);
    scene.environment = environment;
    scene.environmentIntensity = 0.8;
    scene.background = environment;

    // Volumetric-fog look + distance haze.
    scene.fog = new THREE.FogExp2(0x9aabb0, highQuality ? .00205 : .0025);

    // Roughness, bump and small-scale displacement on the original road mesh.
    const asphalt = makeAsphaltTexture(THREE);
    asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping;
    asphalt.repeat.set(1, 1);
    const roughnessMap = makeRoughnessTexture(THREE);
    roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.repeat.set(1, 1);

    if (road && road.isMesh) {
        const pos = road.geometry.attributes.position;
        const uv = road.geometry.attributes.uv;
        if (uv) {
            for (let i = 0; i < uv.count; i += 2) {
                const v = i / Math.max(2, uv.count - 2) * 45;
                uv.setXY(i, 0, v);
                uv.setXY(i + 1, 1, v);
            }
            uv.needsUpdate = true;
        }
        const roadMaterial = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: asphalt,
            roughness: .9,
            roughnessMap,
            bumpMap: asphalt,
            bumpScale: .045,
            metalness: .08
        });
        road.material = roadMaterial;
        road.material.needsUpdate = true;

        // Very subtle vertex displacement: retain the original track profile.
        if (pos && !road.geometry.userData.realDriveDisplaced) {
            for (let i = 0; i < pos.count; i++) {
                const x = pos.getX(i), z = pos.getZ(i);
                const ripple = (Math.sin(x * 2.7 + z * .9) *
                    Math.cos(z * 2.1 - x * .4)) * .008;
                pos.setY(i, pos.getY(i) + ripple);
            }
            pos.needsUpdate = true;
            road.geometry.computeVertexNormals();
            road.geometry.userData.realDriveDisplaced = true;
        }
    }

    // Paint clearcoat + environment reflections on the currently selected vehicle.
    let currentCar = null;
    function setVehicle(nextCar) {
        currentCar = nextCar;
        upgradeCarMaterials(THREE, currentCar, roughnessMap);
    }
    setVehicle(car);

    // Ambient-occlusion contact shadow beneath the player's car.
    const shadowTexture = makeCanvasTexture(THREE, (ctx, w, h) => {
        const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w * .48);
        g.addColorStop(0, 'rgba(0,0,0,.55)');
        g.addColorStop(.45, 'rgba(0,0,0,.25)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
    });
    const contactShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 5.4),
        new THREE.MeshBasicMaterial({
            map: shadowTexture,
            transparent: true,
            opacity: .62,
            depthWrite: false,
            toneMapped: false
        })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = .028;
    contactShadow.renderOrder = 2;
    scene.add(contactShadow);

    // God-ray shafts around the existing directional sun.
    const rayTexture = makeGodRayTexture(THREE);
    const rayGroup = new THREE.Group();
    const rayMaterial = new THREE.MeshBasicMaterial({
        map: rayTexture,
        color: 0xffedcf,
        transparent: true,
        opacity: highQuality ? .15 : .085,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false
    });
    for (let i = 0; i < 4; i++) {
        const ray = new THREE.Mesh(
            new THREE.PlaneGeometry(15 + i * 8, 100 + i * 18),
            rayMaterial
        );
        ray.position.set((i - 1.5) * 8, 28 + i * 2, -55 - i * 5);
        ray.rotation.z = (i - 1.5) * .12;
        rayGroup.add(ray);
    }
    scene.add(rayGroup);

    // Lightweight tyre-smoke / dust particle system.
    const particleCount = quality === 'low' ? 36 : 72;
    const particlePositions = new Float32Array(particleCount * 3);
    const particleLife = new Float32Array(particleCount);
    const particleSizes = new Float32Array(particleCount);
    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    particleGeometry.setAttribute('aLife', new THREE.BufferAttribute(particleLife, 1));
    const particleMaterial = new THREE.PointsMaterial({
        color: 0xc7c9c5,
        size: .72,
        transparent: true,
        opacity: .38,
        depthWrite: false,
        sizeAttenuation: true
    });
    const particles = new THREE.Points(particleGeometry, particleMaterial);
    particles.frustumCulled = false;
    scene.add(particles);
    let particleCursor = 0;
    const particleVelocities = Array.from({ length: particleCount }, () => new THREE.Vector3());

    function spawnParticle(position, velocity) {
        const i = particleCursor++ % particleCount;
        particlePositions[i * 3] = position.x;
        particlePositions[i * 3 + 1] = position.y;
        particlePositions[i * 3 + 2] = position.z;
        particleLife[i] = 1;
        particleVelocities[i].copy(velocity).multiplyScalar(-.12);
        particleVelocities[i].y += .8 + Math.random() * .7;
        particleGeometry.attributes.position.needsUpdate = true;
        particleGeometry.attributes.aLife.needsUpdate = true;
    }

    // Post-processing: bloom, motion blur and cinematic colour grade.
    const pixelRatio = Math.min(window.devicePixelRatio || 1, highQuality ? 1.5 : 1.15);
    const composer = new EffectComposer(renderer);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(innerWidth, innerHeight);
    composer.addPass(new RenderPass(scene, camera));

    let bokehPass = null;
    if (highQuality) {
        bokehPass = new BokehPass(scene, camera, {
            focus: 24,
            aperture: .000012,
            maxblur: .0035,
            width: Math.max(1, Math.floor(innerWidth * pixelRatio)),
            height: Math.max(1, Math.floor(innerHeight * pixelRatio))
        });
        composer.addPass(bokehPass);
    }

    const motionBlurPass = new ShaderPass(MotionBlurShader);
    motionBlurPass.uniforms.resolution.value.set(innerWidth * pixelRatio, innerHeight * pixelRatio);
    composer.addPass(motionBlurPass);

    const colorGradePass = new ShaderPass(ColorGradeShader);
    composer.addPass(colorGradePass);

    const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(innerWidth * pixelRatio, innerHeight * pixelRatio),
        highQuality ? .42 : .2,
        .55,
        .82
    );
    composer.addPass(bloomPass);

    // Real planar reflection is enabled in the high-quality profile.
    let planarReflection = null;
    if (highQuality && road && road.geometry) {
        planarReflection = new Reflector(road.geometry.clone(), {
            clipBias: .002,
            textureWidth: 384,
            textureHeight: 384,
            color: 0x7c8990
        });
        planarReflection.position.y = .031;
        planarReflection.material.transparent = true;
        planarReflection.material.opacity = .14;
        planarReflection.material.depthWrite = false;
        planarReflection.renderOrder = 1;
        scene.add(planarReflection);
    }

    let speedAmount = 0;
    let disposed = false;

    function update(dt, data = {}) {
        if (disposed) return;
        const activeCar = data.car || currentCar;
        if (activeCar) {
            contactShadow.position.x = activeCar.position.x;
            contactShadow.position.z = activeCar.position.z;
            contactShadow.rotation.z = -activeCar.rotation.y;

            const speed = Math.abs(data.speed || (data.velocity ? data.velocity.length() : 0));
            const handbrake = !!data.handbrake;
            const lateral = data.velocity ? Math.abs(data.velocity.x) + Math.abs(data.velocity.z) : 0;
            speedAmount = THREE.MathUtils.damp(speedAmount, Math.min(1, speed / 58), 3.5, dt);
            motionBlurPass.uniforms.strength.value = speedAmount * (highQuality ? 3.2 : 2.0);

            if ((handbrake && speed > 7) || lateral > 18) {
                const rear = new THREE.Vector3(0, .35, 1.65).applyQuaternion(activeCar.quaternion);
                const spawnAt = activeCar.position.clone().add(rear);
                if (Math.random() < (quality === 'low' ? .22 : .42)) {
                    spawnParticle(spawnAt, data.velocity || new THREE.Vector3());
                }
            }
        }

        for (let i = 0; i < particleCount; i++) {
            if (particleLife[i] <= 0) continue;
            particleLife[i] = Math.max(0, particleLife[i] - dt * .65);
            particlePositions[i * 3] += particleVelocities[i].x * dt;
            particlePositions[i * 3 + 1] += particleVelocities[i].y * dt;
            particlePositions[i * 3 + 2] += particleVelocities[i].z * dt;
            particleVelocities[i].multiplyScalar(1 - dt * .7);
        }
        particleGeometry.attributes.position.needsUpdate = true;
        particleGeometry.attributes.aLife.needsUpdate = true;

        // God rays remain aligned with the sun while following the player's view.
        if (sun && camera) {
            rayGroup.position.copy(camera.position).add(
                sun.position.clone().normalize().multiplyScalar(72)
            );
            rayGroup.quaternion.copy(camera.quaternion);
        }
    }

    function render() {
        if (!disposed) composer.render();
    }

    function resize(width = innerWidth, height = innerHeight) {
        if (disposed) return;
        const ratio = Math.min(window.devicePixelRatio || 1, highQuality ? 1.5 : 1.15);
        composer.setPixelRatio(ratio);
        composer.setSize(width, height);
        renderer.setPixelRatio(ratio);
        renderer.setSize(width, height);
        motionBlurPass.uniforms.resolution.value.set(width * ratio, height * ratio);
        if (bokehPass) {
            bokehPass.uniforms.aspect.value = width / height;
        }
    }

    function dispose() {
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
