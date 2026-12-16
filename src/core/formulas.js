/**
 * Fórmulas de balance de Órbita Cero: Dominio Orbital.
 * Fuente: GDD v1.0, sección 8 y Apéndice A.
 * Todas las funciones son puras y deterministas.
 */

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * Redondeo de costes: el GDD redondea "a la decena más cercana", pero su tabla
 * de ejemplo (Hidroponía) usa 155 para el nivel 2. Para reproducir la tabla se
 * redondea a múltiplos de 5 por debajo de 200 y a múltiplos de 10 a partir de 200.
 */
export function roundCost(value) {
  if (value < 200) return Math.round(value / 5) * 5;
  return Math.round(value / 10) * 10;
}

/** A.1 coste(n) = coste_base × 1,55^(n−1). n = nivel objetivo. */
export function costForLevel(baseCost, level) {
  if (level <= 0) return 0;
  return roundCost(baseCost * Math.pow(1.55, level - 1));
}

/** A.2 tiempo(n) = tiempo_base × 1,48^(n−1) × (1 − bonificación_investigación). */
export function timeForLevel(baseTimeSeconds, level, researchBonus = 0) {
  if (level <= 0) return 0;
  return baseTimeSeconds * Math.pow(1.48, level - 1) * (1 - clamp(researchBonus, 0, 0.8));
}

/** A.3 prod(n) = prod_base × 1,38^(n−1). */
export function productionAt(baseProduction, level, multiplier = 1) {
  if (level <= 0) return 0;
  return baseProduction * Math.pow(1.38, level - 1) * multiplier;
}

/** A.4 capacidad(n) = 2.000 × 1,45^(n−1). */
export function storageCapacity(level) {
  if (level <= 0) return 0;
  return 2000 * Math.pow(1.45, level - 1);
}

/** A.4 fracción protegida = min(0,10 + 0,015 × n, 0,40). */
export function protectedFraction(level) {
  return Math.min(0.10 + 0.015 * level, 0.40);
}

/** A.6 tiempo = Σ(distancia_tramo / velocidad_convoy) × modificador_clima. */
export function travelTimeHours(distance, speed = 100, climateModifier = 1) {
  return (distance / speed) * climateModifier;
}

/** A.7 combustible = distancia × tamaño_flota × 0,02. */
export function fuelForTravel(distance, fleetSize) {
  return distance * fleetSize * 0.02;
}

/** A.9 influencia = puestos×10 + rutas×4 + flotas×2 + tratados×3 − sabotajes×5. */
export function influenceValue({
  outposts = 0,
  activeRoutes = 0,
  stationedFleets = 0,
  treaties = 0,
  sabotages = 0,
} = {}) {
  return outposts * 10 + activeRoutes * 4 + stationedFleets * 2 + treaties * 3 - sabotages * 5;
}

/** A.10 botín de asedio = recursos_no_protegidos × 0,20 × factor_diferencia (0,3–1,0). */
export function siegeLoot(unprotectedResources, differenceFactor) {
  return unprotectedResources * 0.20 * clamp(differenceFactor, 0.3, 1.0);
}

/** 9.4 / A.10 tope de saqueo de un convoy interceptado: 30 % de la carga. */
export function convoyLoot(cargo) {
  return cargo * 0.30;
}

/** A.10 recursos protegidos y no protegidos del almacén. */
export function protectedAmount(total, warehouseLevel) {
  return total * protectedFraction(warehouseLevel);
}

export function unprotectedAmount(total, warehouseLevel) {
  return total * (1 - protectedFraction(warehouseLevel));
}

/** A.11 coste_cristales = ceil(min_restantes / 6) × (1 + 0,15 × compras_hoy). */
export function speedupCost(remainingMinutes, purchasesToday = 0) {
  if (remainingMinutes <= 0) return 0;
  const raw = Math.ceil(remainingMinutes / 6) * (1 + 0.15 * purchasesToday);
  return Math.ceil(raw);
}

/** A.11 tope diario de 2.880 minutos acelerables por jugador. */
export const DAILY_SPEEDUP_CAP_MINUTES = 2880;

/** Curva de progresión económica de referencia del GDD (sección 8.7). */
export const GDD_PROGRESSION_CURVE = [
  { day: 1, commandLevel: 3, productionPerHour: 300 },
  { day: 3, commandLevel: 6, productionPerHour: 900 },
  { day: 7, commandLevel: 10, productionPerHour: 2500 },
  { day: 14, commandLevel: 15, productionPerHour: 7000 },
  { day: 30, commandLevel: 22, productionPerHour: 20000 },
  { day: 56, commandLevel: 30, productionPerHour: 55000 },
];
