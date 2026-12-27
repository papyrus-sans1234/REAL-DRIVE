
import * as THREE from 'three';
import { createCarGarage } from './cars.js';
import { createRace } from './race.js';

// =====================================
// SCENE
// =====================================

const scene = new THREE.Scene();

scene.background = new THREE.Color(0x9db7c8);
scene.fog = new THREE.FogExp2(0x9db7c8, 0.0027);

const camera = new THREE.PerspectiveCamera(
    68,
    innerWidth / innerHeight,
    0.1,
    1600
);

camera.position.set(0, 4.5, 10);

const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance"
});

renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

document.body.appendChild(renderer.domElement);

// =====================================
// LIGHTING
// =====================================

scene.add(
    new THREE.HemisphereLight(
        0xd9ecff,
        0x526044,
        1.65
    )
);

const sun = new THREE.DirectionalLight(0xffedcf, 3);

sun.position.set(-90, 130, 70);
sun.castShadow = true;

sun.shadow.mapSize.set(2048, 2048);

sun.shadow.camera.left = -150;
sun.shadow.camera.right = 150;
sun.shadow.camera.top = 150;
sun.shadow.camera.bottom = -150;

scene.add(sun);

// =====================================
// GROUND
// =====================================

const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1800, 1800),
    new THREE.MeshStandardMaterial({
        color: 0x536b48,
        roughness: 1
    })
);

ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.18;
ground.receiveShadow = true;

scene.add(ground);

// =====================================
// TRACK MATERIALS
// =====================================

const trackMat = new THREE.MeshStandardMaterial({
    color: 0x292d31,
    roughness: 0.92
});

const edgeMat = new THREE.MeshStandardMaterial({
    color: 0xc9c8bd,
    roughness: 0.85
});

const lineMat = new THREE.MeshStandardMaterial({
    color: 0xe9e5d7,
    roughness: 0.8
});

// =====================================
// TRACK CURVE
// =====================================

const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, -110),
    new THREE.Vector3(55, 0, -175),
    new THREE.Vector3(155, 0, -160),
    new THREE.Vector3(220, 0, -80),
    new THREE.Vector3(215, 0, 35),
    new THREE.Vector3(150, 0, 120),
    new THREE.Vector3(35, 0, 145),
    new THREE.Vector3(-65, 0, 90),
    new THREE.Vector3(-75, 0, -15)
], true, 'centripetal');

const N = 420;
const roadW = 17;

const verts = [];
const inds = [];
const uv = [];

for (let i = 0; i <= N; i++) {
    const t = i / N;

    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);

    const side = new THREE.Vector3(
        -tangent.z,
        0,
        tangent.x
    ).normalize();

    for (const s of [-1, 1]) {
        const v = p.clone().addScaledVector(
            side,
            s * roadW / 2
        );

        verts.push(v.x, 0.015, v.z);
        uv.push(0, t * 45);
    }

    if (i < N) {
        const a = i * 2;

        inds.push(
            a, a + 1, a + 2,
            a + 1, a + 3, a + 2
        );
    }
}

const geo = new THREE.BufferGeometry();

geo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(verts, 3)
);

geo.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(uv, 2)
);

geo.setIndex(inds);
geo.computeVertexNormals();

const road = new THREE.Mesh(geo, trackMat);

road.receiveShadow = true;
scene.add(road);

// =====================================
// TRACK RIBBONS
// =====================================

function ribbon(offset, width, material, y = 0.035) {
    const positions = [];
    const indices = [];

    for (let i = 0; i <= N; i++) {
        const p = curve.getPointAt(i / N);
        const t = curve.getTangentAt(i / N);

        const side = new THREE.Vector3(
            -t.z,
            0,
            t.x
        ).normalize();

        for (const s of [-1, 1]) {
            const v = p.clone().addScaledVector(
                side,
                offset + s * width / 2
            );

            positions.push(v.x, y, v.z);
        }

        if (i < N) {
            const a = i * 2;

            indices.push(
                a, a + 1, a + 2,
                a + 1, a + 3, a + 2
            );
        }
    }

    const g = new THREE.BufferGeometry();

    g.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(positions, 3)
    );

    g.setIndex(indices);
    g.computeVertexNormals();

    const mesh = new THREE.Mesh(g, material);

    scene.add(mesh);
}

ribbon(roadW / 2 + 1.1, 2.2, edgeMat);
ribbon(-roadW / 2 - 1.1, 2.2, edgeMat);
ribbon(0, 0.16, lineMat, 0.04);

// =====================================
// ENVIRONMENT
// =====================================

const treeMat = new THREE.MeshStandardMaterial({
    color: 0x294b32,
    roughness: 1
});

const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x594535,
    roughness: 1
});

const hillMat = new THREE.MeshStandardMaterial({
    color: 0x718477,
    roughness: 1
});

for (let i = 0; i < 100; i++) {
    const t = i / 100;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);

    const side = new THREE.Vector3(
        -tan.z,
        0,
        tan.x
    ).normalize();

    for (const sign of [-1, 1]) {
        const q = p.clone().addScaledVector(
            side,
            roadW / 2 + 8 + Math.random() * 23
        );

        const h = 5 + Math.random() * 9;

        const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(
                0.22,
                0.38,
                h * 0.35,
                7
            ),
            trunkMat
        );

        trunk.position.set(
            q.x,
            h * 0.175,
            q.z
        );

        trunk.castShadow = true;
        scene.add(trunk);

        const crown = new THREE.Mesh(
            new THREE.ConeGeometry(
                2.2 + Math.random() * 1.5,
                h * 0.72,
                7
            ),
            treeMat
        );

        crown.position.set(
            q.x,
            h * 0.63,
            q.z
        );

        crown.castShadow = true;
        scene.add(crown);
    }
}

for (let i = 0; i < 28; i++) {
    const a = i / 28 * Math.PI * 2;
    const r = 250 + Math.random() * 90;

    const hill = new THREE.Mesh(
        new THREE.ConeGeometry(
            45 + Math.random() * 55,
            45 + Math.random() * 65,
            6
        ),
        hillMat
    );

    hill.position.set(
        Math.cos(a) * r,
        18,
        Math.sin(a) * r
    );

    hill.rotation.y = Math.random() * 3;

    scene.add(hill);
}

// =====================================
// PLAYER CAR GARAGE
// =====================================

const garage = createCarGarage(scene, THREE);

let currentVehicle = garage.getCurrentCar();

let car = currentVehicle.mesh;
let wheels = currentVehicle.wheels;
let carStats = currentVehicle.data;

// =====================================
// RACE SYSTEM
// =====================================

const race = createRace(
    scene,
    THREE,
    curve,
    roadW
);

let raceTimeScale = 1;

// =====================================
// GARAGE BUTTON
// =====================================

const garageButton = document.createElement('button');

garageButton.textContent = '🚗 CHANGE CAR';

garageButton.style.cssText = `
    position:fixed;
    top:140px;
    right:20px;
    z-index:999999;
    padding:16px 22px;
    border:2px solid white;
    border-radius:10px;
    background:#b51f25;
    color:white;
    font-size:16px;
    font-weight:bold;
    cursor:pointer;
`;

document.body.appendChild(garageButton);

garageButton.addEventListener('click', () => {
    garage.openGarage(vehicle => {
        currentVehicle = vehicle;

        car = vehicle.mesh;
        wheels = vehicle.wheels;
        carStats = vehicle.data;

        resetCar();
    });
});

// =====================================
// PLAYER PHYSICS
// =====================================

let pos = curve.getPointAt(0.02).clone();

let yaw = Math.atan2(
    curve.getTangentAt(0.02).x,
    curve.getTangentAt(0.02).z
);

let velocity = new THREE.Vector3();

let steer = 0;
let throttle = 0;
let brake = 0;
let handbrake = false;

let engineRpm = 900;
let gear = 1;

const keys = {};

// =====================================
// KEYBOARD
// =====================================

addEventListener('keydown', e => {
    keys[e.code] = true;

    if ([
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Space'
    ].includes(e.code)) {
        e.preventDefault();
    }

    if (e.code === 'KeyR') {
        resetCar();
    }
});

addEventListener('keyup', e => {
    keys[e.code] = false;
});

// =====================================
// MOBILE CONTROLS
// =====================================

document.querySelectorAll('#mobile button').forEach(button => {
    const key = button.dataset.key;

    button.addEventListener('pointerdown', e => {
        e.preventDefault();

        keys[key] = true;

        button.setPointerCapture(e.pointerId);
    });

    [
        'pointerup',
        'pointercancel',
        'lostpointercapture'
    ].forEach(eventName => {
        button.addEventListener(eventName, () => {
            keys[key] = false;
        });
    });
});

// =====================================
// RESET CAR
// =====================================

function resetCar() {
    pos = curve.getPointAt(0.02).clone();

    velocity.set(0, 0, 0);

    yaw = Math.atan2(
        curve.getTangentAt(0.02).x,
        curve.getTangentAt(0.02).z
    );

    car.position.copy(pos);
    car.position.y = 0.02;
    car.rotation.set(0, yaw, 0);

    steer = 0;
}

// =====================================
// HUD REFERENCES
// =====================================

const clock = new THREE.Clock();

const speedEl = document.querySelector('#speed');
const gearEl = document.querySelector('#gear');
const rpmEl = document.querySelector('#rpm');

// =====================================
// DRIVING UPDATE
// =====================================

function update(dt) {
    const forward = new THREE.Vector3(
        Math.sin(yaw),
        0,
        Math.cos(yaw)
    );

    const right = new THREE.Vector3(
        forward.z,
        0,
        -forward.x
    );

    const speed = velocity.dot(forward);
    const lateral = velocity.dot(right);

    throttle = (
        keys.KeyW || keys.ArrowUp
    ) ? 1 : 0;

    brake = (
        keys.KeyS || keys.ArrowDown
    ) ? 1 : 0;

    // A = RIGHT
    // D = LEFT

    const steerInput =
        (keys.KeyA ? 1 : 0) +
        (keys.ArrowLeft ? -1 : 0) +
        (keys.KeyD ? -1 : 0) +
        (keys.ArrowRight ? 1 : 0);

    handbrake = !!keys.Space;

    const speedKmh = Math.abs(speed) * 3.6;

    // Selected vehicle steering

    const baseSteering = carStats.steering || 0.58;

    const steerLimit = THREE.MathUtils.lerp(
        baseSteering,
        baseSteering * 0.24,
        Math.min(
            speedKmh / (carStats.topSpeed || 280),
            1
        )
    );

    steer = THREE.MathUtils.damp(
        steer,
        steerInput * steerLimit,
        5.5,
        dt
    );

    // Mass affects acceleration and braking.

    const massFactor =
        1350 / Math.max(
            700,
            carStats.mass || 1350
        );

    // ACCELERATION

    let accel =
        throttle *
        (speed < 0 ? 18 : carStats.acceleration) *
        massFactor
        -
        brake *
        Math.sign(speed || 1) *
        carStats.braking *
        massFactor;

    // DRAG

    accel -= speed * Math.abs(speed) * 0.00095;
    accel -= speed * 0.018;

    // TOP SPEED LIMIT

    const topSpeed =
        (carStats.topSpeed || 280) / 3.6;

    if (
        Math.abs(speed) > topSpeed * 0.92 &&
        throttle
    ) {
        accel -=
            Math.sign(speed || 1) *
            throttle *
            Math.max(
                0,
                Math.abs(speed) - topSpeed * 0.92
            ) *
            2.8;
    }

    // HANDBRAKE

    if (handbrake) {
        accel -=
            Math.sign(speed) *
            Math.min(
                Math.abs(speed) * 2.4,
                8
            );
    }

    velocity.addScaledVector(
        forward,
        accel * dt
    );

    // GRIP

    const grip = handbrake
        ? 1.5
        : (carStats.grip || 9.2);

    const lateralCorrection = THREE.MathUtils.clamp(
        -lateral * grip,
        -Math.max(2, Math.abs(speed) * 1.45),
        Math.max(2, Math.abs(speed) * 1.45)
    );

    velocity.addScaledVector(
        right,
        lateralCorrection * dt
    );

    // STEERING

    const yawRate =
        (speed / 2.62) * Math.tan(steer);

    yaw += yawRate * dt * (
        speed >= 0 ? 1 : -1
    );

    pos.addScaledVector(velocity, dt);

    // OFF-TRACK SLOWDOWN

    let minDist = Infinity;

    for (let i = 0; i < 80; i++) {
        const p = curve.getPointAt(i / 80);
        const distance = p.distanceTo(pos);

        if (distance < minDist) {
            minDist = distance;
        }
    }

    if (minDist > roadW * 0.5) {
        velocity.multiplyScalar(
            Math.max(
                0.985,
                1 - dt * (
                    minDist > roadW ? 1.5 : 0.35
                )
            )
        );
    }

    // CAR TRANSFORM

    car.position.copy(pos);

    car.position.y = 0.02 + Math.min(
        0.12,
        Math.abs(lateral) * 0.008
    );

    car.rotation.y = yaw;

    wheels.forEach(wheel => {
        if (wheel.front) {
            wheel.pivot.rotation.y = steer * 1.55;
        }

        wheel.pivot.rotation.x -=
            speed * dt / 0.43;
    });

    // BODY ROLL

    car.rotation.z = THREE.MathUtils.damp(
        car.rotation.z,
        THREE.MathUtils.clamp(
            -lateral * 0.012,
            -0.12,
            0.12
        ),
        4,
        dt
    );

    car.rotation.x = THREE.MathUtils.damp(
        car.rotation.x,
        THREE.MathUtils.clamp(
            -accel * 0.008,
            -0.08,
            0.08
        ),
        4,
        dt
    );

    // =================================
    // SPEED HUD
    // =================================

    const absSpeed = Math.abs(speed);

    gear = absSpeed < 1
        ? (throttle ? '1' : 'N')
        : Math.min(
            6,
            Math.max(
                1,
                Math.floor(absSpeed / 13) + 1
            )
        );

    engineRpm = 900 + Math.min(
        6200,
        absSpeed * 310 + (throttle ? 900 : 0)
    );

    if (speedEl) {
        speedEl.textContent = String(
            Math.round(absSpeed * 3.6)
        ).padStart(3, '0');
    }

    if (gearEl) {
        gearEl.textContent = gear;
    }

    if (rpmEl) {
        rpmEl.textContent =
            Math.round(engineRpm) + ' RPM';
    }

    const carNameEl = document.querySelector('#car-name');

    if (carNameEl) {
        carNameEl.textContent =
            carStats.name ||
            carStats.title ||
            'CUSTOM CAR';
    }

    // =================================
    // CHASE CAMERA
    // =================================

    const camBack = forward.clone()
        .multiplyScalar(-8.5);

    const desired = pos.clone()
        .add(camBack)
        .add(new THREE.Vector3(0, 4, 0))
        .addScaledVector(right, -steer * 0.65);

    camera.position.lerp(
        desired,
        1 - Math.exp(-3.2 * dt)
    );

    const look = pos.clone()
        .addScaledVector(forward, 5)
        .add(new THREE.Vector3(0, 1.05, 0));

    camera.lookAt(look);
}

// =====================================
// MAIN GAME LOOP
// =====================================

function animate() {
    requestAnimationFrame(animate);

    const realDt = Math.min(
        clock.getDelta(),
        0.035
    );

    // Driving physics uses cinematic time scale.
    update(realDt * raceTimeScale);

    // Race system updates bots, collisions,
    // lap counter and cinematic camera.

    raceTimeScale = race.update(
        realDt,
        car,
        camera,
        pos,
        velocity
    );

    renderer.render(scene, camera);
}

animate();

// =====================================
// LOADING SCREEN
// =====================================

setTimeout(() => {
    const loading = document.querySelector('#loading');

    if (loading) {
        loading.style.opacity = 0;

        setTimeout(() => {
            loading.remove();
        }, 750);
    }
}, 700);

// =====================================
// RESIZE
// =====================================

addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;

    camera.updateProjectionMatrix();

    renderer.setSize(
        innerWidth,
        innerHeight
    );

    renderer.setPixelRatio(
        Math.min(devicePixelRatio, 1.65)
    );
});
