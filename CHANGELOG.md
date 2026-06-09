# digital.mk // Prediction Radar — v2.0
## CHANGELOG & GUÍA DE PRUEBA LOCAL

---

## 🔥 CAMBIOS PRINCIPALES (v1 → v2)

### index.html
- **Menú hamburguesa lateral** (sidebar): 3 barritas en el header, animación suave, overlay con blur
- **Sección Top 5 Rotativo** entre el header y los filtros
- **Filtros extra**: selector de confianza (Alta/Media/Baja) y selector de fecha (Hoy/Mañana/Semana)
- **Indicador de conexión** (🟢 Online / 🟡 Caché / 🔴 Offline) en el header
- **Toast container** para notificaciones
- Motor de predicción configurable desde el sidebar (BSD / Estadístico / Híbrido)
- Toggle modo oscuro/claro con persistencia en localStorage

### style.css
- **Sidebar** completo con animaciones CSS
- **Top 5 cards** (top-card, top-card-fill, top-dot)
- **Modo claro** completo ([data-theme="light"])
- **Indicadores de alerta** en tarjetas (unpredictable, value-bet, limited-data)
- **Skeleton loading** mientras carga la API
- **Toast notifications**
- **Botón reintentar** en estado de error
- Responsive mejorado para móvil (filtros extra, sidebar, top carousel 2 columnas)
- `flag-placeholder` para equipos sin bandera (no más "🏴‍" roto)

### app.js
- **getFlag() mejorado**: búsqueda exacta → substring → primera palabra → placeholder 🏴 (sin imagen rota ni "un.png")
- **CC map expandido** con 100+ equipos europeos, sudamericanos, chilenos, mexicanos, MLS
- **Tres motores de predicción**:
  - `motorBSD`: API direct / cuotas decimales
  - `motorEstadistico`: h2h + posición tabla + forma reciente + localía + distancia
  - `motorHibrido`: 60% BSD + 40% Estadístico
- **Confianza basada en rangos semánticos**:
  - ≥75% = MUY PROBABLE (verde)
  - ≥60% = PROBABLE (verde claro)
  - ≥45% = INCIERTO (amarillo)
  - ≥30% = POCO PROBABLE (naranja)
  - <30%  = EVITAR (rojo)
- **Indicadores de alerta automáticos**:
  - ⚠️ Partido impredecible (conf < 35%)
  - 📊 Datos limitados (conf < 40% sin datos reales)
  - 🔥 Oportunidad detectada (conf ≥65% + cuota ≥2.5)
- **FIX CRÍTICO de barras**: doble requestAnimationFrame + reset explícito a 0 antes de animar → barras siempre llegan al valor correcto
- **Top 5 Rotativo**: grupos de 5, rotación automática cada 5 min, dots clicables, countdown, barras animadas con el mismo fix
- **Caché del navegador** (localStorage, 30 min TTL): muestra datos inmediatos al cargar y cuando la API falla
- **Toast notifications** con audio alerta.mp3 en warn/error
- **resetFiltros()**: botón para limpiar todos los filtros activos
- **Skeleton loading** durante la carga inicial (6 tarjetas animadas)
- **Service Worker** registrado desde app.js

---

## 🚀 GUÍA DE PRUEBA LOCAL (paso a paso)

### Opción A — Servidor estático simple (recomendado)

```bash
# 1. Navegar a la carpeta del frontend
cd ruta/a/tu/proyecto/frontend

# 2. Iniciar servidor local (cualquiera de estos):
npx serve .                    # Node.js
python3 -m http.server 3000    # Python 3
php -S localhost:3000          # PHP

# 3. Abrir en el navegador
# http://localhost:3000
```

> ⚠️ **No abras index.html directamente como archivo** (`file://`).
> El Service Worker y las peticiones a la API requieren un servidor HTTP.

### Opción B — Con el backend Node.js completo

```bash
# 1. Instalar dependencias del backend
cd backend/
npm install

# 2. Copiar y configurar variables de entorno
cp .env.example .env
# Editar .env: agregar BSD_KEY, REDIS_URL, PORT

# 3. Asegurarse de que Redis esté corriendo
redis-server  # o usar Docker: docker run -p 6379:6379 redis

# 4. Iniciar el servidor (modo desarrollo)
node server.js
# o con PM2:
# pm2 start ecosystem.config.js

# 5. Copiar los archivos del frontend al directorio que sirve server.js
# (usualmente /public o el raíz del servidor)
cp frontend/index.html backend/public/
cp frontend/app.js      backend/public/
cp frontend/style.css   backend/public/
cp frontend/sw.js       backend/public/
cp frontend/alerta.mp3  backend/public/

# 6. Abrir http://localhost:PORT
```

---

## 🧪 CHECKLIST DE PRUEBAS

### Visual
- [ ] Barras de probabilidad animan de 0% al valor real al cargar
- [ ] Modo claro/oscuro funciona con toggle y persiste al recargar
- [ ] Menú hamburguesa abre/cierra con animación suave
- [ ] En móvil el sidebar cubre la pantalla, el overlay lo cierra

### Top 5
- [ ] Se muestran hasta 5 tarjetas con los partidos de mayor confianza
- [ ] El countdown muestra el tiempo restante para la rotación
- [ ] Los dots son clicables y cambian de grupo
- [ ] Las barras de confianza en las top cards también animan correctamente

### Filtros
- [ ] Filtro de liga funciona
- [ ] Filtro de confianza (Alta/Media/Baja) filtra correctamente
- [ ] Filtro de fecha (Hoy/Mañana/Semana) funciona
- [ ] Búsqueda en tiempo real responde al escribir
- [ ] Filtros son combinables (ej: Liga + Confianza)
- [ ] Botón "Limpiar filtros" aparece cuando no hay resultados

### Motores
- [ ] Cambiar a "Estadístico" recarga con el nuevo algoritmo
- [ ] Cambiar a "Híbrido" muestra el tag "Híbrido" en las tarjetas
- [ ] Cada motor muestra valores de confianza distintos

### Banderas
- [ ] Los equipos europeos top muestran su bandera de país
- [ ] Los equipos sin bandera muestran 🏴 en lugar de imagen rota

### Alertas
- [ ] Partidos con conf < 35% muestran borde naranja y "⚠️ Partido impredecible"
- [ ] Value bets (conf alta + cuota alta) muestran borde verde y "🔥 Oportunidad"

### Caché / Offline
- [ ] Si el backend no responde, aparece el banner de error con botón "Reintentar"
- [ ] Si hay caché válido (<30 min), se muestran datos con indicador "🟡 Caché"
- [ ] El indicador de conexión cambia entre 🟢/🟡/🔴

---

## 📁 ARCHIVOS ENTREGADOS

```
digital-mk/
├── index.html   (HTML actualizado con sidebar, top 5, filtros extra)
├── app.js       (JS unificado — v2.0 con todos los fixes y mejoras)
├── style.css    (CSS unificado — modo claro/oscuro, sidebar, toast, skeleton)
└── CHANGELOG.md (este archivo)
```

Los archivos `sw.js`, `alerta.mp3` y el backend (`server.js`) no se modificaron.
Cópialos de tu proyecto original a la misma carpeta.

---

## ⚠️ NOTAS IMPORTANTES

1. **La API key** (`CFG.BSD_KEY`) está en `app.js`. En producción es mejor moverla al backend.
2. **CORS**: Si llamas directo a `sports.bzzoiro.com` desde el navegador, necesitas que ese dominio permita tu origen, o usar el proxy del backend.
3. **Service Worker** (`sw.js`): requiere HTTPS en producción. En localhost funciona sin SSL.
4. **LocalStorage**: el caché del navegador usa la clave `dmk_cache_v2`. Si la estructura de datos cambia, limpiar con `localStorage.removeItem('dmk_cache_v2')`.
