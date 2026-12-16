/**
 * Datos de diseño de Órbita Cero: Dominio Orbital.
 * Valores base tomados del GDD v1.0; los huecos no especificados se marcan
 * como "supuesto de prototipo" en el README.
 */

export const RESOURCES = {
  metal: { name: 'Metal', icon: '⛏️', color: '#9fb3c8', short: 'Metal' },
  crystal: { name: 'Cristal', icon: '💎', color: '#4cc9f0', short: 'Cristal' },
  food: { name: 'Alimento', icon: '🌿', color: '#74c69d', short: 'Alim.' },
  fuel: { name: 'Combustible', icon: '🔥', color: '#ff9f1c', short: 'Comb.' },
  energy: { name: 'Energía', icon: '⚡', color: '#ffd166', short: 'Energía' },
  biomaterial: { name: 'Biomateriales', icon: '🧬', color: '#95d5b2', short: 'Biomat.' },
  components: { name: 'Componentes', icon: '⚙️', color: '#b8c0ff', short: 'Comp.' },
  influence: { name: 'Influencia', icon: '✦', color: '#c77dff', short: 'Influencia' },
  credits: { name: 'Créditos orbitales', icon: '🪙', color: '#ffd60a', short: 'Créditos' },
  timeCrystals: { name: 'Cristales de Tiempo', icon: '⏳', color: '#f72585', short: 'C. Tiempo' },
  artifacts: { name: 'Artefactos', icon: '🔮', color: '#e0aaff', short: 'Artefactos' },
  victory: { name: 'Puntos de victoria', icon: '🏆', color: '#ffd60a', short: 'Victoria' },
};

/** Recursos que muestra la cabecera (GDD 16.2). */
export const BASIC_RESOURCES = ['metal', 'crystal', 'food', 'fuel', 'energy'];

/** Recursos limitados por la capacidad del Almacén. */
export const CAPPED_RESOURCES = [
  'metal',
  'crystal',
  'food',
  'fuel',
  'energy',
  'biomaterial',
  'components',
];

/** Orden de presentación de recursos en paneles secundarios. */
export const EXTRA_RESOURCES = ['biomaterial', 'components', 'influence', 'credits', 'timeCrystals', 'artifacts'];

export const FACTIONS = {
  cartografos: {
    id: 'cartografos',
    name: 'Cartógrafos del Alba',
    color: '#2ec4b6',
    icon: '🧭',
    style: 'Exploración y diplomacia',
    bonusText: '+5% velocidad de exploración y +5% efectividad diplomática',
    bonus: { explore: 0.05, diplomacy: 0.05 },
  },
  cultivadores: {
    id: 'cultivadores',
    name: 'Cultivadores Verdes',
    color: '#74c69d',
    icon: '🌱',
    style: 'Producción biológica',
    bonusText: '+5% producción de alimento y biomateriales',
    bonus: { food: 0.05, biomaterial: 0.05 },
  },
  guardia: {
    id: 'guardia',
    name: 'Guardia Ámbar',
    color: '#ff9f1c',
    icon: '🛡️',
    style: 'Defensa y combate',
    bonusText: '+5% defensa de estación',
    bonus: { defense: 0.05 },
  },
  gremio: {
    id: 'gremio',
    name: 'Gremio del Hangar',
    color: '#ffd166',
    icon: '📦',
    style: 'Comercio y logística',
    bonusText: '+5% capacidad de carga de convoyes',
    bonus: { convoyCapacity: 0.05 },
  },
};

export const AREAS = {
  puente: {
    id: 'puente',
    name: 'Puente de mando',
    subtitle: 'Comando y diplomacia',
    icon: '🛰️',
    palette: 'linear-gradient(135deg, #0b2545 0%, #13315c 45%, #1b4965 100%)',
    accent: '#ffd166',
    blurb: 'Consolas, ventanales al planeta y el laboratorio que impulsa tu imperio.',
  },
  corredor: {
    id: 'corredor',
    name: 'Corredor de emergencia',
    subtitle: 'Defensa y seguridad',
    icon: '🚨',
    palette: 'linear-gradient(135deg, #2b0a0a 0%, #4a1515 50%, #1c1010 100%)',
    accent: '#ff6b35',
    blurb: 'Compuertas reforzadas y escudos para resistir mientras no estás.',
  },
  invernadero: {
    id: 'invernadero',
    name: 'Invernadero y biolaboratorio',
    subtitle: 'Producción biológica',
    icon: '🌿',
    palette: 'linear-gradient(135deg, #0b3d2e 0%, #145a41 50%, #1d6b52 100%)',
    accent: '#95d5b2',
    blurb: 'Cultivos hidropónicos y biomasa: la base de tu economía viva.',
  },
  hangar: {
    id: 'hangar',
    name: 'Hangar de carga',
    subtitle: 'Logística y flota',
    icon: '🏗️',
    palette: 'linear-gradient(135deg, #2f2a22 0%, #4a3f2b 50%, #5c4a26 100%)',
    accent: '#ffd166',
    blurb: 'Almacenes, astillero y muelles: el motor logístico de la estación.',
  },
};

export const AREA_ORDER = ['puente', 'corredor', 'invernadero', 'hangar'];

/**
 * Edificios (GDD 7.6). Los costes y tiempos base son supuestos de prototipo
 * calibrados con las fórmulas del Apéndice A y los hitos de 7.5.
 */
export const BUILDINGS = {
  command: {
    id: 'command',
    name: 'Consola de Mando',
    area: 'puente',
    icon: '🛰️',
    maxLevel: 30,
    baseCost: { metal: 120, crystal: 40 },
    baseTime: 180,
    prod: { energy: 30 },
    desc: 'Nivel de estación; desbloquea el resto de mejoras y genera Energía.',
    effect: (lvl) => `Energía ${Math.round(30 * Math.pow(1.38, Math.max(0, lvl - 1)))}/h · límite de edificios ${lvl + 1}`,
  },
  comms: {
    id: 'comms',
    name: 'Sala de Comunicaciones',
    area: 'puente',
    icon: '📡',
    maxLevel: 20,
    baseCost: { metal: 120, crystal: 50 },
    baseTime: 150,
    desc: 'Límite de tratados activos y coordinación diplomática.',
    effect: (lvl) => (lvl > 0 ? `Tratados activos: ${Math.floor(lvl / 2) + 1}` : 'Sin construir'),
  },
  lab: {
    id: 'lab',
    name: 'Laboratorio de Investigación',
    area: 'puente',
    icon: '🔬',
    maxLevel: 25,
    baseCost: { metal: 160, crystal: 80 },
    baseTime: 180,
    desc: 'Acelera la investigación y desbloquea el árbol tecnológico.',
    effect: (lvl) => (lvl > 0 ? `Velocidad de investigación +${Math.round(lvl * 2)}%` : 'Sin construir · necesario para investigar'),
  },
  gates: {
    id: 'gates',
    name: 'Compuertas Blindadas',
    area: 'corredor',
    icon: '🛡️',
    maxLevel: 20,
    baseCost: { metal: 150, crystal: 30 },
    baseTime: 150,
    desc: 'Defensa base de la estación: reduce el daño recibido en combate.',
    effect: (lvl) => (lvl > 0 ? `Reducción de daño +${Math.round(lvl * 2)}%` : 'Sin construir'),
  },
  shieldGen: {
    id: 'shieldGen',
    name: 'Generador de Escudos',
    area: 'corredor',
    icon: '🔆',
    maxLevel: 20,
    baseCost: { metal: 180, crystal: 90 },
    baseTime: 210,
    desc: 'Potencia y duración de los escudos tácticos; reduce su coste en Cristal.',
    effect: (lvl) => (lvl > 0 ? `Descuento de escudo táctico ${Math.min(30, lvl * 2)}%` : 'Sin construir'),
  },
  hydro: {
    id: 'hydro',
    name: 'Cultivos Hidropónicos',
    area: 'invernadero',
    icon: '🌱',
    maxLevel: 25,
    baseCost: { metal: 100 },
    baseTime: 90,
    instantFirstLevel: true,
    prod: { food: 20 },
    desc: 'Producción de Alimento. El primer nivel es instantáneo (tutorial, GDD 17.2).',
    effect: (lvl) => (lvl > 0 ? `Alimento ${Math.round(20 * Math.pow(1.38, lvl - 1))}/h` : 'Sin construir · primer nivel instantáneo'),
  },
  genetics: {
    id: 'genetics',
    name: 'Laboratorio Genético',
    area: 'invernadero',
    icon: '🧬',
    maxLevel: 20,
    baseCost: { metal: 180, crystal: 80 },
    baseTime: 240,
    prod: { biomaterial: 8 },
    desc: 'Produce Biomateriales para investigación y tecnología avanzada.',
    effect: (lvl) => (lvl > 0 ? `Biomateriales ${Math.round(8 * Math.pow(1.38, lvl - 1))}/h` : 'Sin construir'),
  },
  warehouse: {
    id: 'warehouse',
    name: 'Almacén',
    area: 'hangar',
    icon: '📦',
    maxLevel: 25,
    baseCost: { metal: 160, crystal: 30 },
    baseTime: 150,
    desc: 'Capacidad de almacenamiento y fracción protegida frente a saqueos.',
    effect: (lvl) => {
      const cap = 2000 * Math.pow(1.45, Math.max(0, lvl - 1));
      const pct = Math.min(0.10 + 0.015 * lvl, 0.40) * 100;
      return lvl > 0 ? `Capacidad ${Math.round(cap).toLocaleString('es')} · ${pct.toFixed(1)}% protegido` : 'Sin construir';
    },
  },
  shipyard: {
    id: 'shipyard',
    name: 'Astillero',
    area: 'hangar',
    icon: '🚀',
    maxLevel: 25,
    baseCost: { metal: 200, crystal: 60 },
    baseTime: 210,
    desc: 'Permite construir naves y acelera su producción.',
    effect: (lvl) => (lvl > 0 ? `Naves disponibles · velocidad +${Math.round(lvl * 2)}%` : 'Sin construir · necesario para naves'),
  },
  dock: {
    id: 'dock',
    name: 'Muelle de Convoyes',
    area: 'hangar',
    icon: '🚚',
    maxLevel: 20,
    baseCost: { metal: 140, crystal: 40 },
    baseTime: 150,
    desc: 'Rutas comerciales simultáneas activas.',
    effect: (lvl) => (lvl > 0 ? `Rutas simultáneas: ${lvl}` : 'Sin construir'),
  },
};

export const BUILDING_ORDER = [
  'command',
  'comms',
  'lab',
  'gates',
  'shieldGen',
  'hydro',
  'genetics',
  'warehouse',
  'shipyard',
  'dock',
];

/** Cadenas de producción (GDD 8.4): se implementa la cadena de Componentes. */
export const RECIPES = {
  components: {
    id: 'components',
    name: 'Componentes',
    icon: '⚙️',
    inputs: { metal: 2, crystal: 1 },
    output: { components: 1 },
    timeSec: 600,
    desc: '2 Metal + 1 Cristal → 1 Componente',
  },
};

/** Árbol tecnológico reducido a 4 nodos clave para el prototipo (GDD 12.2). */
export const TECHS = {
  cartografia: {
    id: 'cartografia',
    name: 'Cartografía avanzada',
    branch: 'Comando',
    icon: '🗺️',
    desc: '+10% a la producción de las rutas comerciales.',
    cost: { crystal: 80 },
    timeSec: 300,
  },
  hidroponia: {
    id: 'hidroponia',
    name: 'Hidroponía eficiente',
    branch: 'Biología',
    icon: '🌱',
    desc: '+15% a la producción de Alimento.',
    cost: { crystal: 100, biomaterial: 20 },
    timeSec: 480,
  },
  blindaje: {
    id: 'blindaje',
    name: 'Blindaje reforzado',
    branch: 'Defensa',
    icon: '🛡️',
    desc: '+10% de reducción de daño en defensa.',
    cost: { crystal: 120, components: 10 },
    timeSec: 600,
  },
  logistica: {
    id: 'logistica',
    name: 'Rutas múltiples',
    branch: 'Logística',
    icon: '🧭',
    desc: '+1 ruta comercial simultánea.',
    cost: { crystal: 150, components: 12 },
    timeSec: 900,
  },
};

export const TECH_ORDER = ['cartografia', 'hidroponia', 'blindaje', 'logistica'];

/** Naves (GDD 10.2). Estadísticas numéricas = supuesto de prototipo. */
export const SHIP_TYPES = ['caza', 'bombardero', 'crucero', 'escolta', 'transporte', 'ingeniero'];

export const SHIPS = {
  caza: {
    id: 'caza',
    name: 'Caza',
    icon: '🚀',
    role: 'Daño rápido',
    strongVs: 'bombardero',
    attack: 12,
    hull: 34,
    shield: 6,
    value: 60,
    cost: { metal: 60, crystal: 10 },
    timeSec: 30,
    desc: 'Fuerte contra bombarderos, frágil ante cruceros.',
  },
  bombardero: {
    id: 'bombardero',
    name: 'Bombardero',
    icon: '💥',
    role: 'Daño a estructuras',
    strongVs: 'crucero',
    attack: 24,
    hull: 42,
    shield: 0,
    value: 110,
    cost: { metal: 100, crystal: 25, components: 4 },
    timeSec: 60,
    desc: 'Destruye escudos y torretas; débil ante cazas.',
  },
  crucero: {
    id: 'crucero',
    name: 'Crucero',
    icon: '🛸',
    role: 'Tanque y apoyo',
    strongVs: 'caza',
    attack: 26,
    hull: 110,
    shield: 28,
    value: 200,
    cost: { metal: 180, crystal: 50, components: 8 },
    timeSec: 120,
    desc: 'Resiste cazas; lento y caro, débil ante bombarderos.',
  },
  escolta: {
    id: 'escolta',
    name: 'Escolta',
    icon: '🛡️',
    role: 'Protección de convoyes',
    strongVs: null,
    attack: 7,
    hull: 28,
    shield: 6,
    value: 50,
    cost: { metal: 50, crystal: 10 },
    timeSec: 25,
    desc: 'Reduce la interceptación de convoyes.',
  },
  transporte: {
    id: 'transporte',
    name: 'Transporte',
    icon: '📦',
    role: 'Carga',
    strongVs: null,
    attack: 0,
    hull: 24,
    shield: 0,
    value: 40,
    cargo: 500,
    cost: { metal: 70, crystal: 0 },
    timeSec: 40,
    desc: 'Gran capacidad de carga; indefenso.',
  },
  ingeniero: {
    id: 'ingeniero',
    name: 'Ingeniero',
    icon: '🔧',
    role: 'Reparación y captura',
    strongVs: null,
    attack: 3,
    hull: 26,
    shield: 2,
    value: 70,
    cost: { metal: 80, crystal: 20 },
    timeSec: 45,
    desc: 'Repara en combate y captura puestos.',
  },
};

/** Multiplicadores piedra-papel-tijera suave (GDD 10.2). */
export const CLASS_MULTIPLIER = {
  advantage: 1.25,
  neutral: 1.0,
  disadvantage: 0.8,
};

/** Tipos de nodo del mapa (GDD 6.2). */
export const NODE_TYPES = {
  station: { label: 'Estación de jugador', icon: '🏠', color: '#ffd166', yieldText: 'Base principal' },
  asteroid: { label: 'Asteroide minero', icon: '☄️', color: '#9fb3c8', yield: { metal: 40 }, yieldText: 'Metal 40/h' },
  nebula: { label: 'Nebulosa de gas', icon: '🌫️', color: '#ff9f1c', yield: { fuel: 30 }, yieldText: 'Combustible 30/h' },
  crystal: { label: 'Campo de cristal', icon: '💎', color: '#4cc9f0', yield: { crystal: 26 }, yieldText: 'Cristal 26/h' },
  anomaly: { label: 'Anomalía', icon: '🌀', color: '#c77dff', yield: { crystal: 18 }, yieldText: 'Cristal 18/h' },
  outpost: { label: 'Puesto avanzado', icon: '📡', color: '#80ed99', yield: { influence: 10 }, yieldText: 'Influencia 10/h' },
  market: { label: 'Mercado neutral', icon: '⚖️', color: '#ffd166', yield: { credits: 20 }, yieldText: 'Créditos 20/h' },
  relic: { label: 'Reliquia', icon: '🏺', color: '#f72585', yield: { victory: 1 }, yieldText: 'Puntos de victoria 1/h' },
};

/**
 * Mapa de la Franja Cero: 1 región de 15 sectores (el MVP del GDD pide 20;
 * el prototipo usa 15 para mantener el mapa legible en pantalla móvil).
 * Coordenadas en un viewBox 360 × 460.
 */
export const MAP_NODES = [
  { id: 'home', name: 'Estación Génesis', type: 'station', x: 180, y: 235, links: ['n1', 'n2', 'n3', 'n4'], owner: 'player' },
  { id: 'n1', name: 'Cinturón Ferroso', type: 'asteroid', x: 92, y: 162, links: ['home', 'n5', 'n10'], owner: 'neutral' },
  { id: 'n2', name: 'Nebulosa Ámbar', type: 'nebula', x: 270, y: 150, links: ['home', 'n5', 'n6', 'n14'], owner: 'neutral' },
  { id: 'n3', name: 'Cristal Prisma', type: 'crystal', x: 74, y: 288, links: ['home', 'n9', 'n10', 'n12'], owner: 'neutral' },
  { id: 'n4', name: 'Puesto Vigía', type: 'outpost', x: 292, y: 278, links: ['home', 'n6', 'n7', 'n9'], owner: 'neutral' },
  { id: 'n5', name: 'Anomalía Eco', type: 'anomaly', x: 184, y: 98, links: ['n1', 'n2', 'n13'], owner: 'neutral' },
  { id: 'n6', name: 'Roca Muerta', type: 'asteroid', x: 336, y: 188, links: ['n2', 'n4', 'n11', 'n14'], owner: 'pirate' },
  { id: 'n7', name: 'Mercado Delta', type: 'market', x: 262, y: 362, links: ['n4', 'n9', 'n11', 'n15'], owner: 'neutral' },
  { id: 'n8', name: 'Reliquia Sur', type: 'relic', x: 134, y: 396, links: ['n3', 'n9'], owner: 'neutral' },
  { id: 'n9', name: 'Cinturón Sur', type: 'asteroid', x: 200, y: 326, links: ['n3', 'n4', 'n7', 'n8', 'n15'], owner: 'neutral' },
  { id: 'n10', name: 'Nebulosa Fría', type: 'nebula', x: 34, y: 204, links: ['n1', 'n3', 'n13'], owner: 'pirate' },
  { id: 'n11', name: 'Puesto Lejano', type: 'outpost', x: 342, y: 356, links: ['n6', 'n7'], owner: 'pirate' },
  { id: 'n12', name: 'Cristal Umbra', type: 'crystal', x: 36, y: 356, links: ['n3', 'n8'], owner: 'neutral' },
  { id: 'n13', name: 'Anomalía Norte', type: 'anomaly', x: 108, y: 48, links: ['n5', 'n10'], owner: 'pirate' },
  { id: 'n14', name: 'Roca Exterior', type: 'asteroid', x: 318, y: 84, links: ['n2', 'n6'], owner: 'pirate' },
  { id: 'n15', name: 'Reliquia Este', type: 'relic', x: 186, y: 430, links: ['n7', 'n9'], owner: 'neutral' },
];

export const MAP_NODE_BY_ID = Object.fromEntries(MAP_NODES.map((n) => [n.id, n]));

/** Guarniciones y botín de los sectores hostiles (supuesto de prototipo). */
export const PIRATE_SECTORS = {
  n6: {
    garrison: { caza: 6, bombardero: 2, crucero: 1 },
    loot: { metal: 300, crystal: 80, fuel: 120 },
    defenseReduction: 0.08,
  },
  n10: {
    garrison: { caza: 5, escolta: 2, bombardero: 2 },
    loot: { fuel: 280, metal: 120 },
    defenseReduction: 0.06,
  },
  n11: {
    garrison: { caza: 8, crucero: 2, bombardero: 2, ingeniero: 1 },
    loot: { crystal: 180, credits: 300, metal: 200 },
    defenseReduction: 0.12,
  },
  n13: {
    garrison: { caza: 10, crucero: 3, bombardero: 3 },
    loot: { crystal: 260, artifacts: 1 },
    defenseReduction: 0.12,
  },
  n14: {
    garrison: { caza: 12, crucero: 4, bombardero: 4 },
    loot: { metal: 500, crystal: 120, components: 20 },
    defenseReduction: 0.15,
  },
};

export const CLAIM_COST = { metal: 100, fuel: 30 };

/** 24 h consecutivas para consolidar el control de un sector (GDD 6.3). */
export const CONTROL_HOLD_MS = 24 * 3600 * 1000;

export const NEWBIE_SHIELD_MS = 7 * 24 * 3600 * 1000;
export const TACTICAL_SHIELD_HOURS = [8, 16, 24];
export const TACTICAL_SHIELD_CRYSTAL_COST = { 8: 40, 16: 60, 24: 80 };
export const TACTICAL_SHIELD_COOLDOWN_MS = 48 * 3600 * 1000;
export const POST_DEFEAT_SHIELD_MS = 6 * 3600 * 1000;
export const VACATION_NOTICE_MS = 12 * 3600 * 1000;
export const VACATION_MAX_DAYS = 14;
export const VACATION_PRODUCTION_MULT = 0.5;

export const MARKET_BASE_PRICES = { metal: 1.0, crystal: 2.6, food: 1.2, fuel: 1.8 };
export const MARKET_FLUCTUATION = 0.30;
export const MARKET_COMMISSION = 0.05;

export const DAY_MS = 24 * 3600 * 1000;
export const HOUR_MS = 3600 * 1000;
