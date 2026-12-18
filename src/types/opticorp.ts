export type UserRole = 'Admin' | 'Dispatcher' | 'Consumer';

export type SouthAfricanCity =
  | 'Pretoria'
  | 'Johannesburg'
  | 'Cape Town'
  | 'Port Elizabeth'
  | 'Durban'
  | 'Nelspruit'
  | 'Bloemfontein';

export type VehicleStatus = 'Available' | 'On Route' | 'Maintenance';

export type GarmentCategory = 'Top' | 'Bottom' | 'Shoes' | 'Outerwear';

export type OrderStatus = 'Pending' | 'On Route' | 'Delivered';

export interface User {
  UserID: string;
  Username: string;
  User_Name: string;
  User_Surname: string;
  City: string;
  Password: string;
  Budget: number;
  Role: UserRole;
}

export interface Brand {
  BrandID: string;
  Brand_Name: string;
  Contact_Email: string;
}

export interface Warehouse {
  WarehouseID: string;
  BrandID: string;
  Location_Name: string;
  X_Coordinates: number;
  Y_Coordinates: number;
}

export interface InventoryItem {
  ItemID: string;
  BrandID: string;
  Item_Name: string;
  Category: string;
  Color_Family: string;
  Warmth_Rating: number;
  Formality_Score: number;
  Weight: number;
  Volume: number;
  Price: number;
  Quantity_Stock: number;
}

export interface Order {
  OrderID: string;
  UserID: string;
  ItemID: string;
  Order_Date: string;
  Quantity: number;
  VehicleID: string | null;
  Delivery_Sequence: number | null;
  Status: OrderStatus;
}

export interface Truck {
  VehicleID: string;
  Vehicle_Reg: string;
  Vehicle_Type: string;
  Max_Weight: number;
  Max_Volume: number;
  Status: VehicleStatus;
}

export interface WardrobeEntry {
  WardrobeID: string;
  UserID: string;
  ItemID: string;
  Purchase_Date: string;
  Times_Worn: number;
  Is_Clean: boolean;
}

export interface WardrobeViewItem extends WardrobeEntry {
  Item_Name: string;
  BrandID: string;
  Color_Family: string;
  Formality_Score: number;
  Warmth_Rating: number;
  Category: string;
  Price: number;
}

export interface RequestTicket {
  id: number;
  filename: string;
  content: string;
}

export interface OptiCorpDatabase {
  brands: Brand[];
  inventory: InventoryItem[];
  orders: Order[];
  trucks: Truck[];
  users: User[];
  wardrobes: WardrobeEntry[];
  warehouses: Warehouse[];
}
