
export function createRace(scene, THREE, curve, roadWidth = 17) {
    // =====================================
    // RACE SETTINGS
    // =====================================

    const TOTAL_BOTS = 4;
    const TRACK_SAMPLES = 180;
    const COLLISION_DISTANCE = 3.8;

    let raceTime = 0;
    let playerProgress = 0;
    let previousProgress = 0;
    let currentLap = 1;
    let racePosition = 1;

    let cinematicTimer = 0;
    let collisionCooldown = 0;
    let raceStarted = false;

    const trackLength = curve.getLength();

    // =====================================
    // MATERIALS
    // =====================================

    const materials = {
        black: new THREE.MeshStandardMaterial({
            color: 0x111111,
            roughness: 0.65
        }),

        white: new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.65
        }),

        red: new THREE.MeshStandardMaterial({
            color: 0xff2222,
            metalness: 0.4,
            roughness: 0.35
        }),

        yellow: new THREE.MeshStandardMaterial({
            color: 0xffcc00,
            metalness: 0.4,
            roughness: 0.35
        }),

        blue: new THREE.MeshStandardMaterial({
            color: 0x1677ff,
            metalness: 0.4,
            roughness: 0.35
        }),

        green: new THREE.MeshStandardMaterial({
            color: 0x16cc77,
            metalness: 0.4,
            roughness: 0.35
        }),

        orange: new THREE.MeshStandardMaterial({
            color: 0xff7711,
            metalness: 0.4,
            roughness: 0.35
        }),

        glass: new THREE.MeshStandardMaterial({
            color: 0x142b3d,
            metalness: 0.5,
            roughness: 0.2
        }),

        tire: new THREE.MeshStandardMaterial({
            color: 0x101010,
            roughness: 0.9
        })
    };

    // =====================================
    // TRACK HELPERS
    // =====================================

    const up = new THREE.Vector3(0, 1, 0);

    function getTrackPosition(progress, lane = 0) {
        const p = ((progress % 1) + 1) % 1;

        const point = curve.getPointAt(p);
        const tangent = curve.getTangentAt(p).normalize();

        const side = new THREE.Vector3()
            .crossVectors(tangent, up)
            .normalize();

        point.addScaledVector(side, lane);

        return {
            point,
            tangent,
            side
        };
    }

    function getTrackYaw(tangent) {
        return Math.atan2(tangent.x, tangent.z);
    }

    // =====================================
    // START / FINISH LINE
    // =====================================

    const startData = getTrackPosition(0);

    const startGroup = new THREE.Group();

    startGroup.position.copy(startData.point);
    startGroup.rotation.y = getTrackYaw(startData.tangent);

    scene.add(startGroup);

    // Checkered floor

    const tileCount = 16;
    const tileWidth = roadWidth / tileCount;

    for (let i = 0; i < tileCount; i++) {
        const tile = new THREE.Mesh(
            new THREE.BoxGeometry(
                tileWidth,
                0.035,
                2.5
            ),
            i % 2 === 0
                ? materials.white
                : materials.black
        );

        tile.position.set(
            -roadWidth / 2 + tileWidth * i + tileWidth / 2,
            0.06,
            0
        );

        startGroup.add(tile);
    }

    // Gantry pillars

    for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(
            new THREE.BoxGeometry(0.65, 6, 0.65),
            materials.black
        );

        pillar.position.set(
            side * (roadWidth / 2 + 0.5),
            3,
            0
        );

        startGroup.add(pillar);
    }

    const gantry = new THREE.Mesh(
        new THREE.BoxGeometry(roadWidth + 1.7, 0.8, 0.8),
        materials.black
    );

    gantry.position.y = 6;
    startGroup.add(gantry);

    // Gantry lights

    for (let i = 0; i < 5; i++) {
        const light = new THREE.Mesh(
            new THREE.SphereGeometry(0.28, 12, 12),
            new THREE.MeshStandardMaterial({
                color: 0xff2222,
                emissive: 0xff0000,
                emissiveIntensity: 2
            })
        );

        light.position.set(
            (i - 2) * 1.1,
            6,
            0.5
        );

        startGroup.add(light);
    }

    // =====================================
    // CAR CREATION
    // =====================================

    function createBotCar(color, number) {
        const car = new THREE.Group();

        const bodyMaterial = new THREE.MeshStandardMaterial({
            color,
            metalness: 0.5,
            roughness: 0.3
        });

        // Main body

        const body = new THREE.Mesh(
            new THREE.BoxGeometry(2.1, 0.65, 4.1),
            bodyMaterial
        );

        body.position.y = 0.65;
        car.add(body);

        // Hood

        const hood = new THREE.Mesh(
            new THREE.BoxGeometry(1.9, 0.18, 1.1),
            bodyMaterial
        );

        hood.position.set(0, 0.96, 1.2);
        car.add(hood);

        // Cabin

        const cabin = new THREE.Mesh(
            new THREE.BoxGeometry(1.55, 0.75, 1.8),
            materials.glass
        );

        cabin.position.set(0, 1.25, -0.15);
        car.add(cabin);

        // Roof

        const roof = new THREE.Mesh(
            new THREE.BoxGeometry(1.5, 0.12, 1.55),
            bodyMaterial
        );

        roof.position.set(0, 1.66, -0.15);
        car.add(roof);

        // Wheels

        const wheels = [];

        for (const x of [-1.05, 1.05]) {
            for (const z of [-1.3, 1.3]) {
                const wheel = new THREE.Mesh(
                    new THREE.CylinderGeometry(
                        0.43,
                        0.43,
                        0.28,
                        16
                    ),
                    materials.tire
                );

                wheel.rotation.z = Math.PI / 2;
                wheel.position.set(x, 0.43, z);

                car.add(wheel);
                wheels.push(wheel);
            }
        }

        // Headlights

        for (const x of [-0.7, 0.7]) {
            const headlight = new THREE.Mesh(
                new THREE.BoxGeometry(0.4, 0.18, 0.08),
                materials.white
            );

            headlight.position.set(x, 0.82, 2.07);
            car.add(headlight);
        }

        // Rear lights

        for (const x of [-0.7, 0.7]) {
            const rearLight = new THREE.Mesh(
                new THREE.BoxGeometry(0.4, 0.18, 0.08),
                materials.red
            );

            rearLight.position.set(x, 0.82, -2.07);
            car.add(rearLight);
        }

        // Number marker

        const numberCanvas = document.createElement("canvas");
        numberCanvas.width = 128;
        numberCanvas.height = 128;

        const ctx = numberCanvas.getContext("2d");

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, 128, 128);

        ctx.fillStyle = "#111111";
        ctx.font = "bold 85px Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(number), 64, 66);

        const numberTexture = new THREE.CanvasTexture(numberCanvas);

        const numberPlate = new THREE.Mesh(
            new THREE.PlaneGeometry(0.65, 0.65),
            new THREE.MeshBasicMaterial({
                map: numberTexture,
                side: THREE.DoubleSide
            })
        );

        numberPlate.position.set(0, 1.25, 0.77);
        car.add(numberPlate);

        car.userData.wheels = wheels;

        return car;
    }

    // =====================================
    // AI OPPONENTS
    // =====================================

    const botColors = [
        0xff2222,
        0xffcc00,
        0x1677ff,
        0x16cc77
    ];

    const bots = [];

    for (let i = 0; i < TOTAL_BOTS; i++) {
        const mesh = createBotCar(botColors[i], i + 2);

        scene.add(mesh);

        const bot = {
            mesh,
            progress: 0.08 + i * 0.045,
            speed: 0.000085 + i * 0.000009,
            lane: [-3.2, 3.2, -1.7, 1.7][i],
            targetLane: [-3.2, 3.2, -1.7, 1.7][i],
            phase: i * 1.7,
            distance: 0
        };

        bots.push(bot);
    }

    // =====================================
    // RACE HUD
    // =====================================

    const hud = document.createElement("div");

    hud.id = "race-hud";

    hud.style.cssText = `
        position:fixed;
        top:15px;
        left:15px;
        z-index:1000;
        color:white;
        font-family:Arial,sans-serif;
        font-weight:bold;
        font-size:17px;
        line-height:1.7;
        background:rgba(0,0,0,0.65);
        padding:12px 18px;
        border-radius:10px;
        pointer-events:none;
        min-width:145px;
        text-shadow:0 2px 4px black;
    `;

    hud.innerHTML = `
        <div style="color:#ffcc00;font-size:20px">
            RACE
        </div>
        <div id="race-position">POSITION: 1 / 5</div>
        <div id="race-lap">LAP: 1 / 3</div>
        <div id="race-time">TIME: 00:00.0</div>
        <div id="race-opponents">OPPONENTS: 4</div>
    `;

    document.body.appendChild(hud);

    // =====================================
    // CINEMATIC OVERLAY
    // =====================================

    const cinematic = document.createElement("div");

    cinematic.style.cssText = `
        position:fixed;
        inset:0;
        z-index:2000;
        display:none;
        pointer-events:none;
        background:rgba(255,255,255,0);
        align-items:center;
        justify-content:center;
        flex-direction:column;
        font-family:Arial,sans-serif;
        color:white;
        text-align:center;
        text-shadow:0 3px 10px black;
    `;

    cinematic.innerHTML = `
        <div style="
            font-size:clamp(35px,8vw,90px);
            font-weight:900;
            letter-spacing:8px;
        ">
            IMPACT!
        </div>
        <div style="
            font-size:18px;
            letter-spacing:5px;
            margin-top:10px;
        ">
            COLLISION DETECTED
        </div>
    `;

    document.body.appendChild(cinematic);

    // =====================================
    // TRACK PROGRESS
    // =====================================

    function findPlayerProgress(position) {
        let bestProgress = playerProgress;
        let bestDistance = Infinity;

        for (let i = 0; i < TRACK_SAMPLES; i++) {
            const progress = i / TRACK_SAMPLES;
            const point = curve.getPointAt(progress);

            const distance = point.distanceToSquared(position);

            if (distance < bestDistance) {
                bestDistance = distance;
                bestProgress = progress;
            }
        }

        return bestProgress;
    }

    function getWrappedDistance(a, b) {
        let difference = Math.abs(a - b);

        if (difference > 0.5) {
            difference = 1 - difference;
        }

        return difference;
    }

    // =====================================
    // BOT UPDATE
    // =====================================

    function updateBots(dt) {
        for (const bot of bots) {
            bot.progress += bot.speed * dt * 60;

            if (bot.progress >= 1) {
                bot.progress -= 1;
            }

            // Gentle lane variation

            bot.phase += dt * 0.5;

            const laneVariation = Math.sin(bot.phase) * 0.25;

            const lane = bot.lane + laneVariation;

            const track = getTrackPosition(
                bot.progress,
                lane
            );

            bot.mesh.position.copy(track.point);
            bot.mesh.position.y += 0.08;

            bot.mesh.rotation.y = getTrackYaw(track.tangent);

            // Wheel rotation

            for (const wheel of bot.mesh.userData.wheels) {
                wheel.rotation.x -= dt * 8;
            }
        }
    }

    // =====================================
    // COLLISION CINEMATIC
    // =====================================

    function triggerCollision(camera) {
        if (collisionCooldown > 0) return;

        collisionCooldown = 3.5;
        cinematicTimer = 1.25;

        cinematic.style.display = "flex";

        cinematic.animate(
            [
                { background: "rgba(255,255,255,0)" },
                { background: "rgba(255,255,255,0.8)" },
                { background: "rgba(255,255,255,0)" }
            ],
            {
                duration: 450,
                iterations: 1
            }
        );

        if (camera) {
            camera.position.y += 0.4;
        }
    }

    function checkCollisions(playerPosition, camera) {
        if (!playerPosition || cinematicTimer > 0) return;

        for (const bot of bots) {
            const distance = bot.mesh.position.distanceTo(
                playerPosition
            );

            if (distance < COLLISION_DISTANCE) {
                triggerCollision(camera);
                break;
            }
        }
    }

    // =====================================
    // RACE POSITION
    // =====================================

    function updatePosition() {
        let position = 1;

        for (const bot of bots) {
            const playerDistance = playerProgress;
            const botDistance = bot.progress;

            const difference = getWrappedDistance(
                playerDistance,
                botDistance
            );

            // Estimate who is ahead using forward progress.
            const forwardDifference =
                (botDistance - playerDistance + 1) % 1;

            if (forwardDifference > 0 && forwardDifference < 0.5) {
                position++;
            }
        }

        racePosition = position;
    }

    // =====================================
    // HUD UPDATE
    // =====================================

    function formatTime(seconds) {
        const minutes = Math.floor(seconds / 60);
        const remaining = seconds % 60;

        return (
            String(minutes).padStart(2, "0") +
            ":" +
            remaining.toFixed(1).padStart(4, "0")
        );
    }

    function updateHUD() {
        const position = document.getElementById("race-position");
        const lap = document.getElementById("race-lap");
        const time = document.getElementById("race-time");

        if (position) {
            position.textContent =
                `POSITION: ${racePosition} / ${TOTAL_BOTS + 1}`;
        }

        if (lap) {
            lap.textContent = `LAP: ${currentLap} / 3`;
        }

        if (time) {
            time.textContent = `TIME: ${formatTime(raceTime)}`;
        }
    }

    // =====================================
    // MAIN RACE UPDATE
    // =====================================

    function update(dt, playerCar, camera, playerPosition, velocity) {
        dt = Math.min(dt || 0, 0.05);

        updateBots(dt);

        if (collisionCooldown > 0) {
            collisionCooldown -= dt;
        }

        if (cinematicTimer > 0) {
            cinematicTimer -= dt;

            if (cinematicTimer <= 0) {
                cinematicTimer = 0;
                cinematic.style.display = "none";
            }

            return 0.18;
        }

        if (playerPosition) {
            const newProgress = findPlayerProgress(playerPosition);

            // Start race timer after movement begins.

            if (!raceStarted) {
                raceStarted = true;
            }

            if (raceStarted) {
                raceTime += dt;
            }

            // Detect crossing the finish line.

            if (
                previousProgress > 0.85 &&
                newProgress < 0.15
            ) {
                currentLap++;

                if (currentLap > 3) {
                    currentLap = 3;
                    raceStarted = false;
                }
            }

            playerProgress = newProgress;
            previousProgress = newProgress;

            updatePosition();

            checkCollisions(playerPosition, camera);
        }

        updateHUD();

        return 1;
    }

    // =====================================
    // PUBLIC API
    // =====================================

    return {
        update,

        getBots() {
            return bots;
        },

        getPosition() {
            return racePosition;
        },

        getLap() {
            return currentLap;
        },

        getTime() {
            return raceTime;
        },

        dispose() {
            scene.remove(startGroup);

            for (const bot of bots) {
                scene.remove(bot.mesh);
            }

            hud.remove();
            cinematic.remove();
        }
    };
}
