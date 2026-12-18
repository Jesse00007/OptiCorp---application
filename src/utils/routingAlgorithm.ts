import { Order, Warehouse } from '../types/opticorp';

export const ROUTING_DEPOTS = [
  'WH-OPT-HQ',
  'WH-URB-01',
  'WH-NFB-01',
  'WH-PLO-01',
  'WH-TIM-01',
  'WH-ZAR-01',
] as const;

export const STOCK_RUN_QTY = 50;
export const ROUTE_INF = 9999999999999.0;

export interface LoadedOrder {
  order: Order;
  itemName: string;
  weight: number;
  volume: number;
  city: string;
  warehouseId: string;
}

export interface RouteStop {
  stopNumber: number;
  warehouseId: string;
  brandId: string;
  locationName: string;
  x: number;
  y: number;
  pathIds: string[];
  pathText: string;
  legDistance: number;
  runningDistance: number;
  orderCount: number;
  isStockRun: boolean;
}

export interface RouteResult {
  depots: Warehouse[];
  matrix: number[][];
  stops: RouteStop[];
  totalDistance: number;
  reportLines: string[];
  routeComplete: boolean;
}

export function isDepot(warehouseId: string): boolean {
  return (ROUTING_DEPOTS as readonly string[]).includes(warehouseId);
}

export function cityToWarehouse(city: string): string {
  switch (city) {
    case 'Pretoria':
    case 'Johannesburg':
      return 'WH-OPT-HQ';
    case 'Durban':
      return 'WH-PLO-01';
    case 'Nelspruit':
      return 'WH-NFB-01';
    case 'Cape Town':
      return 'WH-ZAR-01';
    case 'Port Elizabeth':
      return 'WH-TIM-01';
    case 'Bloemfontein':
      return 'WH-URB-01';
    default:
      return 'WH-OPT-HQ';
  }
}

export function getDepotWarehouses(warehouses: Warehouse[]): Warehouse[] {
  return warehouses.filter((w) => isDepot(w.WarehouseID)).slice(0, ROUTING_DEPOTS.length);
}

export function buildRoadGraph(depots: Warehouse[]): number[][] {
  const n = depots.length;
  const graph: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 0 : ROUTE_INF))
  );

  const indexOf = (id: string) => depots.findIndex((d) => d.WarehouseID === id);
  const addRoad = (fromId: string, toId: string) => {
    const i = indexOf(fromId);
    const j = indexOf(toId);
    if (i === -1 || j === -1) return;
    const dist = Math.hypot(
      depots[i].X_Coordinates - depots[j].X_Coordinates,
      depots[i].Y_Coordinates - depots[j].Y_Coordinates
    );
    graph[i][j] = dist;
    graph[j][i] = dist;
  };

  addRoad('WH-OPT-HQ', 'WH-URB-01');
  addRoad('WH-OPT-HQ', 'WH-NFB-01');
  addRoad('WH-OPT-HQ', 'WH-ZAR-01');
  addRoad('WH-NFB-01', 'WH-URB-01');
  addRoad('WH-NFB-01', 'WH-PLO-01');
  addRoad('WH-PLO-01', 'WH-URB-01');
  addRoad('WH-URB-01', 'WH-TIM-01');

  return graph;
}

function dijkstra(graph: number[][], source: number): { dist: number[]; prev: number[] } {
  const n = graph.length;
  const dist = Array(n).fill(ROUTE_INF);
  const prev = Array(n).fill(-1);
  const visited = Array(n).fill(false);

  dist[source] = 0;

  for (let count = 0; count < n - 1; count++) {
    let min = ROUTE_INF;
    let u = -1;
    for (let i = 0; i < n; i++) {
      if (!visited[i] && dist[i] < min) {
        min = dist[i];
        u = i;
      }
    }
    if (u === -1) break;
    visited[u] = true;

    for (let v = 0; v < n; v++) {
      if (
        !visited[v] &&
        graph[u][v] < ROUTE_INF &&
        dist[u] < ROUTE_INF &&
        dist[u] + graph[u][v] < dist[v]
      ) {
        dist[v] = dist[u] + graph[u][v];
        prev[v] = u;
      }
    }
  }

  return { dist, prev };
}

function buildPath(depots: Warehouse[], prev: number[], target: number): string[] {
  const path: string[] = [depots[target].WarehouseID];
  let curr = target;
  while (prev[curr] !== -1) {
    curr = prev[curr];
    path.unshift(depots[curr].WarehouseID);
  }
  return path;
}

export function optimiseRoute(
  warehouses: Warehouse[],
  loadedOrders: LoadedOrder[],
  vehicleId: string
): RouteResult | { error: string } {
  const depots = getDepotWarehouses(warehouses);
  const matrix = buildRoadGraph(depots);
  const originIdx = depots.findIndex((d) => d.WarehouseID === 'WH-OPT-HQ');

  if (originIdx === -1) {
    return { error: 'The national hub (WH-OPT-HQ) could not be found in warehouses.' };
  }

  const visited = Array(depots.length).fill(false);
  visited[originIdx] = true;
  let current = originIdx;
  let runningTotal = 0;
  const stops: RouteStop[] = [];

  const reportLines: string[] = [
    '=================================================',
    '     OPTICORP DELIVERY ROUTE CALCULATION',
    '=================================================',
    `Vehicle    : ${vehicleId}`,
    `Origin     : ${depots[originIdx].WarehouseID}  (${depots[originIdx].X_Coordinates}, ${depots[originIdx].Y_Coordinates})`,
    'Algorithm  : Dijkstra + nearest neighbour',
    '-------------------------------------------------',
    '',
  ];

  for (let step = 1; step < depots.length; step++) {
    const { dist, prev } = dijkstra(matrix, current);
    let min = ROUTE_INF;
    let best = -1;
    for (let k = 0; k < depots.length; k++) {
      if (!visited[k] && dist[k] < min) {
        min = dist[k];
        best = k;
      }
    }

    if (best === -1) {
      reportLines.push('*** Remaining depots are unreachable ***');
      break;
    }

    runningTotal += min;
    const pathIds = buildPath(depots, prev, best);
    const pathText = pathIds.join(' -> ');
    const orderCount = loadedOrders.filter(
      (o) => o.warehouseId === depots[best].WarehouseID
    ).length;

    stops.push({
      stopNumber: stops.length + 1,
      warehouseId: depots[best].WarehouseID,
      brandId: depots[best].BrandID,
      locationName: depots[best].Location_Name,
      x: depots[best].X_Coordinates,
      y: depots[best].Y_Coordinates,
      pathIds,
      pathText,
      legDistance: min,
      runningDistance: runningTotal,
      orderCount,
      isStockRun: orderCount === 0,
    });

    reportLines.push(`STOP ${stops.length}: ${depots[best].WarehouseID}`);
    reportLines.push(`   Route     : ${pathText}`);
    reportLines.push(`   Leg       : ${min.toFixed(1)} km`);
    reportLines.push(`   Running   : ${runningTotal.toFixed(1)} km`);
    if (orderCount > 0) {
      reportLines.push(`   Purpose   : DELIVERY (${orderCount} order(s))`);
    } else {
      reportLines.push(
        `   Purpose   : STOCK RUN - collect ${STOCK_RUN_QTY} units of ${depots[best].BrandID}`
      );
    }
    reportLines.push('');

    visited[best] = true;
    current = best;
  }

  reportLines.push('-------------------------------------------------');
  reportLines.push(`TOTAL ROUTE DISTANCE : ${runningTotal.toFixed(1)} km`);
  reportLines.push(`STOPS                : ${stops.length}`);
  reportLines.push('=================================================');
  reportLines.push('Nearest neighbour is a heuristic: it gives an');
  reportLines.push('efficient route, not a guaranteed optimum.');

  return {
    depots,
    matrix,
    stops,
    totalDistance: runningTotal,
    reportLines,
    routeComplete: stops.length === depots.length - 1,
  };
}

export function generateManifestLines(
  vehicleId: string,
  loadedOrders: LoadedOrder[],
  stops: RouteStop[],
  totalWeight: number,
  totalVolume: number,
  totalDistance: number
): string[] {
  const now = new Date();
  const stamp = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(
    now.getDate()
  ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;

  const lines: string[] = [
    '=================================================',
    '      OPTICORP OFFICIAL DISPATCH MANIFEST',
    '=================================================',
    `Vehicle    : ${vehicleId}`,
    `Date       : ${stamp}`,
    'Origin     : WH-OPT-HQ (National Hub)',
    `Total load : ${totalWeight.toFixed(2)} kg / ${totalVolume.toFixed(2)} l`,
    `Distance   : ${totalDistance.toFixed(1)} km`,
    '-------------------------------------------------',
  ];

  for (const stop of stops) {
    lines.push('');
    lines.push(`STOP ${stop.stopNumber}: ${stop.warehouseId}`);
    const ordersHere = loadedOrders.filter((o) => o.warehouseId === stop.warehouseId);
    if (ordersHere.length === 0) {
      lines.push('   *** STOCK RUN - no deliveries at this depot ***');
      lines.push(`   Collect ${STOCK_RUN_QTY} units of brand ${stop.brandId}`);
    } else {
      for (const item of ordersHere) {
        lines.push(
          `   ${item.order.OrderID}  x${item.order.Quantity}  ${item.itemName}  (${item.city})`
        );
      }
    }
  }

  lines.push('');
  lines.push('-------------------------------------------------');
  lines.push(`Orders on board : ${loadedOrders.length}`);
  lines.push('=================================================');

  return lines;
}
