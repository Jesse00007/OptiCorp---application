import React, { useMemo, useState } from 'react';
import { Order, Truck, User, Warehouse } from '../types/opticorp';
import { useOptiCorpDb } from '../data/dbContext';
import { PortalShell } from './PortalShell';
import {
  LoadedOrder,
  ROUTE_INF,
  RouteResult,
  buildRoadGraph,
  cityToWarehouse,
  generateManifestLines,
  getDepotWarehouses,
  optimiseRoute,
} from '../utils/routingAlgorithm';

type DispatcherTab = 'dashboard' | 'load' | 'routing' | 'delivery';

const TAB_LABELS: Record<DispatcherTab, string> = {
  dashboard: 'Overview',
  load: 'Load Calculation',
  routing: 'Route Optimisation',
  delivery: 'Delivery Execution',
};

interface DispatcherPortalProps {
  currentUser: User;
  onLogout: () => void;
}

export const DispatcherPortal: React.FC<DispatcherPortalProps> = ({
  currentUser,
  onLogout,
}) => {
  const {
    db,
    showAlert,
    showConfirm,
    dispatchVehicleOrders,
    completeVehicleDelivery,
  } = useOptiCorpDb();

  const [tab, setTab] = useState<DispatcherTab>('dashboard');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | 'Pending' | 'On Route' | 'Delivered'>('all');

  // Load Calculation state
  const [clickedTruck, setClickedTruck] = useState<Truck | null>(null);
  const [clickedOrder, setClickedOrder] = useState<Order | null>(null);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [loadedOrders, setLoadedOrders] = useState<LoadedOrder[]>([]);
  const [verifyStatus, setVerifyStatus] = useState<'none' | 'ok' | 'fail'>('none');

  // Routing state
  const [depots, setDepots] = useState<Warehouse[]>([]);
  const [matrix, setMatrix] = useState<number[][]>([]);
  const [mapReady, setMapReady] = useState(false);
  const [routeResult, setRouteResult] = useState<RouteResult | null>(null);
  const [routeReport, setRouteReport] = useState<string[]>([
    'Press "Optimise Routes" to run Dijkstra + Nearest Neighbour from WH-OPT-HQ.',
  ]);
  const [showMap, setShowMap] = useState(false);

  // Delivery state
  const [activeDispatchVehicle, setActiveDispatchVehicle] = useState<string>('');
  const [manifestLines, setManifestLines] = useState<string[]>([]);
  const [deliveryLog, setDeliveryLog] = useState<string[]>([]);
  const [replaying, setReplaying] = useState(false);

  const totalWeight = loadedOrders.reduce((s, o) => s + o.weight, 0);
  const totalVolume = loadedOrders.reduce((s, o) => s + o.volume, 0);

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'all') return db.orders;
    return db.orders.filter((o) => o.Status === orderStatusFilter);
  }, [db.orders, orderStatusFilter]);

  const handleSelectVehicle = () => {
    if (!clickedTruck) return showAlert('Please click a vehicle in the grid first.');
    const freshTruck =
      db.trucks.find((t) => t.VehicleID === clickedTruck.VehicleID) ?? clickedTruck;
    if (freshTruck.Status === 'Available') {
      setSelectedVehicleId(freshTruck.VehicleID);
      setVerifyStatus('none');
      showAlert(`Vehicle ${freshTruck.VehicleID} selected.`);
    } else {
      showAlert("This vehicle isn't available");
    }
  };

  const handleAddOrder = () => {
    if (!clickedOrder) return showAlert('Please select an order from the Orders grid first.');
    const freshOrder =
      db.orders.find((o) => o.OrderID === clickedOrder.OrderID) ?? clickedOrder;
    if (freshOrder.Status !== 'Pending') {
      if (freshOrder.Status === 'On Route') {
        showAlert('This Order cannot be added to the vehicle because it is already out for delivery.');
      } else {
        showAlert('This Order cannot be added to the vehicle because it has already been delivered.');
      }
      return;
    }
    if (loadedOrders.some((lo) => lo.order.OrderID === freshOrder.OrderID)) {
      showAlert(`Order ${freshOrder.OrderID} has already been added to this vehicle.`);
      return;
    }

    const inv = db.inventory.find((i) => i.ItemID === freshOrder.ItemID);
    const weight = (inv?.Weight ?? 0) * freshOrder.Quantity;
    const volume = (inv?.Volume ?? 0) * freshOrder.Quantity;
    const recipient = db.users.find((u) => u.UserID === freshOrder.UserID);
    const city = recipient?.City ?? '';
    const warehouseId = cityToWarehouse(city);

    setLoadedOrders((prev) => [
      ...prev,
      {
        order: freshOrder,
        itemName: inv?.Item_Name ?? freshOrder.ItemID,
        weight,
        volume,
        city,
        warehouseId,
      },
    ]);
    setRouteResult(null);
    setVerifyStatus('none');
  };

  const handleUndoOrder = () => {
    if (loadedOrders.length === 0) return showAlert('There are no orders to remove.');
    const last = loadedOrders[loadedOrders.length - 1];
    setLoadedOrders((prev) => prev.slice(0, -1));
    setRouteResult(null);
    setVerifyStatus('none');
    showAlert(`Removed order ${last.order.OrderID} from the load.`);
  };

  const handleVerifyLoad = () => {
    if (!selectedVehicleId) return showAlert('Please select a vehicle!');
    if (totalWeight === 0 && totalVolume === 0) {
      return showAlert('Vehicles cannot be empty! Please select orders to go out on delivery.');
    }
    const truck = db.trucks.find((t) => t.VehicleID === selectedVehicleId);
    if (!truck) return showAlert('Selected vehicle could not be found.');

    if (totalWeight <= truck.Max_Weight && totalVolume <= truck.Max_Volume) {
      setVerifyStatus('ok');
      showAlert('The order(s) are being processed. Details will be confirmed as soon as possible.');
    } else {
      setVerifyStatus('fail');
      showAlert(
        "Load error encountered: the load exceeds the vehicle's capacity. Please remove orders and try again."
      );
    }
  };

  const handleProceed = () => {
    if (loadedOrders.length === 0) return showAlert('There are no orders loaded.');
    const dList = getDepotWarehouses(db.warehouses);
    const mat = buildRoadGraph(dList);
    setDepots(dList);
    setMatrix(mat);
    setMapReady(true);
    setRouteResult(null);
    setRouteReport(['Delivery map built. Press "Optimise Routes" to compute the shortest circuit.']);
    setTab('routing');
  };

  const handleOptimiseRoutes = () => {
    if (!mapReady) return showAlert('Please press Proceed first to build the delivery map.');
    const res = optimiseRoute(db.warehouses, loadedOrders, selectedVehicleId);
    if ('error' in res) return showAlert(res.error);
    setRouteResult(res);
    setRouteReport(res.reportLines);
    setDepots(res.depots);
    setMatrix(res.matrix);
  };

  const handleDispatchFleet = () => {
    if (!selectedVehicleId) return showAlert('Please select a vehicle first.');
    if (loadedOrders.length === 0) return showAlert('There are no orders loaded on this vehicle.');
    if (!routeResult || !routeResult.routeComplete) {
      return showAlert('Please calculate the delivery route before dispatching.');
    }

    showConfirm(
      `Dispatch ${selectedVehicleId} with ${loadedOrders.length} order(s)?\nOrders will be marked On Route and stock runs will be recorded.`,
      () => {
        const assignments: { orderId: string; sequence: number }[] = [];
        for (const lo of loadedOrders) {
          const stop = routeResult.stops.find((s) => s.warehouseId === lo.warehouseId);
          if (stop) assignments.push({ orderId: lo.order.OrderID, sequence: stop.stopNumber });
        }
        const stockRunBrands = routeResult.stops
          .filter((s) => s.isStockRun)
          .map((s) => s.brandId);

        const manifest = generateManifestLines(
          selectedVehicleId,
          loadedOrders,
          routeResult.stops,
          totalWeight,
          totalVolume,
          routeResult.totalDistance
        );

        const { updated, stockStops } = dispatchVehicleOrders(
          selectedVehicleId,
          assignments,
          stockRunBrands
        );

        setActiveDispatchVehicle(selectedVehicleId);
        setManifestLines(manifest);
        setDeliveryLog([
          `Manifest ready for ${selectedVehicleId}. Click "Complete Delivery" to execute the run.`,
        ]);

        setLoadedOrders([]);
        setVerifyStatus('none');
        setRouteResult(null);
        setMapReady(false);
        setSelectedVehicleId('');

        showAlert(
          `${updated} order(s) dispatched on ${selectedVehicleId}.\n${stockStops} stock run(s) recorded.\nManifest written.`,
          'Fleet Dispatched',
          () => setTab('delivery')
        );
      }
    );
  };

  const handleCompleteDelivery = () => {
    if (!activeDispatchVehicle) return showAlert('No vehicle is currently out on delivery.');
    if (manifestLines.length === 0) return showAlert('The manifest for this run could not be found.');

    showConfirm(
      `Begin the delivery run for ${activeDispatchVehicle}?\nThe manifest will be read out stop by stop.`,
      async () => {
        setReplaying(true);
        setDeliveryLog([]);
        for (const line of manifestLines) {
          setDeliveryLog((prev) => [...prev, line]);
          const delay = line.startsWith('STOP') ? 450 : 120;
          await new Promise((r) => setTimeout(r, delay));
        }
        setDeliveryLog((prev) => [...prev, '', '*** ALL STOPS COMPLETED ***']);
        await new Promise((r) => setTimeout(r, 350));

        const deliveredCount = completeVehicleDelivery(activeDispatchVehicle);
        setDeliveryLog((prev) => [
          ...prev,
          '',
          '-------------------------------------------------',
          `Orders delivered : ${deliveredCount}`,
          `Vehicle ${activeDispatchVehicle} is back at the hub and Available.`,
          '=================================================',
        ]);
        setReplaying(false);
        const finishedVehicle = activeDispatchVehicle;
        setActiveDispatchVehicle('');
        showAlert(
          `Delivery run complete.\n${deliveredCount} order(s) marked as Delivered.\n${finishedVehicle} is now Available.`
        );
      }
    );
  };

  const pendingCount = db.orders.filter((o) => o.Status === 'Pending').length;
  const availableTrucks = db.trucks.filter((t) => t.Status === 'Available').length;

  const navItems = [
    { id: 'dashboard', label: 'Overview' },
    { id: 'load', label: 'Load Calculation', count: loadedOrders.length },
    { id: 'routing', label: 'Route Optimisation', count: '6 depots' },
    { id: 'delivery', label: 'Delivery Execution', count: activeDispatchVehicle || 'Idle' },
  ];

  return (
    <PortalShell
      portalTitle="Dispatch Operations"
      activeSectionLabel={TAB_LABELS[tab]}
      currentUser={currentUser}
      navItems={navItems}
      activeNavId={tab}
      onSelectNav={(id) => setTab(id as DispatcherTab)}
      onLogout={onLogout}
      headerExtra={
        selectedVehicleId ? (
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-600 whitespace-nowrap">
            <span>Selected Vehicle</span>
            <span className="font-mono-ui font-semibold text-sky-700">{selectedVehicleId}</span>
          </div>
        ) : undefined
      }
    >
      {/* OVERVIEW */}
      {tab === 'dashboard' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <button
            type="button"
            onClick={() => setTab('load')}
            className="rounded-xl border border-slate-200 bg-white p-6 text-left hover:border-sky-500 transition-colors"
          >
            <div className="text-xs font-medium text-slate-500">Pending Orders</div>
            <div className="mt-2 font-mono-ui text-2xl font-semibold text-slate-900">
              {pendingCount} orders
            </div>
            <div className="mt-2 text-xs text-slate-500">
              {availableTrucks} of {db.trucks.length} vehicles available for loading
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTab('routing')}
            className="rounded-xl border border-slate-200 bg-white p-6 text-left hover:border-sky-500 transition-colors"
          >
            <div className="text-xs font-medium text-slate-500">Route Optimisation</div>
            <div className="mt-2 font-mono-ui text-2xl font-semibold text-slate-900">
              6 regional depots
            </div>
            <div className="mt-2 text-xs text-slate-500">
              Dijkstra shortest-path + Nearest Neighbour from WH-OPT-HQ
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTab('delivery')}
            className="rounded-xl border border-slate-200 bg-white p-6 text-left hover:border-sky-500 transition-colors"
          >
            <div className="text-xs font-medium text-slate-500">Active Dispatch</div>
            <div className="mt-2 font-mono-ui text-2xl font-semibold text-emerald-700">
              {activeDispatchVehicle || 'Idle'}
            </div>
            <div className="mt-2 text-xs text-slate-500">
              Execute dispatched manifests stop-by-stop and complete orders
            </div>
          </button>
        </div>
      )}

      {/* LOAD CALCULATION */}
      {tab === 'load' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Vehicles */}
            <div className="xl:col-span-5 rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <h2 className="text-sm font-bold text-slate-900">Fleet Vehicles</h2>
                <button
                  type="button"
                  onClick={handleSelectVehicle}
                  className="rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 whitespace-nowrap"
                >
                  Select Vehicle
                </button>
              </div>
              <div className="max-h-64 overflow-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Vehicle ID</th>
                      <th className="px-3 py-2 font-semibold">Type</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                      <th className="px-3 py-2 font-semibold text-right">Max W</th>
                      <th className="px-3 py-2 font-semibold text-right">Max V</th>
                    </tr>
                  </thead>
                  <tbody>
                    {db.trucks.map((t) => (
                      <tr
                        key={t.VehicleID}
                        onClick={() => setClickedTruck(t)}
                        className={`cursor-pointer border-b border-slate-100 hover:bg-slate-50 ${
                          clickedTruck?.VehicleID === t.VehicleID ? 'bg-sky-50' : ''
                        }`}
                      >
                        <td className="px-3 py-2 font-mono-ui font-medium text-slate-900">{t.VehicleID}</td>
                        <td className="px-3 py-2 text-slate-700">{t.Vehicle_Type}</td>
                        <td className="px-3 py-2">
                          <span
                            className={`font-medium ${
                              t.Status === 'Available'
                                ? 'text-emerald-700'
                                : t.Status === 'On Route'
                                ? 'text-sky-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {t.Status}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-mono-ui text-right text-slate-700">{t.Max_Weight}</td>
                        <td className="px-3 py-2 font-mono-ui text-right text-slate-700">{t.Max_Volume}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Max Weight:{' '}
                  <strong className="font-mono-ui text-slate-900">
                    {clickedTruck ? `${clickedTruck.Max_Weight.toFixed(2)} kg` : '—'}
                  </strong>
                  {' · '}
                  Max Volume:{' '}
                  <strong className="font-mono-ui text-slate-900">
                    {clickedTruck ? `${clickedTruck.Max_Volume.toFixed(2)} l` : '—'}
                  </strong>
                </span>
                <span className="font-medium">
                  {clickedTruck?.Status === 'Available' ? 'Available for dispatch' : clickedTruck ? clickedTruck.Status : ''}
                </span>
              </div>
            </div>

            {/* Orders */}
            <div className="xl:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
                <div className="flex items-center gap-3">
                  <h2 className="text-sm font-bold text-slate-900">
                    Orders ({loadedOrders.length} loaded)
                  </h2>
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
                    {(['all', 'Pending', 'On Route', 'Delivered'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setOrderStatusFilter(status)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                          orderStatusFilter === status
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {status === 'all' ? 'All' : status}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleAddOrder}
                    className="rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 whitespace-nowrap"
                  >
                    Add Order
                  </button>
                  <button
                    type="button"
                    onClick={handleUndoOrder}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    Undo
                  </button>
                </div>
              </div>
              <div className="max-h-72 overflow-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Order ID</th>
                      <th className="px-3 py-2 font-semibold">Customer</th>
                      <th className="px-3 py-2 font-semibold">Item ID</th>
                      <th className="px-3 py-2 font-semibold text-right">Qty</th>
                      <th className="px-3 py-2 font-semibold">Date</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((o) => {
                      const isLoaded = loadedOrders.some((lo) => lo.order.OrderID === o.OrderID);
                      return (
                        <tr
                          key={o.OrderID}
                          onClick={() => setClickedOrder(o)}
                          className={`cursor-pointer border-b border-slate-100 hover:bg-slate-50 ${
                            clickedOrder?.OrderID === o.OrderID
                              ? 'bg-sky-50'
                              : isLoaded
                              ? 'bg-emerald-50/60'
                              : ''
                          }`}
                        >
                          <td className="px-3 py-2 font-mono-ui font-medium text-slate-900">{o.OrderID}</td>
                          <td className="px-3 py-2 font-mono-ui text-slate-600">{o.UserID}</td>
                          <td className="px-3 py-2 font-mono-ui text-slate-700">{o.ItemID}</td>
                          <td className="px-3 py-2 font-mono-ui text-right text-slate-700">{o.Quantity}</td>
                          <td className="px-3 py-2 font-mono-ui text-slate-500">{o.Order_Date}</td>
                          <td className="px-3 py-2">
                            <span
                              className={`font-medium ${
                                o.Status === 'Pending'
                                  ? 'text-amber-700'
                                  : o.Status === 'On Route'
                                  ? 'text-sky-700'
                                  : 'text-emerald-700'
                              }`}
                            >
                              {o.Status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Calculation Hub */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap gap-8 text-xs text-slate-600">
              <div>
                <div>Calculated Weight</div>
                <div className="mt-1 font-mono-ui text-lg font-semibold text-slate-900">
                  {totalWeight.toFixed(2)} kg
                </div>
              </div>
              <div>
                <div>Calculated Volume</div>
                <div className="mt-1 font-mono-ui text-lg font-semibold text-slate-900">
                  {totalVolume.toFixed(2)} l
                </div>
              </div>
              {verifyStatus !== 'none' && (
                <div>
                  <div>Capacity Check</div>
                  <div
                    className={`mt-1 text-sm font-bold ${
                      verifyStatus === 'ok' ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {verifyStatus === 'ok' ? 'Successful' : 'Exceeds Capacity'}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleVerifyLoad}
                className="rounded-lg bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 whitespace-nowrap"
              >
                Verify Load
              </button>
              {verifyStatus === 'ok' && (
                <button
                  type="button"
                  onClick={handleProceed}
                  className="rounded-lg bg-emerald-700 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                >
                  Proceed to Routing
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ROUTING */}
      {tab === 'routing' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="xl:col-span-6 space-y-5">
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <h2 className="text-sm font-bold text-slate-900">Depot Adjacency Matrix</h2>
                <span className="font-mono-ui text-xs font-semibold text-sky-700">
                  {routeResult ? `Total: ${routeResult.totalDistance.toFixed(1)} km` : 'Total: —'}
                </span>
              </div>

              {depots.length > 0 ? (
                <div className="overflow-auto p-4">
                  <table className="w-full border-collapse text-center font-mono-ui text-[11px]">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="border border-slate-200 px-2 py-2 text-left">FROM \ TO</th>
                        {depots.map((d) => (
                          <th key={d.WarehouseID} className="border border-slate-200 px-2 py-2">
                            {d.WarehouseID}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {depots.map((rowDepot, i) => (
                        <tr key={rowDepot.WarehouseID}>
                          <td className="border border-slate-200 bg-slate-50 px-2 py-2 text-left font-semibold text-slate-800">
                            {rowDepot.WarehouseID}
                          </td>
                          {depots.map((colDepot, j) => {
                            const val = matrix[i]?.[j] ?? ROUTE_INF;
                            return (
                              <td
                                key={colDepot.WarehouseID}
                                className="border border-slate-200 px-2 py-2 text-slate-700"
                              >
                                {i === j ? '0' : val >= ROUTE_INF ? '—' : val.toFixed(1)}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center text-xs text-slate-500">
                  Load orders and click "Proceed to Routing" from Load Calculation to build the road network matrix.
                </div>
              )}
            </div>

            {showMap && (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-3">
                <img
                  src="/Map.jpg"
                  alt="South Africa Depot Network Map"
                  referrerPolicy="no-referrer"
                  className="w-full rounded-lg object-contain max-h-80"
                />
              </div>
            )}
          </div>

          <div className="xl:col-span-6 space-y-4">
            <div className="flex flex-wrap gap-2.5 rounded-xl border border-slate-200 bg-white p-4">
              <button
                type="button"
                onClick={handleOptimiseRoutes}
                className="rounded-lg bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 whitespace-nowrap"
              >
                Optimise Routes
              </button>
              <button
                type="button"
                onClick={() => setShowMap((v) => !v)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                {showMap ? 'Hide Map' : 'Show Network Map'}
              </button>
              <button
                type="button"
                onClick={handleDispatchFleet}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
              >
                Dispatch Fleet
              </button>
            </div>

            <pre className="max-h-[460px] overflow-auto rounded-xl border border-slate-200 bg-slate-900 p-5 font-mono-ui text-xs leading-relaxed text-slate-100">
              {routeReport.join('\n')}
            </pre>
          </div>
        </div>
      )}

      {/* DELIVERY */}
      {tab === 'delivery' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Delivery Manifest Execution
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {activeDispatchVehicle
                  ? `Vehicle ${activeDispatchVehicle} is currently On Route.`
                  : 'No active vehicle dispatched right now.'}
              </p>
            </div>
            <button
              type="button"
              disabled={replaying}
              onClick={handleCompleteDelivery}
              className="rounded-lg bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
            >
              {replaying ? 'Delivering...' : 'Complete Delivery'}
            </button>
          </div>

          <pre className="min-h-[380px] max-h-[520px] overflow-auto rounded-xl border border-slate-200 bg-slate-900 p-5 font-mono-ui text-xs leading-relaxed text-emerald-200">
            {deliveryLog.length > 0
              ? deliveryLog.join('\n')
              : 'Dispatch a vehicle from Route Optimisation, then click "Complete Delivery" to replay the manifest.'}
          </pre>
        </div>
      )}
    </PortalShell>
  );
};
