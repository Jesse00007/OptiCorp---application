import React, { createContext, useContext, useEffect, useState } from 'react';
import seedDbRaw from './seedDb.json';
import {
  Brand,
  InventoryItem,
  OptiCorpDatabase,
  Truck,
  User,
  WardrobeViewItem,
  Warehouse,
} from '../types/opticorp';
import { DialogOverlay, DialogState } from '../components/DialogOverlay';
import { STOCK_RUN_QTY } from '../utils/routingAlgorithm';

const STORAGE_KEY = 'opticorp_db_v1';

const seedDb = seedDbRaw as OptiCorpDatabase;

function loadInitialDb(): OptiCorpDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as OptiCorpDatabase;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.inventory)) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted localStorage and fall back to seed
  }
  return structuredClone(seedDb);
}

interface OptiCorpContextValue {
  db: OptiCorpDatabase;
  showAlert: (message: string, title?: string, onOk?: () => void) => void;
  showConfirm: (
    message: string,
    onConfirm: () => void,
    options?: { warning?: boolean; title?: string; onCancel?: () => void }
  ) => void;
  resetDatabase: () => void;
  // Users
  registerConsumer: (user: User) => { ok: boolean; error?: string };
  updateUser: (user: User) => { ok: boolean; error?: string };
  deleteUser: (userId: string) => { ok: boolean; error?: string };
  // Brands
  addBrand: (brand: Brand) => { ok: boolean; error?: string };
  // Warehouses
  addWarehouse: (wh: Warehouse) => { ok: boolean; error?: string };
  // Inventory
  addInventoryItem: (item: InventoryItem) => { ok: boolean; error?: string };
  updateInventoryItem: (item: InventoryItem) => { ok: boolean; error?: string };
  // Trucks
  addTruck: (truck: Truck) => { ok: boolean; error?: string };
  // Consumer actions
  getConsumerWardrobe: (userId: string) => WardrobeViewItem[];
  getShopItemsForConsumer: (userId: string) => InventoryItem[];
  depositFunds: (userId: string, amount: number) => { oldBudget: number; newBudget: number };
  cleanGarment: (userId: string, itemId: string, cost: number) => void;
  maintainGarment: (userId: string, itemId: string, cost: number) => void;
  discardGarment: (userId: string, itemId: string, cost: number) => void;
  purchaseItem: (userId: string, itemId: string) => { ok: boolean; error?: string };
  wearOutfit: (userId: string, itemIds: string[]) => number;
  // Dispatcher actions
  dispatchVehicleOrders: (
    vehicleId: string,
    orderAssignments: { orderId: string; sequence: number }[],
    stockRunBrands: string[]
  ) => { updated: number; stockStops: number };
  completeVehicleDelivery: (vehicleId: string) => number;
}

const OptiCorpContext = createContext<OptiCorpContextValue | null>(null);

export const OptiCorpProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<OptiCorpDatabase>(loadInitialDb);
  const [dialog, setDialog] = useState<DialogState | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // ignore storage quota errors
    }
  }, [db]);

  const showAlert = (message: string, title?: string, onOk?: () => void) => {
    setDialog({ type: 'info', title, message, onConfirm: onOk });
  };

  const showConfirm = (
    message: string,
    onConfirm: () => void,
    options?: { warning?: boolean; title?: string; onCancel?: () => void }
  ) => {
    setDialog({
      type: options?.warning ? 'warning' : 'confirm',
      title: options?.title,
      message,
      onConfirm,
      onCancel: options?.onCancel,
    });
  };

  const resetDatabase = () => {
    const fresh = structuredClone(seedDb);
    setDb(fresh);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
  };

  const registerConsumer = (user: User) => {
    const dup = db.users.some(
      (u) => u.Username === user.Username || u.Password === user.Password
    );
    if (dup) {
      return { ok: false, error: 'That username or password is already in use.' };
    }
    setDb((prev) => ({ ...prev, users: [...prev.users, user] }));
    return { ok: true };
  };

  const updateUser = (updated: User) => {
    setDb((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.UserID === updated.UserID ? updated : u)),
    }));
    return { ok: true };
  };

  const deleteUser = (userId: string) => {
    setDb((prev) => ({
      ...prev,
      wardrobes: prev.wardrobes.filter((w) => w.UserID !== userId),
      users: prev.users.filter((u) => u.UserID !== userId),
    }));
    return { ok: true };
  };

  const addBrand = (brand: Brand) => {
    setDb((prev) => ({ ...prev, brands: [...prev.brands, brand] }));
    return { ok: true };
  };

  const addWarehouse = (wh: Warehouse) => {
    setDb((prev) => ({ ...prev, warehouses: [...prev.warehouses, wh] }));
    return { ok: true };
  };

  const addInventoryItem = (item: InventoryItem) => {
    setDb((prev) => ({ ...prev, inventory: [...prev.inventory, item] }));
    return { ok: true };
  };

  const updateInventoryItem = (item: InventoryItem) => {
    setDb((prev) => ({
      ...prev,
      inventory: prev.inventory.map((it) => (it.ItemID === item.ItemID ? item : it)),
    }));
    return { ok: true };
  };

  const addTruck = (truck: Truck) => {
    setDb((prev) => ({ ...prev, trucks: [...prev.trucks, truck] }));
    return { ok: true };
  };

  const getConsumerWardrobe = (userId: string): WardrobeViewItem[] => {
    const invMap = new Map(db.inventory.map((i) => [i.ItemID, i]));
    return db.wardrobes
      .filter((w) => w.UserID === userId)
      .map((w) => {
        const item = invMap.get(w.ItemID);
        if (!item) return null;
        return {
          ...w,
          Item_Name: item.Item_Name,
          BrandID: item.BrandID,
          Color_Family: item.Color_Family,
          Formality_Score: item.Formality_Score,
          Warmth_Rating: item.Warmth_Rating,
          Category: item.Category,
          Price: item.Price,
        };
      })
      .filter((row): row is WardrobeViewItem => row !== null);
  };

  const getShopItemsForConsumer = (userId: string): InventoryItem[] => {
    const owned = new Set(db.wardrobes.filter((w) => w.UserID === userId).map((w) => w.ItemID));
    return db.inventory.filter((item) => item.Quantity_Stock > 0 && !owned.has(item.ItemID));
  };

  const depositFunds = (userId: string, amount: number) => {
    const user = db.users.find((u) => u.UserID === userId);
    const oldBudget = user?.Budget ?? 0;
    const newBudget = Number((oldBudget + amount).toFixed(2));
    setDb((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.UserID === userId ? { ...u, Budget: Number((u.Budget + amount).toFixed(2)) } : u
      ),
    }));
    return { oldBudget, newBudget };
  };

  const cleanGarment = (userId: string, itemId: string, cost: number) => {
    setDb((prev) => ({
      ...prev,
      wardrobes: prev.wardrobes.map((w) =>
        w.UserID === userId && w.ItemID === itemId ? { ...w, Is_Clean: true } : w
      ),
      users: prev.users.map((u) =>
        u.UserID === userId ? { ...u, Budget: Number((u.Budget - cost).toFixed(2)) } : u
      ),
    }));
  };

  const maintainGarment = (userId: string, itemId: string, cost: number) => {
    setDb((prev) => ({
      ...prev,
      wardrobes: prev.wardrobes.map((w) =>
        w.UserID === userId && w.ItemID === itemId
          ? { ...w, Times_Worn: Math.max(0, w.Times_Worn - 3) }
          : w
      ),
      users: prev.users.map((u) =>
        u.UserID === userId ? { ...u, Budget: Number((u.Budget - cost).toFixed(2)) } : u
      ),
    }));
  };

  const discardGarment = (userId: string, itemId: string, cost: number) => {
    setDb((prev) => ({
      ...prev,
      wardrobes: prev.wardrobes.filter((w) => !(w.UserID === userId && w.ItemID === itemId)),
      users: prev.users.map((u) =>
        u.UserID === userId ? { ...u, Budget: Number((u.Budget - cost).toFixed(2)) } : u
      ),
    }));
  };

  const purchaseItem = (userId: string, itemId: string) => {
    const item = db.inventory.find((i) => i.ItemID === itemId);
    if (!item || item.Quantity_Stock <= 0) {
      return { ok: false, error: 'Item is out of stock.' };
    }
    const userCount = db.wardrobes.filter((w) => w.UserID === userId).length;
    const nextNum = String(userCount + 1).padStart(2, '0');
    const userCode = userId.slice(4, 7) || '100';
    const newWardrobeId = `WD-${userCode}-${nextNum}`;
    const today = new Date().toISOString().slice(0, 10);

    setDb((prev) => ({
      ...prev,
      wardrobes: [
        ...prev.wardrobes,
        {
          WardrobeID: newWardrobeId,
          UserID: userId,
          ItemID: itemId,
          Purchase_Date: today,
          Times_Worn: 0,
          Is_Clean: true,
        },
      ],
      users: prev.users.map((u) =>
        u.UserID === userId ? { ...u, Budget: Number((u.Budget - item.Price).toFixed(2)) } : u
      ),
      inventory: prev.inventory.map((i) =>
        i.ItemID === itemId && i.Quantity_Stock > 0
          ? { ...i, Quantity_Stock: i.Quantity_Stock - 1 }
          : i
      ),
    }));
    return { ok: true };
  };

  const wearOutfit = (userId: string, itemIds: string[]) => {
    const idSet = new Set(itemIds);
    setDb((prev) => ({
      ...prev,
      wardrobes: prev.wardrobes.map((w) =>
        w.UserID === userId && idSet.has(w.ItemID)
          ? { ...w, Times_Worn: w.Times_Worn + 1, Is_Clean: false }
          : w
      ),
    }));
    return itemIds.length;
  };

  const dispatchVehicleOrders = (
    vehicleId: string,
    orderAssignments: { orderId: string; sequence: number }[],
    stockRunBrands: string[]
  ) => {
    const assignmentMap = new Map(orderAssignments.map((a) => [a.orderId, a.sequence]));
    const stockBrandSet = new Set(stockRunBrands);

    setDb((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => {
        const seq = assignmentMap.get(o.OrderID);
        if (seq === undefined) return o;
        return {
          ...o,
          VehicleID: vehicleId,
          Delivery_Sequence: seq,
          Status: 'On Route',
        };
      }),
      inventory: prev.inventory.map((item) =>
        stockBrandSet.has(item.BrandID)
          ? { ...item, Quantity_Stock: item.Quantity_Stock + STOCK_RUN_QTY }
          : item
      ),
      trucks: prev.trucks.map((t) =>
        t.VehicleID === vehicleId ? { ...t, Status: 'On Route' } : t
      ),
    }));

    return {
      updated: orderAssignments.length,
      stockStops: stockRunBrands.length,
    };
  };

  const completeVehicleDelivery = (vehicleId: string) => {
    const count = db.orders.filter(
      (o) => o.VehicleID === vehicleId && o.Status === 'On Route'
    ).length;

    setDb((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.VehicleID === vehicleId && o.Status === 'On Route'
          ? { ...o, Status: 'Delivered' }
          : o
      ),
      trucks: prev.trucks.map((t) =>
        t.VehicleID === vehicleId ? { ...t, Status: 'Available' } : t
      ),
    }));

    return count;
  };

  return (
    <OptiCorpContext.Provider
      value={{
        db,
        showAlert,
        showConfirm,
        resetDatabase,
        registerConsumer,
        updateUser,
        deleteUser,
        addBrand,
        addWarehouse,
        addInventoryItem,
        updateInventoryItem,
        addTruck,
        getConsumerWardrobe,
        getShopItemsForConsumer,
        depositFunds,
        cleanGarment,
        maintainGarment,
        discardGarment,
        purchaseItem,
        wearOutfit,
        dispatchVehicleOrders,
        completeVehicleDelivery,
      }}
    >
      {children}
      <DialogOverlay dialog={dialog} onClose={() => setDialog(null)} />
    </OptiCorpContext.Provider>
  );
};

export function useOptiCorpDb(): OptiCorpContextValue {
  const ctx = useContext(OptiCorpContext);
  if (!ctx) throw new Error('useOptiCorpDb must be used inside OptiCorpProvider');
  return ctx;
}
