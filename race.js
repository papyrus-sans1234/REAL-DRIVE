
export function createRace(scene, THREE, curve, roadWidth = 17) {
    const bots = [];
    const trackLength = curve.getLength();

    let elapsed = 0;
    let lap = 1;
    let previousProgress = 0.02;
    let collisionCooldown = 0;
    let cinematicTime = 0;
    let cinematicDuration = 1.5;
    let cinematicTarget = null;

    const totalLaps = 3;

    // -----------------------------
    // RACE HUD
    // -----------------------------

    const hud = document.createElement("div");

    hud.id = "race-hud";

    hud.style.cssText = `
        position:fixed;
        top:18px;
        left:50%;
        transform:translateX(-50%);
        z-index:40;
        color:white;
        font-family:Arial,sans-serif;
        text-align:center;
        pointer-events:none;
        text-shadow:0 2px 8px black;
        letter-spacing:2px;
    `;

    hud.innerHTML = `
        <div id="race-lap"
            style="font-size:19px;font-weight:bold">
            LAP 1 / 3
        </div>
        <div id="race-time"
            style="font-size:14px;margin-top:5px">
            00:00.000
        </div>
        <div id="race-position"
            style="font-size:13px;margin-top:5px;color:#ffd36b">
            POSITION: 1 / 5
        </div>
    `;

    document.body.appendChild(hud);

    // -----------------------------
    // CINEMATIC OVERLAY
    // -----------------------------

    const cinematic = document.createElement("div");

    cinematic.style.cssText = `
        position:fixed;
        inset:0;
        z-index:100;
        pointer-events:none;
        opacity:0;
        transition:opacity .12s;
    `;

    cinematic.innerHTML = `
        <div style="
            position:absolute;
            top:0;
            left:0;
            width:100%;
            height:10%;
            background:black;
        "></div>

        <div style="
            position:absolute;
            bottom:0;
            left:0;
            width:100%;
            height:10%;
            background:black;
        "></div>

        <div id="impact-text" style="
            position:absolute;
            top:43%;
            width:100%;
            text-align:center;
            color:white;
            font:bold 34px Arial;
            letter-spacing:8px;
            text-shadow:0 0 20px white;
        ">IMPACT</div>

        <div id="impact-flash" style="
            position:absolute;
            inset:0;
            background:white;
            opacity:0;
        "></div>
    `;

    document.body.appendChild(cinematic);

    // -----------------------------
    // MATERIALS
    // -----------------------------

    const black = new THREE.MeshStandardMaterial({
        color:0x111111,
        roughness:0.8
    });

    const white = new THREE.MeshStandardMaterial({
        color:0xffffff,
        roughness:0.8
    });

    const red = new THREE.MeshStandardMaterial({
        color:0xd52c28,
        roughness:0.65
    });

    const yellow = new THREE.MeshStandardMaterial({
        color:0xffc52c,
        roughness:0.65
    });

    // -----------------------------
    // START / FINISH LINE
    // -----------------------------

    const startT = 0.02;

    const startPoint = curve.getPointAt(startT);
    const tangent = curve.getTangentAt(startT).normalize();

    const side = new THREE.Vector3(
        -tangent.z,
        0,
        tangent.x
    ).normalize();

    const gate = new THREE.Group();

    gate.position.copy(startPoint);
    gate.rotation.y = Math.atan2(tangent.x, tangent.z);

    // Checkered road strip
    const checker = new THREE.Group();

    const squares = 16;

    for (let i = 0; i < squares; i++) {
        const tile = new THREE.Mesh(
            new THREE.BoxGeometry(
                roadWidth / squares,
                0.045,
                2.2
            ),
            i % 2 === 0 ? white : black
        );

        tile.position.set(
            -roadWidth / 2 +
            roadWidth / squares * (i + 0.5),
            0.055,
            0
        );

        checker.add(tile);
    }

    scene.add(checker);

    checker.position.copy(startPoint);
    checker.position.y = 0.055;
    checker.rotation.y = gate.rotation.y;

    // Gantry pillars
    function makePillar(x) {
        const pillar = new THREE.Mesh(
            new THREE.BoxGeometry(0.7, 7, 0.7),
            black
        );

        pillar.position.set(x, 3.5, 0);
        pillar.castShadow = true;

        gate.add(pillar);
    }

    makePillar(-roadWidth / 2 - 1);
    makePillar(roadWidth / 2 + 1);

    const overhead = new THREE.Mesh(
        new THREE.BoxGeometry(
            roadWidth + 2.7,
            0.8,
            0.9
        ),
        red
    );

    overhead.position.y = 7;
    overhead.castShadow = true;
    gate.add(overhead);

    const sign = document.createElement("div");

    sign.textContent = "START / FINISH";

    sign.style.cssText = `
        position:absolute;
        font:bold 18px Arial;
        color:white;
        letter-spacing:4px;
        white-space:nowrap;
    `;

    const signTexture = new THREE.CanvasTexture(
        (() => {
            const canvas = document.createElement("canvas");
            canvas.width = 512;
            canvas.height = 128;

            const ctx = canvas.getContext("2d");
            ctx.fillStyle = "#b51f25";
            ctx.fillRect(0, 0, 512, 128);

            ctx.fillStyle = "white";
            ctx.font = "bold 42px Arial";
            ctx.textAlign = "center";
            ctx.fillText("START / FINISH", 256, 82);

            return canvas;
        })()
    );

    const signMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(roadWidth + 1, 2),
        new THREE.MeshBasicMaterial({
            map:signTexture,
            side:THREE.DoubleSide
        })
    );

    signMesh.position.set(0, 7, 0.47);
    gate.add(signMesh);

    scene.add(gate);

    // -----------------------------
    // BOT CAR CREATION
    // -----------------------------

    function makeBot(color) {
        const car = new THREE.Group();

        const paint = new THREE.MeshStandardMaterial({
            color,
            metalness:0.65,
            roughness:0.3
        });

        const body = new THREE.Mesh(
            new THREE.BoxGeometry(2, 0.65, 4.3),
            paint
        );

        body.position.y = 0.72;
        body.castShadow = true;
        car.add(body);

        const cabin = new THREE.Mesh(
            new THREE.BoxGeometry(1.55, 0.65, 1.9),
            new THREE.MeshStandardMaterial({
                color:0x172633,
                metalness:0.35,
                roughness:0.2
            })
        );

        cabin.position.set(0, 1.3, 0.15);
        cabin.castShadow = true;
        car.add(cabin);

        const wheels = [];

        for (const x of [-1, 1]) {
            for (const z of [-1.35, 1.35]) {
                const wheel = new THREE.Mesh(
                    new THREE.CylinderGeometry(
                        0.42, 0.42, 0.3, 16
                    ),
                    black
                );

                wheel.rotation.z = Math.PI / 2;
                wheel.position.set(x, 0.43, z);

                car.add(wheel);
                wheels.push(wheel);
            }
        }

        scene.add(car);

        return {
            mesh:car,
            wheels,
            progress:0,
            speed:0,
            lane:0,
            crashed:false
        };
    }

    const botColors = [
        0x1769ff,
        0xffc52c,
        0xeeeeee,
        0x33aa77
    ];

    for (let i = 0; i < 4; i++) {
        const bot = makeBot(botColors[i]);

        bot.progress = 0.02 + i * 0.006;
        bot.speed = 22 + Math.random() * 8;
        bot.lane = i % 2 === 0 ? -2.8 : 2.8;

        bots.push(bot);
    }

    // -----------------------------
    // BOT MOVEMENT
    // -----------------------------

    function updateBots(dt) {
        for (const bot of bots) {
            if (bot.crashed) continue;

            bot.progress += bot.speed * dt / trackLength;

            if (bot.progress >= 1) {
                bot.progress -= 1;
            }

            const p = curve.getPointAt(bot.progress);
            const direction = curve.getTangentAt(
                bot.progress
            ).normalize();

            const offset = new THREE.Vector3(
                -direction.z,
                0,
                direction.x
            );

            p.addScaledVector(offset, bot.lane);

            bot.mesh.position.copy(p);
            bot.mesh.position.y = 0;

            bot.mesh.rotation.y = Math.atan2(
                direction.x,
                direction.z
            );

            for (const wheel of bot.wheels) {
                wheel.rotation.x += bot.speed * dt / 0.42;
            }
        }
    }

    // -----------------------------
    // PROGRESS / LAP TRACKING
    // -----------------------------

    function getProgress(position) {
        let closest = 0;
        let closestDistance = Infinity;

        for (let i = 0; i < 160; i++) {
            const t = i / 160;
            const point = curve.getPointAt(t);

            const distance = point.distanceToSquared(position);

            if (distance < closestDistance) {
                closestDistance = distance;
                closest = t;
            }
        }

        return closest;
    }

    function updateLaps(position) {
        const progress = getProgress(position);

        if (
            previousProgress > 0.85 &&
            progress < 0.15
        ) {
            lap++;

            if (lap > totalLaps) {
                lap = totalLaps;
            }
        }

        previousProgress = progress;

        return progress;
    }

    // -----------------------------
    // COLLISION CINEMATIC
    // -----------------------------

    function triggerCollision(playerCar, bot) {
        if (collisionCooldown > 0) return;

        collisionCooldown = 2.5;
        cinematicTime = cinematicDuration;

        cinematicTarget = bot.mesh.position.clone();

        // Stylized arcade impact response.
        playerCar.userData.impactFlash = true;

        const text = cinematic.querySelector("#impact-text");
        text.textContent = "IMPACT";

        cinematic.style.opacity = "1";

        const flash = cinematic.querySelector("#impact-flash");

        flash.animate(
            [
                {opacity:0.85},
                {opacity:0},
                {opacity:0.5},
                {opacity:0}
            ],
            {
                duration:650,
                easing:"ease-out"
            }
        );

        bot.mesh.rotation.z = 0.08;
    }

    function checkCollisions(playerCar) {
        for (const bot of bots) {
            const distance = playerCar.position.distanceTo(
                bot.mesh.position
            );

            if (distance < 3.1) {
                triggerCollision(playerCar, bot);
                return bot;
            }
        }

        return null;
    }

    // -----------------------------
    // CINEMATIC CAMERA
    // -----------------------------

    function updateCinematic(dt, camera, playerCar) {
        if (cinematicTime <= 0) {
            cinematic.style.opacity = "0";
            return;
        }

        cinematicTime -= dt;

        const target = cinematicTarget || playerCar.position;

        const middle = playerCar.position.clone()
            .add(target)
            .multiplyScalar(0.5);

        const cinematicCamera = middle.clone().add(
            new THREE.Vector3(7, 4.5, 7)
        );

        camera.position.lerp(
            cinematicCamera,
            1 - Math.exp(-5 * dt)
        );

        camera.lookAt(middle);

        cinematic.style.opacity = "1";
    }

    // -----------------------------
    // MAIN UPDATE
    // -----------------------------

    function update(dt, playerCar, camera, playerPosition, velocity) {
        elapsed += dt;

        collisionCooldown = Math.max(
            0,
            collisionCooldown - dt
        );

        updateBots(dt);

        updateLaps(playerPosition);

        const collision = checkCollisions(playerCar);

        updateCinematic(dt, camera, playerCar);

        const timeText = hud.querySelector("#race-time");

        const minutes = Math.floor(elapsed / 60);
        const seconds = Math.floor(elapsed % 60);
        const milliseconds = Math.floor(
            (elapsed % 1) * 1000
        );

        timeText.textContent =
            String(minutes).padStart(2, "0") + ":" +
            String(seconds).padStart(2, "0") + "." +
            String(milliseconds).padStart(3, "0");

        hud.querySelector("#race-lap").textContent =
            `LAP ${Math.min(lap, totalLaps)} / ${totalLaps}`;

        // Approximate race position from progress.
        const playerProgress = getProgress(playerPosition);

        let position = 1;

        for (const bot of bots) {
            let difference = bot.progress - playerProgress;

            if (difference < -0.5) difference += 1;
            if (difference > 0.5) difference -= 1;

            if (difference > 0) position++;
        }

        hud.querySelector("#race-position").textContent =
            `POSITION: ${position} / ${bots.length + 1}`;

        if (collision) {
            // A short arcade slowdown, not a full physics simulation.
            velocity.multiplyScalar(0.72);
        }

        return cinematicTime > 0 ? 0.18 : 1;
    }

    return {
        update,
        bots,
        getLap:() => lap,
        getTime:() => elapsed
    };
}
