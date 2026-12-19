# 🕹️ XtHome Arcade 2.0

Salón recreativo retro-futurista self-hosted para el homelab — en producción en **[games.antoniotirado.com](https://games.antoniotirado.com)**.

Construido sin dependencias pesadas de frontend ni frameworks externos: **HTML5 Canvas + SVG + Web Audio API** en el cliente, y un backend ligero en **Python 3.12 + SQLite** empaquetado en Docker.

![XtHome Arcade Marquee](app/static/img/hero-arcade.png)

## ✨ 4 Estaciones Incluidas

1. **🚀 Defensor del Armario 2.0** — *Shoot 'em up* pixel-art con 3 naves jugables (`TACHYON-01`, `KIRKWOOD`, `GUARDIAN`), oleadas progresivas, jefes cada 3 oleadas, bomba EMP, power-ups (`RUST x3`, `ISO 27001`, `AOVE`, `ZFS Scrub`) y **tienda roguelite** entre oleadas (Misiles Rust teledirigidos, Dron Escolta Tux, Overclock láser, reparaciones del rack).
2. **🔌 Laberinto del Cableado** — Puzzle *NetWalk* de fibra doméstica con generación de árboles de expansión garantizados al 100 % solubles, iluminación BFS en tiempo real, tableros `5×5`, `7×7`, `9×9` y **Reto Diario** determinista.
3. **🐍 Serpiente de Paquetes 192.168** — Snake clásico con dos modos: **Portales** (bordes infinitos) y **Overclock** (velocidad creciente, muros sólidos, sectores pendientes como obstáculos y bonus AOVE).
4. **🎹 Armario Synth 16-Step** — Secuenciador chiptune de 16 pasos × 6 pistas sintetizado 100 % en el navegador con **Web Audio API** (Lead, Arpegio, Bajo 8-bit, Caja y Bombo), 3 presets incluidos, control de BPM y **Jukebox persistente en SQLite**.

## 🏆 Funcionalidades del Hub

- **Hall of Fame persistente en SQLite** por juego (`defensor`, `cables`, `snake`) con perfil de jugador editable.
- **Sala de Trofeos** con 9 logros desbloqueables (incluido un huevo de pascua con el código Konami).
- **Motor de audio chiptune propio** (`Web Audio API`) con efectos de sonido, música synthwave 8-bit opcional y filtro visual **CRT** conmutable.
- **Responsive + controles táctiles** listos para jugar desde móvil o tablet.

## 🚀 Puesta en marcha rápida

### Con Docker (local)

```bash
docker build -t games-arcade .
docker run -d --name games-arcade -p 8080:8080 -v "$(pwd)/data:/data" games-arcade
```

Abre `http://localhost:8080` en tu navegador.

### Con Docker Compose + Traefik (producción)

El archivo [`docker-compose.yml`](docker-compose.yml) viene configurado para ejecutarse detrás de **Traefik** en la red externa `proxy_network` con TLS automático vía Let's Encrypt:

```bash
docker-compose up -d --build
```

### Sin Docker (desarrollo local)

Requiere únicamente Python 3.10+ (sin paquetes `pip` externos):

```bash
DATA_DIR=./data PORT=8080 python3 app/server.py
```

## 📁 Estructura del proyecto

```text
.
├── Dockerfile
├── docker-compose.yml
├── app/
│   ├── server.py              # API REST + servidor estático + SQLite (WAL)
│   └── static/
│       ├── index.html         # Hub SPA con las 4 estaciones
│       ├── css/arcade.css     # Sistema de diseño retro-futurista
│       ├── img/hero-arcade.png
│       └── js/
│           ├── audio.js       # Sintetizador Web Audio (SFX, BGM y percusión)
│           ├── defensor.js    # Estación 1: Defensor del Armario 2.0
│           ├── cables.js      # Estación 2: Laberinto del Cableado
│           ├── snake.js       # Estación 3: Serpiente de Paquetes
│           ├── synth.js       # Estación 4: Armario Synth 16-Step
│           └── app.js         # Orquestador, rankings, logros y easter eggs
└── data/                      # Base de datos SQLite (excluida de Git)
```

## 🔌 API REST

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/healthz` | Estado de salud del contenedor |
| `GET` | `/api/summary` | Contadores globales de récords, logros y pistas |
| `GET` / `POST` | `/api/scores` | Consultar (`?game=defensor\|cables\|snake`) o registrar puntuación |
| `GET` / `POST` | `/api/achievements` | Listar o desbloquear logros por jugador |
| `GET` / `POST` | `/api/tracks` | Listar o guardar composiciones del secuenciador |

## 📄 Licencia

Distribuido bajo licencia **MIT**. Consulta [`LICENSE`](LICENSE) para más detalles.
