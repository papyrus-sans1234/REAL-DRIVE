import * as THREE from 'three';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9db7c8);
scene.fog = new THREE.FogExp2(0x9db7c8, 0.0027);

const camera = new THREE.PerspectiveCamera(68, innerWidth/innerHeight, 0.1, 1600);
camera.position.set(0, 4.5, 10);

const renderer = new THREE.WebGLRenderer({antialias:true, powerPreference:"high-performance"});
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xd9ecff, 0x526044, 1.65));

const sun = new THREE.DirectionalLight(0xffedcf, 3.0);
sun.position.set(-90,130,70);
sun.castShadow = true;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.camera.left = -150;
sun.shadow.camera.right = 150;
sun.shadow.camera.top = 150;
sun.shadow.camera.bottom = -150;
scene.add(sun);

// GROUND
const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1800,1800),
    new THREE.MeshStandardMaterial({color:0x536b48, roughness:1})
);
ground.rotation.x = -Math.PI/2;
ground.position.y = -0.18;
ground.receiveShadow = true;
scene.add(ground);

// TRACK
const trackMat = new THREE.MeshStandardMaterial({color:0x292d31, roughness:.92});
const edgeMat = new THREE.MeshStandardMaterial({color:0xc9c8bd, roughness:.85});
const lineMat = new THREE.MeshStandardMaterial({color:0xe9e5d7, roughness:.8});

const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0,0,0),
    new THREE.Vector3(0,0,-110),
    new THREE.Vector3(55,0,-175),
    new THREE.Vector3(155,0,-160),
    new THREE.Vector3(220,0,-80),
    new THREE.Vector3(215,0,35),
    new THREE.Vector3(150,0,120),
    new THREE.Vector3(35,0,145),
    new THREE.Vector3(-65,0,90),
    new THREE.Vector3(-75,0,-15)
], true, 'centripetal');

const N = 420;
const roadW = 17;
const verts = [];
const inds = [];
const uv = [];

for(let i=0;i<=N;i++){
    const t = i/N;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const side = new THREE.Vector3(-tangent.z,0,tangent.x).normalize();

    for(const s of [-1,1]){
        const v = p.clone().addScaledVector(side,s*roadW/2);
        verts.push(v.x,0.015,v.z);
        uv.push(0,t*45);
    }

    if(i<N){
        let a = i*2;
        inds.push(a,a+1,a+2,a+1,a+3,a+2);
    }
}

const geo = new THREE.BufferGeometry();
geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
geo.setIndex(inds);
geo.computeVertexNormals();

const road = new THREE.Mesh(geo,trackMat);
road.receiveShadow = true;
scene.add(road);

function ribbon(offset,width,material,y=.035){
    const positions = [];
    const indices = [];

    for(let i=0;i<=N;i++){
        const p = curve.getPointAt(i/N);
        const t = curve.getTangentAt(i/N);
        const side = new THREE.Vector3(-t.z,0,t.x).normalize();

        for(const s of [-1,1]){
            const v = p.clone().addScaledVector(side,offset+s*width/2);
            positions.push(v.x,y,v.z);
        }

        if(i<N){
            let a = i*2;
            indices.push(a,a+1,a+2,a+1,a+3,a+2);
        }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setIndex(indices);
    g.computeVertexNormals();

    const m = new THREE.Mesh(g,material);
    scene.add(m);
}

ribbon(roadW/2+1.1,2.2,edgeMat);
ribbon(-roadW/2-1.1,2.2,edgeMat);
ribbon(0,.16,lineMat,.04);

// ENVIRONMENT
const treeMat = new THREE.MeshStandardMaterial({color:0x294b32,roughness:1});
const trunkMat = new THREE.MeshStandardMaterial({color:0x594535,roughness:1});
const hillMat = new THREE.MeshStandardMaterial({color:0x718477,roughness:1});

for(let i=0;i<100;i++){
    const t = i/100;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const side = new THREE.Vector3(-tan.z,0,tan.x).normalize();

    for(const sign of [-1,1]){
        const q = p.clone().addScaledVector(
            side,
            roadW/2+8+Math.random()*23
        );

        const h = 5+Math.random()*9;

        const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(.22,.38,h*.35,7),
            trunkMat
        );

        trunk.position.set(q.x,h*.175,q.z);
        trunk.castShadow = true;
        scene.add(trunk);

        const crown = new THREE.Mesh(
            new THREE.ConeGeometry(2.2+Math.random()*1.5,h*.72,7),
            treeMat
        );

        crown.position.set(q.x,h*.63,q.z);
        crown.castShadow = true;
        scene.add(crown);
    }
}

for(let i=0;i<28;i++){
    const a = i/28*Math.PI*2;
    const r = 250+Math.random()*90;

    const m = new THREE.Mesh(
        new THREE.ConeGeometry(45+Math.random()*55,45+Math.random()*65,6),
        hillMat
    );

    m.position.set(Math.cos(a)*r,18,Math.sin(a)*r);
    m.rotation.y = Math.random()*3;
    scene.add(m);
}

// CAR
const car = new THREE.Group();
scene.add(car);

const paint = new THREE.MeshStandardMaterial({
    color:0xb51f25,
    metalness:.78,
    roughness:.23
});

const dark = new THREE.MeshStandardMaterial({
    color:0x101820,
    metalness:.45,
    roughness:.3
});

const glass = new THREE.MeshPhysicalMaterial({
    color:0x142631,
    metalness:.35,
    roughness:.12,
    transparent:true,
    opacity:.88
});

const rubber = new THREE.MeshStandardMaterial({
    color:0x111214,
    roughness:.95
});

const alloy = new THREE.MeshStandardMaterial({
    color:0x9ba4a8,
    metalness:.85,
    roughness:.22
});

function box(parent,w,h,d,mat,x,y,z){
    const m = new THREE.Mesh(
        new THREE.BoxGeometry(w,h,d),
        mat
    );

    m.position.set(x,y,z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);

    return m;
}

box(car,2.02,.48,4.35,paint,0,.72,0);
box(car,1.78,.62,2.05,paint,0,1.18,-.18);
box(car,1.57,.55,1.72,glass,0,1.57,-.27);
box(car,1.9,.12,1.15,dark,0,.98,-1.3);
box(car,1.9,.1,.7,dark,0,.98,1.72);

for(const x of [-.73,.73]){
    box(car,.12,.18,.05,dark,x,1.49,.25);
    box(car,.22,.12,.24,paint,x*1.28,1.36,.55);
}

const headMat = new THREE.MeshStandardMaterial({
    color:0xf8f3dc,
    emissive:0xffe4a1,
    emissiveIntensity:1.8
});

const tailMat = new THREE.MeshStandardMaterial({
    color:0xff1b10,
    emissive:0x8b0000,
    emissiveIntensity:1.4
});

for(const x of [-.72,.72]){
    box(car,.42,.16,.05,headMat,x,.78,-2.18);
    box(car,.4,.13,.05,tailMat,x,.78,2.19);
}

const wheels = [];

for(const x of [-1.02,1.02]){
    for(const z of [-1.42,1.42]){
        const pivot = new THREE.Group();
        pivot.position.set(x,.48,z);
        car.add(pivot);

        const tire = new THREE.Mesh(
            new THREE.CylinderGeometry(.43,.43,.28,24),
            rubber
        );

        tire.rotation.z = Math.PI/2;
        tire.castShadow = true;
        pivot.add(tire);

        const rim = new THREE.Mesh(
            new THREE.CylinderGeometry(.25,.25,.295,16),
            alloy
        );

        rim.rotation.z = Math.PI/2;
        pivot.add(rim);

        for(let k=0;k<5;k++){
            const spoke = box(pivot,.04,.42,.045,alloy,0,0,0);
            spoke.rotation.z = k*Math.PI*2/5;
        }

        wheels.push({pivot,front:z<0});
    }
}

// VEHICLE PHYSICS
let pos = curve.getPointAt(.02).clone();
let yaw = Math.atan2(
    curve.getTangentAt(.02).x,
    curve.getTangentAt(.02).z
);

let velocity = new THREE.Vector3();

let steer = 0;
let throttle = 0;
let brake = 0;
let handbrake = false;

let engineRpm = 900;
let gear = 1;

const keys = {};

addEventListener('keydown',e=>{
    keys[e.code] = true;

    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)){
        e.preventDefault();
    }

    if(e.code === 'KeyR') resetCar();
});

addEventListener('keyup',e=>keys[e.code]=false);

document.querySelectorAll('#mobile button').forEach(b=>{
    const k = b.dataset.key;

    b.addEventListener('pointerdown',e=>{
        e.preventDefault();
        keys[k] = true;
        b.setPointerCapture(e.pointerId);
    });

    ['pointerup','pointercancel','lostpointercapture'].forEach(ev=>{
        b.addEventListener(ev,()=>keys[k]=false);
    });
});

function resetCar(){
    pos = curve.getPointAt(.02).clone();
    velocity.set(0,0,0);

    yaw = Math.atan2(
        curve.getTangentAt(.02).x,
        curve.getTangentAt(.02).z
    );
}

const clock = new THREE.Clock();

const speedEl = document.querySelector('#speed');
const gearEl = document.querySelector('#gear');
const rpmEl = document.querySelector('#rpm');

function update(dt){

    const forward = new THREE.Vector3(
        Math.sin(yaw),0,Math.cos(yaw)
    );

    const right = new THREE.Vector3(
        forward.z,0,-forward.x
    );

    const speed = velocity.dot(forward);
    const lateral = velocity.dot(right);

    throttle = (keys.KeyW||keys.ArrowUp)?1:0;
    brake = (keys.KeyS||keys.ArrowDown)?1:0;

    // REVERSED A/D STEERING:
    // A = RIGHT, D = LEFT.
    // Arrow keys retain normal steering.
    const steerInput =
        (keys.KeyA?1:0) +
        (keys.ArrowLeft?-1:0) +
        (keys.KeyD?-1:0) +
        (keys.ArrowRight?1:0);

    handbrake = !!keys.Space;

    const speedKmh = Math.abs(speed)*3.6;

    const steerLimit = THREE.MathUtils.lerp(
        .58,.14,Math.min(speedKmh/190,1)
    );

    steer = THREE.MathUtils.damp(
        steer,
        steerInput*steerLimit,
        5.5,
        dt
    );

    // ACCELERATION AND BRAKING
    let accel =
        throttle*(speed<0?18:10.5) -
        brake*Math.sign(speed||1)*19;

    accel -= speed*Math.abs(speed)*.00095 + speed*.018;

    if(handbrake){
        accel -= Math.sign(speed)*Math.min(Math.abs(speed)*2.4,8);
    }

    velocity.addScaledVector(forward,accel*dt);

    // TIRE GRIP
    const grip = handbrake?1.5:9.2;

    const lateralCorrection = THREE.MathUtils.clamp(
        -lateral*grip,
        -Math.max(2,Math.abs(speed)*1.45),
        Math.max(2,Math.abs(speed)*1.45)
    );

    velocity.addScaledVector(right,lateralCorrection*dt);

    // STEERING PHYSICS
    const yawRate = (speed/2.62)*Math.tan(steer);

    yaw += yawRate*dt*(speed>=0?1:-1);

    pos.addScaledVector(velocity,dt);

    // OFF-TRACK SLOWDOWN
    let minDist = Infinity;

    for(let i=0;i<80;i++){
        const p = curve.getPointAt(i/80);
        const d = p.distanceTo(pos);

        if(d<minDist) minDist=d;
    }

    if(minDist>roadW*.5){
        velocity.multiplyScalar(
            Math.max(.985,1-dt*(minDist>roadW?1.5:.35))
        );
    }

    // CAR MOVEMENT
    car.position.copy(pos);
    car.position.y = .02+Math.min(.12,Math.abs(lateral)*.008);

    car.rotation.y = yaw;

    wheels.forEach(w=>{
        if(w.front) w.pivot.rotation.y = steer*1.55;
        w.pivot.rotation.x -= speed*dt/.43;
    });

    // BODY WEIGHT TRANSFER
    car.rotation.z = THREE.MathUtils.damp(
        car.rotation.z,
        THREE.MathUtils.clamp(-lateral*.012,-.12,.12),
        4,
        dt
    );

    car.rotation.x = THREE.MathUtils.damp(
        car.rotation.x,
        THREE.MathUtils.clamp(-accel*.008,-.08,.08),
        4,
        dt
    );

    // DASHBOARD
    const absSpeed = Math.abs(speed);

    gear = absSpeed<1
        ? (throttle?'1':'N')
        : Math.min(6,Math.max(1,Math.floor(absSpeed/13)+1));

    engineRpm = 900+Math.min(
        6200,
        absSpeed*310+(throttle?900:0)
    );

    speedEl.textContent = String(
        Math.round(absSpeed*3.6)
    ).padStart(3,'0');

    gearEl.textContent = gear;
    rpmEl.textContent = Math.round(engineRpm)+' RPM';

    // CHASE CAMERA
    const camBack = forward.clone().multiplyScalar(-8.5);

    const desired = pos.clone()
        .add(camBack)
        .add(new THREE.Vector3(0,4,0))
        .addScaledVector(right,-steer*.65);

    camera.position.lerp(
        desired,
        1-Math.exp(-3.2*dt)
    );

    const look = pos.clone()
        .addScaledVector(forward,5)
        .add(new THREE.Vector3(0,1.05,0));

    camera.lookAt(look);
}

// GAME LOOP
function animate(){
    requestAnimationFrame(animate);

    const dt = Math.min(clock.getDelta(),.035);

    update(dt);
    renderer.render(scene,camera);
}

animate();

// LOADING SCREEN
setTimeout(()=>{
    const l = document.querySelector('#loading');

    l.style.opacity = 0;

    setTimeout(()=>l.remove(),750);
},700);

// RESIZE
addEventListener('resize',()=>{
    camera.aspect = innerWidth/innerHeight;
    camera.updateProjectionMatrix();

    renderer.setSize(innerWidth,innerHeight);

    renderer.setPixelRatio(
        Math.min(devicePixelRatio,1.65)
    );
});
