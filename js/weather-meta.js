// Mapeo de codigos WMO (Open-Meteo) a icono, etiqueta y grupo visual
const WEATHER_META = {
  0:  { label: 'Despejado',            icon: '☀️', group: 'clear' },
  1:  { label: 'Mayormente despejado', icon: '🌤️', group: 'clear' },
  2:  { label: 'Parcialmente nublado', icon: '⛅',  group: 'clouds' },
  3:  { label: 'Nublado',              icon: '☁️',  group: 'clouds' },
  45: { label: 'Niebla',               icon: '🌫️', group: 'fog' },
  48: { label: 'Niebla con escarcha',  icon: '🌫️', group: 'fog' },
  51: { label: 'Llovizna ligera',      icon: '🌦️', group: 'rain' },
  53: { label: 'Llovizna moderada',    icon: '🌦️', group: 'rain' },
  55: { label: 'Llovizna intensa',     icon: '🌧️', group: 'rain' },
  56: { label: 'Llovizna helada',      icon: '🌧️', group: 'rain' },
  57: { label: 'Llovizna helada intensa', icon: '🌧️', group: 'rain' },
  61: { label: 'Lluvia ligera',        icon: '🌧️', group: 'rain' },
  63: { label: 'Lluvia moderada',      icon: '🌧️', group: 'rain' },
  65: { label: 'Lluvia intensa',       icon: '🌧️', group: 'rain' },
  66: { label: 'Lluvia helada',        icon: '🌧️', group: 'rain' },
  67: { label: 'Lluvia helada intensa', icon: '🌧️', group: 'rain' },
  71: { label: 'Nieve ligera',         icon: '🌨️', group: 'snow' },
  73: { label: 'Nieve moderada',       icon: '🌨️', group: 'snow' },
  75: { label: 'Nieve intensa',        icon: '❄️',  group: 'snow' },
  77: { label: 'Granizo de nieve',     icon: '❄️',  group: 'snow' },
  80: { label: 'Chubascos ligeros',    icon: '🌦️', group: 'rain' },
  81: { label: 'Chubascos moderados',  icon: '🌧️', group: 'rain' },
  82: { label: 'Chubascos violentos',  icon: '⛈️',  group: 'storm' },
  85: { label: 'Chubascos de nieve',   icon: '🌨️', group: 'snow' },
  86: { label: 'Chubascos de nieve intensos', icon: '❄️', group: 'snow' },
  95: { label: 'Tormenta eléctrica',   icon: '⛈️',  group: 'storm' },
  96: { label: 'Tormenta con granizo', icon: '⛈️',  group: 'storm' },
  99: { label: 'Tormenta con granizo intensa', icon: '⛈️', group: 'storm' },
};

function weatherMeta(code) {
  return WEATHER_META[code] || { label: 'Sin datos', icon: '❔', group: 'clouds' };
}

const DIAS_SEMANA = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const DIAS_SEMANA_LARGO = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function uvLabel(uv) {
  if (uv == null) return { text: '—', level: '' };
  if (uv < 3) return { text: 'Bajo', level: 'low' };
  if (uv < 6) return { text: 'Moderado', level: 'mid' };
  if (uv < 8) return { text: 'Alto', level: 'high' };
  if (uv < 11) return { text: 'Muy alto', level: 'vhigh' };
  return { text: 'Extremo', level: 'extreme' };
}

function aqiLabel(aqi) {
  if (aqi == null) return { text: '—', level: '' };
  if (aqi <= 50) return { text: 'Buena', level: 'low' };
  if (aqi <= 100) return { text: 'Moderada', level: 'mid' };
  if (aqi <= 150) return { text: 'Dañina (sensibles)', level: 'high' };
  if (aqi <= 200) return { text: 'Dañina', level: 'vhigh' };
  return { text: 'Muy dañina', level: 'extreme' };
}

function windDir(deg) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  return dirs[Math.round(deg / 45) % 8];
}
