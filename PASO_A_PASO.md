# digital.mk // Prediction Radar v2.0
# 📋 GUÍA COMPLETA — PASO A PASO

---

## 📦 ¿QUÉ HAY EN ESTE ZIP?

```
digital-mk/
├── 📁 public/                ← CARPETA DEL FRONTEND (lo que ve el navegador)
│   ├── index.html            ← Página principal
│   ├── app.js                ← Toda la lógica JS (predicciones, filtros, etc.)
│   ├── style.css             ← Estilos (modo oscuro, cards, sidebar, etc.)
│   ├── sw.js                 ← Service Worker (para modo offline)
│   └── alerta.mp3            ← Sonido de alerta (beep corto)
│
├── server.js                 ← Servidor Node.js (sirve el frontend + proxy API)
├── package.json              ← Configuración del proyecto Node.js
└── PASO_A_PASO.md            ← Este archivo
```

> ⚠️ **IMPORTANTE**: Los archivos del frontend van DENTRO de la carpeta `public/`.
> El servidor los busca ahí. Si los pones fuera, no aparecerán.

---

## 🛠️ QUÉ NECESITAS INSTALAR (solo una vez)

### 1. Node.js
- Descárgalo de: https://nodejs.org
- Elige la versión **LTS** (la recomendada, número par)
- Instala normalmente con el asistente
- Para verificar que quedó instalado, abre la terminal y escribe:
  ```
  node --version
  ```
  Debe aparecer algo como `v20.x.x` ✅

---

## 🚀 PASO A PASO — INSTALAR Y CORRER

### PASO 1 — Crear la estructura de carpetas

Crea una carpeta llamada `digital-mk` donde quieras en tu PC.
Dentro de esa carpeta, crea otra carpeta llamada `public`.

```
digital-mk/
└── public/
```

### PASO 2 — Copiar los archivos

Copia cada archivo al lugar correcto:

| Archivo       | Va en...              |
|---------------|-----------------------|
| index.html    | digital-mk/**public** |
| app.js        | digital-mk/**public** |
| style.css     | digital-mk/**public** |
| sw.js         | digital-mk/**public** |
| alerta.mp3    | digital-mk/**public** |
| server.js     | digital-mk/ (raíz)    |
| package.json  | digital-mk/ (raíz)    |

Al terminar debe verse así:
```
digital-mk/
├── public/
│   ├── index.html
│   ├── app.js
│   ├── style.css
│   ├── sw.js
│   └── alerta.mp3
├── server.js
└── package.json
```

### PASO 3 — Abrir la terminal en la carpeta correcta

**En Windows:**
1. Abre la carpeta `digital-mk` en el Explorador de archivos
2. Clic en la barra de dirección arriba → escribe `cmd` → Enter
3. Se abre la terminal ya dentro de esa carpeta ✅

**En Mac:**
1. Abre la carpeta `digital-mk` en Finder
2. Clic derecho → "Abrir Terminal en la Carpeta"

**En Linux:**
```bash
cd /ruta/a/digital-mk
```

### PASO 4 — Iniciar el servidor

Escribe este comando en la terminal:

```bash
node server.js
```

Si todo está bien, verás algo así en la terminal:

```
  digital.mk // Prediction Radar — servidor listo
  ┌─────────────────────────────────────────────┐
  │  URL local:  http://localhost:3000           │
  │  Proxy API:  /api/* → sports.bzzoiro.com    │
  └─────────────────────────────────────────────┘
```

### PASO 5 — Abrir en el navegador

Abre tu navegador (Chrome recomendado) y ve a:

```
http://localhost:3000
```

¡Listo! Deberías ver la app cargando los partidos 🎉

---

## 🔑 DÓNDE ESTÁ LA API KEY

La API key de BSD está en **dos lugares**:

### En app.js (línea ~19):
```javascript
const CFG = {
  BSD_KEY: '13d63004541bfc70fa892f20110ee0a9f4626630',
```

### En server.js (línea ~40):
```javascript
BSD_KEY: process.env.BSD_KEY || '13d63004541bfc70fa892f20110ee0a9f4626630',
```

> 💡 **Si algún día cambias la key**, cámbiala en los DOS archivos.
> En `server.js` la tienes como respaldo por si falla el navegador directo.

---

## ❓ PREGUNTAS FRECUENTES

### ¿Por qué no abrir index.html directamente con doble clic?
Porque el Service Worker (`sw.js`) y las peticiones a la API **requieren un servidor HTTP**.
Si abres con doble clic usas `file://` y nada funciona.

### ¿Qué hace `server.js`?
Dos cosas:
1. **Sirve los archivos** de la carpeta `public/` (el frontend)
2. **Hace de puente (proxy)** entre tu app y la API de BSD, para evitar errores CORS

### ¿Qué es un error CORS?
Es cuando el navegador bloquea una petición a otra web por seguridad.
El servidor lo soluciona haciendo la petición él mismo y pasándote el resultado.

### ¿Qué es el Service Worker (sw.js)?
Es un archivo especial que el navegador guarda para que la app funcione aunque no tengas internet.
La primera vez que cargas la app, guarda los archivos. Después los sirve desde el caché.

### ¿Qué es alerta.mp3?
Un beep corto que suena cuando hay una advertencia o error en la app (❌ ⚠️).

### La app carga pero no muestra partidos
Posibles causas:
- La API key venció o es inválida → revisa en `app.js` línea 19
- No tienes internet → espera y reintenta
- Error CORS → usa el servidor (`node server.js`) en vez de abrir directo

### El puerto 3000 ya está en uso
Abre `server.js`, busca esta línea:
```javascript
PORT: process.env.PORT || 3000,
```
Cambia `3000` por otro número, por ejemplo `3001` o `8080`.
Luego abre: `http://localhost:3001`

---

## 🌐 SUBIRLO A INTERNET (opcional)

Si quieres acceder desde cualquier lugar (no solo tu PC):

### Opción A — Railway (gratis, fácil)
1. Ve a https://railway.app
2. Crea cuenta con GitHub
3. "New Project" → "Deploy from GitHub repo"
4. Sube esta carpeta como repositorio
5. Railway detecta `package.json` y corre `node server.js` solo
6. Te da una URL pública automáticamente

### Opción B — Render (gratis)
1. Ve a https://render.com
2. "New Web Service" → conecta tu repositorio
3. Build command: (vacío)
4. Start command: `node server.js`
5. Te da URL pública en `*.onrender.com`

> ⚠️ En producción online, mueve la API key a una variable de entorno
> (`BSD_KEY` en la configuración del hosting) y bórrala del código.

---

## 📊 QUÉ SIGNIFICA CADA INDICADOR

| Indicador | Significado |
|-----------|-------------|
| 🟢 Online | Datos frescos de la API |
| 🟡 Caché | Mostrando datos guardados (API no responde) |
| 🔴 Offline | Sin datos, sin internet |
| ⚠️ Impredecible | Confianza < 35%, evitar apostar |
| 📊 Datos limitados | Poco historial de estos equipos |
| 🔥 Oportunidad | Confianza ≥65% + cuota ≥2.5 |

### Niveles de confianza:
| Color | % | Recomendación |
|-------|---|---------------|
| 🟢 Verde oscuro | ≥75% | MUY PROBABLE |
| 🟢 Verde | ≥60% | PROBABLE |
| 🟡 Amarillo | ≥45% | INCIERTO |
| 🟠 Naranja | ≥30% | POCO PROBABLE |
| 🔴 Rojo | <30% | EVITAR |

### Motores de predicción (sidebar):
- **BSD**: Usa directamente los datos de la API (más rápido)
- **Estadístico**: Calcula con historial h2h, forma reciente, posición en tabla, localía
- **Híbrido**: 60% BSD + 40% Estadístico (recomendado)

---

## ⚠️ ADVERTENCIA LEGAL

Esta app es una **herramienta informativa**.
Las predicciones son estimaciones estadísticas, **no garantías**.
Apuesta siempre de forma responsable y solo lo que puedes perder.
