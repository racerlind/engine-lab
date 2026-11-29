# Engine Lab

**Take a rocket engine apart, put it back together and fire it on a test stand. In your browser.**

### ▶ Open it: [racerlind.github.io/engine-lab](https://racerlind.github.io/engine-lab/)

Free, no sign-up. Best on a computer.

![Engine Lab: full-flow methane engine in 3D](assets/explore.jpg)

## What's inside

| | |
|---|---|
| **Explore** | A full-flow methane engine with 15 parts: turbopumps, preburners, injector, throat, nozzle. Hover any part and a card explains what it does. |
| **Explode** | The whole engine flies apart so you can see how it fits together. |
| **X-ray** | Watch the liquid oxygen (blue) and the fuel (orange) flow through the pumps, the preburners and the cooling channels into the chamber. |
| **Assemble** | Build the engine part by part with a checklist, from the gimbal down to the igniter. |
| **Hot fire** | Put it on the test stand: chill-down, pump spin-up, ignition. Drag the throttle from 40% to 100% and thrust, chamber pressure, pump speed and propellant flow follow. |
| **6 engine cycles** | Full-flow staged combustion, gas generator, fuel-rich staged combustion, expander, pressure-fed and aerospike. |
| **Lesson + quiz** | Why a full-flow engine throws nothing away, and where the exhaust first goes supersonic. |

![Exploded view](assets/explode.jpg)

![X-ray: propellant flow](assets/xray.jpg)

![Assembly checklist](assets/assemble.jpg)

![Hot fire on the test stand](assets/hot-fire.jpg)

## How it's made

Every 3D part is generated in code with [three.js](https://github.com/mrdoob/three.js): no 3D model files, no photos. The engine, the flame, the propellant flow and the test stand are all built from code in `src/main.js`.

Built with Claude.

## Run it yourself

It's a static site: open `index.html` through any local server.

```bash
git clone https://github.com/racerlind/engine-lab
cd engine-lab
python3 -m http.server 8000
# open http://localhost:8000
```

To change the code, edit `src/main.js` or `src/index.html`, then rebuild:

```bash
npm install
npm run build
```

## Note

This is a simplified model made for learning. Thrust, pressure and efficiency figures are approximate and the parts are not to scale with any real engine.
