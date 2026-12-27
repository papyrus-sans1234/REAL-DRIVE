
export const CAR_DATA = [
    {
        id: "falcon",
        name: "FALCON GT",
        type: "SPORTS",
        color: 0xb51f25,
        acceleration: 10.5,
        braking: 19,
        topSpeed: 280,
        grip: 9.2,
        steering: 0.58,
        mass: 1350,
        description: "A balanced sports car."
    },
    {
        id: "vortex",
        name: "VORTEX RS",
        type: "SUPERCAR",
        color: 0x1769ff,
        acceleration: 15,
        braking: 23,
        topSpeed: 330,
        grip: 11,
        steering: 0.65,
        mass: 1250,
        description: "Extreme acceleration and sharp handling."
    },
    {
        id: "titan",
        name: "TITAN SUV",
        type: "SUV",
        color: 0x252525,
        acceleration: 6.5,
        braking: 15,
        topSpeed: 210,
        grip: 7,
        steering: 0.42,
        mass: 2200,
        description: "Heavy vehicle with slower handling."
    },
    {
        id: "phantom",
        name: "PHANTOM X",
        type: "HYPERCAR",
        color: 0xd5d5d5,
        acceleration: 13,
        braking: 25,
        topSpeed: 300,
        grip: 12,
        steering: 0.62,
        mass: 1180,
        description: "Lightweight with excellent cornering."
    },
    {
        id: "classic",
        name: "CLASSIC 69",
        type: "CLASSIC",
        color: 0xc99b32,
        acceleration: 7.5,
        braking: 16,
        topSpeed: 240,
        grip: 6.8,
        steering: 0.48,
        mass: 1500,
        description: "Old-school muscle car."
    }
];

export function createCarGarage(scene, THREE) {
    const cars = [];

    let selectedIndex = 0;

    function makeBox(parent, w, h, d, material, x, y, z) {
        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(w, h, d),
            material
        );

        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        parent.add(mesh);

        return mesh;
    }

    function buildCar(data) {
        const car = new THREE.Group();

        const paint = new THREE.MeshStandardMaterial({
            color: data.color,
            metalness: 0.75,
            roughness: 0.23
        });

        const glass = new THREE.MeshPhysicalMaterial({
            color: 0x142631,
            metalness: 0.35,
            roughness: 0.12,
            transparent: true,
            opacity: 0.88
        });

        const dark = new THREE.MeshStandardMaterial({
            color: 0x101419,
            roughness: 0.35
        });

        const rubber = new THREE.MeshStandardMaterial({
            color: 0x101010,
            roughness: 0.95
        });

        const alloy = new THREE.MeshStandardMaterial({
            color: 0xaeb7bd,
            metalness: 0.9,
            roughness: 0.2
        });

        const headlight = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: 0xffe8ae,
            emissiveIntensity: 1.5
        });

        const taillight = new THREE.MeshStandardMaterial({
            color: 0xff1616,
            emissive: 0x8b0000,
            emissiveIntensity: 1.3
        });

        // Vehicle proportions
        const isSUV = data.id === "titan";
        const isClassic = data.id === "classic";
        const isHyper = data.id === "phantom";

        const width = isSUV ? 2.25 : 2.02;
        const length = isSUV ? 4.7 : isClassic ? 4.5 : 4.35;
        const height = isSUV ? 0.8 : isHyper ? 0.42 : 0.48;

        // Main body
        makeBox(
            car,
            width,
            height,
            length,
            paint,
            0,
            0.72,
            0
        );

        // Cabin
        makeBox(
            car,
            width * 0.78,
            isSUV ? 0.85 : 0.62,
            isSUV ? 2.2 : 1.95,
            glass,
            0,
            isSUV ? 1.45 : 1.3,
            -0.18
        );

        // Front and rear bumpers
        makeBox(car, width * 0.95, 0.14, 0.35, dark, 0, 0.62, -length / 2);
        makeBox(car, width * 0.95, 0.14, 0.35, dark, 0, 0.62, length / 2);

        // Lights
        for (const x of [-0.7, 0.7]) {
            makeBox(car, 0.4, 0.14, 0.05, headlight, x, 0.8, -length / 2 + 0.04);
            makeBox(car, 0.4, 0.14, 0.05, taillight, x, 0.8, length / 2 - 0.04);
        }

        // Wheels
        const wheels = [];

        const wheelRadius = isSUV ? 0.48 : isClassic ? 0.45 : 0.43;

        for (const x of [-width / 2, width / 2]) {
            for (const z of [-length * 0.32, length * 0.32]) {
                const pivot = new THREE.Group();

                pivot.position.set(
                    x,
                    wheelRadius,
                    z
                );

                car.add(pivot);

                const tire = new THREE.Mesh(
                    new THREE.CylinderGeometry(
                        wheelRadius,
                        wheelRadius,
                        0.28,
                        24
                    ),
                    rubber
                );

                tire.rotation.z = Math.PI / 2;
                tire.castShadow = true;
                pivot.add(tire);

                const rim = new THREE.Mesh(
                    new THREE.CylinderGeometry(
                        wheelRadius * 0.55,
                        wheelRadius * 0.55,
                        0.29,
                        16
                    ),
                    alloy
                );

                rim.rotation.z = Math.PI / 2;
                pivot.add(rim);

                wheels.push({
                    pivot,
                    front: z < 0
                });
            }
        }

        scene.add(car);

        return {
            mesh: car,
            wheels,
            data
        };
    }

    CAR_DATA.forEach(data => {
        cars.push(buildCar(data));
    });

    // Hide every vehicle initially.
    cars.forEach((car, index) => {
        car.mesh.visible = index === selectedIndex;
    });

    function selectCar(index) {
        if (index < 0 || index >= cars.length) return;

        cars.forEach(car => {
            car.mesh.visible = false;
        });

        selectedIndex = index;

        cars[selectedIndex].mesh.visible = true;

        return getCurrentCar();
    }

    function getCurrentCar() {
        return cars[selectedIndex];
    }

    function nextCar() {
        return selectCar((selectedIndex + 1) % cars.length);
    }

    function previousCar() {
        return selectCar(
            (selectedIndex - 1 + cars.length) % cars.length
        );
    }

    function getCarList() {
        return CAR_DATA;
    }

    // Selection menu
    function createSelectionMenu() {
        let menu = document.getElementById("car-selection");

        if (menu) menu.remove();

        menu = document.createElement("div");
        menu.id = "car-selection";

        menu.style.cssText = `
            position:fixed;
            inset:0;
            z-index:20;
            display:flex;
            align-items:center;
            justify-content:center;
            background:rgba(5,10,16,.94);
            color:white;
            font-family:Arial,sans-serif;
            text-align:center;
            padding:20px;
        `;

        menu.innerHTML = `
            <div style="width:min(620px,100%)">
                <h1 style="letter-spacing:5px">VEHICLE SELECT</h1>
                <p style="color:#9daab8">CHOOSE YOUR RIDE</p>

                <h2 id="car-name"></h2>
                <p id="car-type"></p>
                <p id="car-description"></p>

                <div id="car-stats" style="
                    display:grid;
                    grid-template-columns:1fr 1fr;
                    gap:10px;
                    margin:20px 0;
                    text-align:left;
                "></div>

                <div style="
                    display:flex;
                    justify-content:center;
                    gap:12px;
                    flex-wrap:wrap;
                ">
                    <button id="car-prev">◀ PREVIOUS</button>
                    <button id="car-next">NEXT ▶</button>
                </div>

                <button id="car-drive" style="
                    margin-top:22px;
                    width:100%;
                    padding:16px;
                    background:#b51f25;
                    color:white;
                    border:0;
                    font-weight:bold;
                    font-size:17px;
                    letter-spacing:3px;
                ">DRIVE THIS CAR</button>
            </div>
        `;

        document.body.appendChild(menu);

        menu.querySelectorAll("button").forEach(button => {
            button.style.cssText += `
                padding:13px 18px;
                border:1px solid #718091;
                background:#202c38;
                color:white;
                cursor:pointer;
            `;
        });

        function render() {
            const car = getCurrentCar();
            const d = car.data;

            menu.querySelector("#car-name").textContent = d.name;
            menu.querySelector("#car-type").textContent = d.type;
            menu.querySelector("#car-description").textContent = d.description;

            menu.querySelector("#car-stats").innerHTML = `
                <div>ACCELERATION<br><b>${d.acceleration} m/s²</b></div>
                <div>TOP SPEED<br><b>${d.topSpeed} km/h</b></div>
                <div>BRAKING<br><b>${d.braking} m/s²</b></div>
                <div>GRIP<br><b>${d.grip}</b></div>
                <div>STEERING<br><b>${d.steering}</b></div>
                <div>MASS<br><b>${d.mass} kg</b></div>
            `;
        }

        menu.querySelector("#car-prev").onclick = () => {
            previousCar();
            render();
        };

        menu.querySelector("#car-next").onclick = () => {
            nextCar();
            render();
        };

        menu.querySelector("#car-drive").onclick = () => {
            menu.remove();
            if (onDrive) onDrive(getCurrentCar());
        };

        render();

        return menu;
    }

    let onDrive = null;

    function openGarage(callback) {
        onDrive = callback;
        createSelectionMenu();
    }

    return {
        cars,
        selectCar,
        nextCar,
        previousCar,
        getCurrentCar,
        getCarList,
        openGarage
    };
}
