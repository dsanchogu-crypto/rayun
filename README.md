# Clima — pronóstico local para tu teléfono

App web instalable (PWA) que muestra el pronóstico del clima **por hora, 7 días y 15 días (quincenal)**, sin necesidad de pasar por App Store / Play Store.

## Qué incluye

- **Por hora** (próximas 48 h): temperatura, ícono y probabilidad de lluvia, más un gráfico de precipitación de las próximas 24 h y un aviso si va a llover pronto.
- **7 días** y **15 días**: máxima/mínima con barra de rango, ícono e probabilidad de precipitación por día.
- **Ahora**: temperatura, sensación térmica, máx/mín de hoy, humedad, viento, índice UV y probabilidad de lluvia.
- **Detalles**: amanecer/atardecer, índice UV, presión, **calidad del aire (AQI)**, viento máximo del día.
- Búsqueda de ciudad y **múltiples ubicaciones guardadas** (deslizables por los puntos bajo el encabezado).
- Botón **"Usar mi ubicación actual"** (GPS del teléfono).
- Unidades configurables: °C/°F, km/h · m/s · mph, mm/in.
- Tema claro/oscuro automático (o manual).
- **Funciona sin instalar nada del teléfono**: se agrega a la pantalla de inicio como cualquier app, y guarda el último dato para verlo aunque no haya internet.

Los datos vienen de [Open-Meteo](https://open-meteo.com) (gratis, sin necesidad de API key).

## Cómo instalarla en tu teléfono

Es una app web (PWA), no pasa por tiendas de apps. Necesitás que estos archivos estén servidos por HTTPS en alguna URL (ver opciones abajo) y luego:

**Android (Chrome):** abrí la URL → menú (⋮) → **"Instalar app"** / "Agregar a pantalla de inicio".

**iPhone (Safari):** abrí la URL → botón compartir (□↑) → **"Agregar a pantalla de inicio"**.

Después de eso queda un ícono como cualquier app, abre a pantalla completa y no necesita internet para mostrar el último pronóstico guardado.

## Cómo publicarla (elegí una)

### Opción A: GitHub Pages (gratis, recomendado)

1. En este repo: **Settings → Pages → Build and deployment → Source: Deploy from a branch**.
2. Elegí la rama de este proyecto y carpeta `/ (root)`.
3. GitHub te da una URL tipo `https://<usuario>.github.io/<repo>/`. Abrila desde el teléfono e instalala como se explicó arriba.

### Opción B: probarla en tu red wifi (sin publicar nada)

Desde una computadora conectada a la **misma wifi** que el teléfono:

```bash
npx http-server -p 8080
```

Y en el teléfono abrí `http://<ip-de-tu-computadora>:8080`. Sirve para probarla, pero para instalarla como PWA de forma estable (con caché offline) conviene una URL HTTPS fija como GitHub Pages.

## Estructura

```
index.html              shell de la app
css/styles.css          estilos (tema claro/oscuro, layout)
js/app.js                lógica: fetch a Open-Meteo, render, ubicaciones, ajustes
js/weather-meta.js       mapeo de códigos de clima (WMO) a íconos/etiquetas en español
manifest.webmanifest    metadata de instalación (íconos, nombre, colores)
sw.js                    service worker: caché del shell + caché de la última respuesta del clima
icons/                   íconos de la app (192, 512, maskable, apple-touch-icon)
```

## Ideas para sumar después

- **Alertas meteorológicas** (viento fuerte, calor extremo) vía notificaciones push — requiere un backend liviano porque el navegador debe estar "suscrito".
- **Widget de pantalla de inicio**: no es posible con una PWA pura; requeriría pasar a una app nativa (React Native / Kotlin / Swift).
- **Radar de lluvia** (mapa de precipitación en tiempo real) usando capas de RainViewer o Open-Meteo.
- **Comparar varias ciudades** en una sola pantalla (útil si viajás seguido).
