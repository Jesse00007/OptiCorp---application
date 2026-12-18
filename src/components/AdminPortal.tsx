import React, { useMemo, useState } from 'react';
import requestsRaw from '../data/requests.json';
import { RequestTicket, User, UserRole, VehicleStatus } from '../types/opticorp';
import { useOptiCorpDb } from '../data/dbContext';
import { PortalShell } from './PortalShell';
import {
  formatCurrency,
  isAlphaSpace,
  isValidCity,
  isValidEmail,
  isValidId,
  isValidPassword,
  isValidRole,
  isValidStatus,
  isValidUsername,
  parseRealAmount,
  presence,
} from '../utils/validation';

const requests = requestsRaw as RequestTicket[];

type AdminTab = 'dashboard' | 'users' | 'brands' | 'warehouses' | 'inventory' | 'trucks';

const TAB_LABELS: Record<AdminTab, string> = {
  dashboard: 'Overview',
  users: 'Users',
  brands: 'Partner Brands',
  warehouses: 'Warehouses',
  inventory: 'Inventory',
  trucks: 'Fleet Vehicles',
};

interface AdminPortalProps {
  currentUser: User;
  onLogout: () => void;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({ currentUser, onLogout }) => {
  const {
    db,
    showAlert,
    showConfirm,
    updateUser,
    deleteUser,
    addBrand,
    addWarehouse,
    addInventoryItem,
    updateInventoryItem,
    addTruck,
  } = useOptiCorpDb();

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [requestText, setRequestText] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Users state
  const [selUserId, setSelUserId] = useState('');
  const [uUsername, setUUsername] = useState('');
  const [uName, setUName] = useState('');
  const [uSurname, setUSurname] = useState('');
  const [uCity, setUCity] = useState('');
  const [uPassword, setUPassword] = useState('');
  const [uBudget, setUBudget] = useState('0.00');
  const [uRole, setURole] = useState('');

  // Brands state
  const [bId, setBId] = useState('');
  const [bName, setBName] = useState('');
  const [bEmail, setBEmail] = useState('');

  // Warehouses state
  const [wId, setWId] = useState('');
  const [wBrandId, setWBrandId] = useState('');
  const [wLocName, setWLocName] = useState('');
  const [wX, setWX] = useState('');
  const [wY, setWY] = useState('');

  // Inventory state
  const [selItemId, setSelItemId] = useState('');
  const [iId, setIId] = useState('');
  const [iBrandId, setIBrandId] = useState('');
  const [iName, setIName] = useState('');
  const [iCat, setICat] = useState('');
  const [iColour, setIColour] = useState('');
  const [iPrice, setIPrice] = useState('');
  const [iWarmth, setIWarmth] = useState(1);
  const [iFormality, setIFormality] = useState(1);
  const [iWeight, setIWeight] = useState(1);
  const [iVolume, setIVolume] = useState(1);
  const [iStock, setIStock] = useState(0);

  // Trucks state
  const [tId, setTId] = useState('');
  const [tReg, setTReg] = useState('');
  const [tType, setTType] = useState('');
  const [tStatus, setTStatus] = useState('');
  const [tMaxW, setTMaxW] = useState(0);
  const [tMaxV, setTMaxV] = useState(0);

  const clearUserFields = () => {
    setSelUserId('');
    setUUsername('');
    setUName('');
    setUSurname('');
    setUCity('');
    setUPassword('');
    setUBudget('0.00');
    setURole('');
  };

  const clearBrandFields = () => {
    setBId('');
    setBName('');
    setBEmail('');
  };

  const clearWarehouseFields = () => {
    setWId('');
    setWBrandId('');
    setWLocName('');
    setWX('');
    setWY('');
  };

  const clearInventoryFields = () => {
    setSelItemId('');
    setIId('');
    setIBrandId('');
    setIName('');
    setICat('');
    setIColour('');
    setIPrice('');
    setIWarmth(1);
    setIFormality(1);
    setIWeight(1);
    setIVolume(1);
    setIStock(0);
  };

  const clearTruckFields = () => {
    setTId('');
    setTReg('');
    setTType('');
    setTStatus('');
    setTMaxW(0);
    setTMaxV(0);
  };

  const goTab = (next: AdminTab) => {
    setTab(next);
    setSearchQuery('');
    if (next === 'users') clearUserFields();
    if (next === 'brands') clearBrandFields();
    if (next === 'warehouses') clearWarehouseFields();
    if (next === 'inventory') clearInventoryFields();
    if (next === 'trucks') clearTruckFields();
  };

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return db.users;
    return db.users.filter(
      (u) =>
        u.UserID.toLowerCase().includes(q) ||
        u.Username.toLowerCase().includes(q) ||
        u.User_Name.toLowerCase().includes(q) ||
        u.User_Surname.toLowerCase().includes(q) ||
        u.City.toLowerCase().includes(q) ||
        u.Role.toLowerCase().includes(q)
    );
  }, [db.users, searchQuery]);

  const filteredInventory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return db.inventory;
    return db.inventory.filter(
      (item) =>
        item.ItemID.toLowerCase().includes(q) ||
        item.Item_Name.toLowerCase().includes(q) ||
        item.BrandID.toLowerCase().includes(q) ||
        item.Category.toLowerCase().includes(q) ||
        item.Color_Family.toLowerCase().includes(q)
    );
  }, [db.inventory, searchQuery]);

  const handleRandomRequest = () => {
    if (requests.length === 0) {
      showAlert('No request files are available.');
      return;
    }
    const pick = requests[Math.floor(Math.random() * requests.length)];
    setRequestText(pick.content);

    const upper = pick.content.toUpperCase();
    let targetTab: AdminTab = 'users';
    if (upper.includes('USERNAME')) targetTab = 'users';
    else if (upper.includes('BRAND')) targetTab = 'brands';
    else if (upper.includes('ITEM ID')) targetTab = 'inventory';
    else if (upper.includes('VEHICLE ID')) targetTab = 'trucks';
    else if (upper.includes('WAREHOUSE')) targetTab = 'warehouses';

    showConfirm(
      `Loaded ${pick.filename}.\n\nWould you like to handle this request?`,
      () => {
        setRequestText('');
        goTab(targetTab);
      },
      {
        title: 'Incoming Request',
        onCancel: () => {
          showConfirm(
            'Would you like to handle ANOTHER request?',
            () => handleRandomRequest(),
            {
              title: 'Next Request',
              onCancel: () => setRequestText(''),
            }
          );
        },
      }
    );
  };

  // USERS: EDIT
  const handleUserEdit = () => {
    if (!selUserId) return showAlert('Please select a user from the grid first.');
    const sUser = uUsername.trim();
    const sName = uName.trim();
    const sSurname = uSurname.trim();
    const sCity = uCity.trim();
    const sPass = uPassword;
    const sRole = uRole.trim();

    if (!presence(sName)) return showAlert('Name cannot be empty.');
    if (!presence(sSurname)) return showAlert('Surname cannot be empty.');
    if (!presence(sUser)) return showAlert('Username cannot be empty.');
    if (!presence(sPass)) return showAlert('Password cannot be empty.');
    if (!isAlphaSpace(sName))
      return showAlert('Name may only contain letters, spaces, hyphens and apostrophes.');
    if (!isAlphaSpace(sSurname))
      return showAlert('Surname may only contain letters, spaces, hyphens and apostrophes.');
    if (!isValidUsername(sUser))
      return showAlert(
        'Invalid username.\nAt least 3 characters. Letters, digits, underscores and full stops only. No spaces.'
      );
    if (!isValidPassword(sPass))
      return showAlert(
        'Password does not meet the 8-4 rule.\nMinimum 8 characters with at least one uppercase letter, one lowercase letter, one digit and one special character.'
      );
    if (!isValidCity(sCity))
      return showAlert(
        'Invalid city.\nMust be one of: Pretoria, Johannesburg, Cape Town, Durban, Port Elizabeth, Nelspruit, Bloemfontein.'
      );
    if (!isValidRole(sRole))
      return showAlert('Invalid role. Must be Admin, Dispatcher or Consumer.');

    const parsedBudget = parseRealAmount(uBudget);
    if (parsedBudget === null)
      return showAlert('Budget must be a valid amount of 0.00 or more.');

    if (db.users.some((u) => u.Username === sUser && u.UserID !== selUserId)) {
      return showAlert('That username already belongs to another user.');
    }

    const adminCount = db.users.filter((u) => u.Role === 'Admin').length;
    if (sRole !== 'Admin' && selUserId.startsWith('ADM') && adminCount <= 1) {
      return showAlert(
        'This is the only Admin account. Its role cannot be changed or the system would be left with no administrator.'
      );
    }

    showConfirm(`Update user ${selUserId}?`, () => {
      updateUser({
        UserID: selUserId,
        Username: sUser,
        User_Name: sName,
        User_Surname: sSurname,
        City: sCity,
        Password: sPass,
        Budget: parsedBudget,
        Role: sRole as UserRole,
      });
      showAlert(`User ${selUserId} updated successfully.`);
      clearUserFields();
    });
  };

  // USERS: DELETE
  const handleUserDelete = () => {
    if (!selUserId) return showAlert('Please select a user from the grid first.');
    const adminCount = db.users.filter((u) => u.Role === 'Admin').length;
    if (selUserId.startsWith('ADM') && adminCount <= 1) {
      return showAlert('This is the only Admin account and cannot be deleted.');
    }
    const hasOpenOrders = db.orders.some(
      (o) => o.UserID === selUserId && o.Status !== 'Delivered'
    );
    if (hasOpenOrders) {
      return showAlert(
        'This user has orders that are not yet Delivered.\nResolve those orders before deleting the account.'
      );
    }

    showConfirm(
      `Permanently delete user ${selUserId}?\nThis cannot be undone.`,
      () => {
        deleteUser(selUserId);
        showAlert(`User ${selUserId} deleted.`);
        clearUserFields();
      },
      { warning: true }
    );
  };

  // BRANDS: ADD
  const handleBrandAdd = () => {
    const id = bId.trim().toUpperCase();
    const name = bName.trim();
    const email = bEmail.trim();

    if (!presence(id)) return showAlert('Brand ID cannot be empty.');
    if (id.length !== 3) return showAlert('Brand ID must be exactly 3 characters (e.g. ADI).');
    if (!isValidId(id)) return showAlert('Brand ID must be uppercase letters only (e.g. ADI).');
    if (!presence(name)) return showAlert('Brand name cannot be empty.');
    if (!presence(email)) return showAlert('Contact email cannot be empty.');
    if (!isValidEmail(email))
      return showAlert("Invalid email address.\nIt must contain '@' and a domain, e.g. supply@brand.co.za");

    if (db.brands.some((b) => b.BrandID === id))
      return showAlert(`A brand with ID ${id} already exists.`);
    if (db.brands.some((b) => b.Brand_Name === name))
      return showAlert(`A brand named ${name} already exists.`);

    addBrand({ BrandID: id, Brand_Name: name, Contact_Email: email });
    showAlert(`${name} has successfully been added and they are now a part of OptiCorp.`);
    clearBrandFields();
  };

  // WAREHOUSES: ADD
  const handleWarehouseAdd = () => {
    const id = wId.trim().toUpperCase();
    const brand = wBrandId.trim().toUpperCase();
    const loc = wLocName.trim();
    const x = parseRealAmount(wX);
    const y = parseRealAmount(wY);

    if (!presence(id)) return showAlert('Warehouse ID cannot be empty.');
    if (!isValidId(id))
      return showAlert('Warehouse ID may contain uppercase letters, digits and hyphens only (e.g. WH-OPT-HQ).');
    if (!presence(brand)) return showAlert('Brand ID cannot be empty.');
    if (!presence(loc)) return showAlert('Location name cannot be empty.');
    if (x === null) return showAlert('X-coordinate must be a valid number of 0 or more.');
    if (y === null) return showAlert('Y-coordinate must be a valid number of 0 or more.');
    if (x > 1000 || y > 1000)
      return showAlert('Coordinates must fall within the 0-1000 map grid.');

    if (!db.brands.some((b) => b.BrandID === brand))
      return showAlert(`Brand ${brand} does not exist. Add the brand first.`);
    if (db.warehouses.some((w) => w.WarehouseID === id))
      return showAlert(`A warehouse with ID ${id} already exists.`);

    addWarehouse({
      WarehouseID: id,
      BrandID: brand,
      Location_Name: loc,
      X_Coordinates: Math.round(x),
      Y_Coordinates: Math.round(y),
    });
    showAlert(`Warehouse ${id} registered successfully.`);
    clearWarehouseFields();
  };

  // INVENTORY: ADD
  const handleInventoryAdd = () => {
    const id = iId.trim().toUpperCase();
    const brand = iBrandId.trim().toUpperCase();
    const name = iName.trim();
    const cat = iCat.trim();
    const colour = iColour.trim();
    const price = parseRealAmount(iPrice);

    if (!presence(id)) return showAlert('Item ID cannot be empty.');
    if (!isValidId(id))
      return showAlert('Item ID may contain uppercase letters, digits and hyphens only (e.g. SHU-BLK-TIM-01).');
    if (!presence(brand)) return showAlert('Brand ID cannot be empty.');
    if (!presence(name)) return showAlert('Item name cannot be empty.');
    if (!presence(cat)) return showAlert('Category cannot be empty.');
    if (!presence(colour)) return showAlert('Colour family cannot be empty.');
    if (price === null) return showAlert('Price must be a valid amount of 0.00 or more.');
    if (iWarmth < 1 || iWarmth > 10) return showAlert('Warmth rating must be between 1 and 10.');
    if (iFormality < 1 || iFormality > 10) return showAlert('Formality score must be between 1 and 10.');
    if (iWeight <= 0) return showAlert('Weight must be greater than 0.');
    if (iVolume <= 0) return showAlert('Volume must be greater than 0.');
    if (iStock < 0) return showAlert('Stock quantity cannot be negative.');

    if (!db.brands.some((b) => b.BrandID === brand))
      return showAlert(`Brand ${brand} does not exist. Add the brand first.`);
    if (db.inventory.some((it) => it.ItemID === id))
      return showAlert(`An item with ID ${id} already exists.`);

    addInventoryItem({
      ItemID: id,
      BrandID: brand,
      Item_Name: name,
      Category: cat,
      Color_Family: colour,
      Price: price,
      Quantity_Stock: iStock,
      Warmth_Rating: iWarmth,
      Formality_Score: iFormality,
      Weight: iWeight,
      Volume: iVolume,
    });
    showAlert(`Item ${name} (${id}) added successfully.`);
    clearInventoryFields();
  };

  // INVENTORY: EDIT
  const handleInventoryEdit = () => {
    if (!selItemId) return showAlert('Please select an item from the grid first.');
    if (!presence(iName)) return showAlert('Item name cannot be empty.');
    const price = parseRealAmount(iPrice);
    if (price === null) return showAlert('Price must be a valid amount of 0.00 or more.');
    if (iWarmth < 1 || iWarmth > 10) return showAlert('Warmth rating must be between 1 and 10.');
    if (iFormality < 1 || iFormality > 10) return showAlert('Formality score must be between 1 and 10.');
    if (iStock < 0) return showAlert('Stock quantity cannot be negative.');

    const existing = db.inventory.find((it) => it.ItemID === selItemId);
    if (!existing) return;

    showConfirm(`Update item ${selItemId}?`, () => {
      updateInventoryItem({
        ...existing,
        Item_Name: iName.trim(),
        Category: iCat.trim(),
        Color_Family: iColour.trim(),
        Price: price,
        Quantity_Stock: iStock,
        Warmth_Rating: iWarmth,
        Formality_Score: iFormality,
        Weight: iWeight,
        Volume: iVolume,
      });
      showAlert(`Item ${selItemId} updated successfully.`);
      clearInventoryFields();
    });
  };

  // TRUCKS: ADD
  const handleTruckAdd = () => {
    const id = tId.trim().toUpperCase();
    const reg = tReg.trim().toUpperCase();
    const type = tType.trim();
    const status = tStatus.trim();

    if (!presence(id)) return showAlert('Vehicle ID cannot be empty.');
    if (!isValidId(id))
      return showAlert('Vehicle ID may contain uppercase letters, digits and hyphens only (e.g. VEH-TRK-01).');
    if (!presence(reg)) return showAlert('Registration cannot be empty.');
    if (!presence(type)) return showAlert('Vehicle type cannot be empty.');
    if (!isValidStatus(status))
      return showAlert('Status must be Available, On Route or Maintenance.');
    if (tMaxW <= 0) return showAlert('Max weight must be greater than 0 kg.');
    if (tMaxV <= 0) return showAlert('Max volume must be greater than 0 litres.');

    if (db.trucks.some((t) => t.VehicleID === id))
      return showAlert(`A vehicle with ID ${id} already exists.`);
    if (db.trucks.some((t) => t.Vehicle_Reg === reg))
      return showAlert(`Registration ${reg} is already on the fleet.`);

    addTruck({
      VehicleID: id,
      Vehicle_Reg: reg,
      Vehicle_Type: type,
      Status: status as VehicleStatus,
      Max_Weight: tMaxW,
      Max_Volume: tMaxV,
    });
    showAlert(`Vehicle ${id} added to the fleet.`);
    clearTruckFields();
  };

  const navItems = [
    { id: 'dashboard', label: 'Overview' },
    { id: 'users', label: 'Users', count: db.users.length },
    { id: 'brands', label: 'Partner Brands', count: db.brands.length },
    { id: 'warehouses', label: 'Warehouses', count: db.warehouses.length },
    { id: 'inventory', label: 'Inventory', count: db.inventory.length },
    { id: 'trucks', label: 'Fleet Vehicles', count: db.trucks.length },
  ];

  return (
    <PortalShell
      portalTitle="Administration"
      activeSectionLabel={TAB_LABELS[tab]}
      currentUser={currentUser}
      navItems={navItems}
      activeNavId={tab}
      onSelectNav={(id) => goTab(id as AdminTab)}
      onLogout={onLogout}
    >
      {/* OVERVIEW */}
      {tab === 'dashboard' && (
        <div className="space-y-6">
          {/* Metric Strip */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
            {(
              [
                ['users', 'Users', db.users.length],
                ['brands', 'Partner Brands', db.brands.length],
                ['inventory', 'Catalog Items', db.inventory.length],
                ['trucks', 'Fleet Vehicles', db.trucks.length],
                ['warehouses', 'Warehouses', db.warehouses.length],
              ] as [AdminTab, string, number][]
            ).map(([target, label, count]) => (
              <button
                key={target}
                type="button"
                onClick={() => goTab(target)}
                className="rounded-xl border border-slate-200 bg-white p-5 text-left hover:border-sky-500 transition-colors"
              >
                <div className="text-xs font-medium text-slate-500">{label}</div>
                <div className="mt-2 font-mono-ui text-2xl font-semibold text-slate-900">
                  {count}
                </div>
              </button>
            ))}
          </div>

          {/* Request Intake Console */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Incoming Request Queue</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Pull a random request ticket from the {requests.length}-item queue to review dispatcher applications, new brand onboarding, or stock adjustments, then route straight to the matching module.
                </p>
              </div>
              <div className="mt-6">
                <button
                  type="button"
                  onClick={handleRandomRequest}
                  className="w-full rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 transition-colors"
                >
                  Handle Next Request
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
              <div className="border-b border-slate-800 px-5 py-3 text-xs font-semibold text-slate-300">
                Request Ticket Preview
              </div>
              <pre className="min-h-[260px] p-5 whitespace-pre-wrap font-mono-ui text-xs leading-relaxed text-slate-200">
                {requestText ||
                  'Click "Handle Next Request" to inspect an incoming ticket from the queue.'}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* USERS TAB */}
      {tab === 'users' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="xl:col-span-8 rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">
                Directory ({filteredUsers.length})
              </h2>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by ID, username, name, city, role..."
                className="w-full sm:w-72 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div className="overflow-auto max-h-[580px]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">User ID</th>
                    <th className="px-4 py-2.5 font-semibold">Username</th>
                    <th className="px-4 py-2.5 font-semibold">Name</th>
                    <th className="px-4 py-2.5 font-semibold">City</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Budget</th>
                    <th className="px-4 py-2.5 font-semibold">Role</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => (
                    <tr
                      key={u.UserID}
                      onClick={() => {
                        setSelUserId(u.UserID);
                        setUUsername(u.Username);
                        setUName(u.User_Name);
                        setUSurname(u.User_Surname);
                        setUCity(u.City);
                        setUPassword(u.Password);
                        setUBudget(u.Budget.toFixed(2));
                        setURole(u.Role);
                      }}
                      className={`cursor-pointer border-b border-slate-100 hover:bg-slate-50 transition-colors ${
                        selUserId === u.UserID ? 'bg-sky-50' : ''
                      }`}
                    >
                      <td className="px-4 py-2.5 font-mono-ui font-medium text-slate-900">{u.UserID}</td>
                      <td className="px-4 py-2.5 font-mono-ui text-slate-700">{u.Username}</td>
                      <td className="px-4 py-2.5 text-slate-700">
                        {u.User_Name} {u.User_Surname}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">{u.City}</td>
                      <td className="px-4 py-2.5 font-mono-ui text-right text-slate-800">
                        {formatCurrency(u.Budget)}
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">{u.Role}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="xl:col-span-4 rounded-xl border border-slate-200 bg-white p-5 space-y-4 h-fit">
            <div className="border-b border-slate-200 pb-3">
              <h3 className="text-sm font-bold text-slate-900">Edit Selected User</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Select a row from the directory to update or remove.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">User ID</label>
                <input readOnly value={selUserId} className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 font-mono-ui text-xs text-slate-600" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Role</label>
                <input value={uRole} onChange={(e) => setURole(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-sky-600 focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Username</label>
                <input value={uUsername} onChange={(e) => setUUsername(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-ui text-xs focus:border-sky-600 focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Password</label>
                <input value={uPassword} onChange={(e) => setUPassword(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-ui text-xs focus:border-sky-600 focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">First Name</label>
                <input value={uName} onChange={(e) => setUName(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-sky-600 focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Surname</label>
                <input value={uSurname} onChange={(e) => setUSurname(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-sky-600 focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">City</label>
                <input value={uCity} onChange={(e) => setUCity(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-sky-600 focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Budget (R)</label>
                <input value={uBudget} onChange={(e) => setUBudget(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-ui text-xs focus:border-sky-600 focus:outline-none" />
              </div>
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                disabled={!selUserId}
                onClick={handleUserEdit}
                className="flex-1 rounded-lg bg-sky-700 py-2 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-40 transition-colors"
              >
                Save Changes
              </button>
              <button
                type="button"
                disabled={!selUserId}
                onClick={handleUserDelete}
                className="flex-1 rounded-lg border border-red-300 bg-red-50 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-40 transition-colors"
              >
                Delete User
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BRANDS TAB */}
      {tab === 'brands' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="xl:col-span-8 rounded-xl border border-slate-200 bg-white overflow-auto max-h-[580px]">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Brand ID</th>
                  <th className="px-4 py-2.5 font-semibold">Brand Name</th>
                  <th className="px-4 py-2.5 font-semibold">Contact Email</th>
                </tr>
              </thead>
              <tbody>
                {db.brands.map((b) => (
                  <tr
                    key={b.BrandID}
                    onClick={() => {
                      setBId(b.BrandID);
                      setBName(b.Brand_Name);
                      setBEmail(b.Contact_Email);
                    }}
                    className="cursor-pointer border-b border-slate-100 hover:bg-slate-50"
                  >
                    <td className="px-4 py-2.5 font-mono-ui font-semibold text-slate-900">{b.BrandID}</td>
                    <td className="px-4 py-2.5 text-slate-800">{b.Brand_Name}</td>
                    <td className="px-4 py-2.5 font-mono-ui text-slate-600">{b.Contact_Email}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="xl:col-span-4 rounded-xl border border-slate-200 bg-white p-5 space-y-4 h-fit">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-3">
              Register Partner Brand
            </h3>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Brand ID (3 uppercase chars)</label>
              <input value={bId} onChange={(e) => setBId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-ui text-xs focus:border-sky-600 focus:outline-none" placeholder="ADI" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Brand Name</label>
              <input value={bName} onChange={(e) => setBName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-sky-600 focus:outline-none" placeholder="Adidas" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Contact Email</label>
              <input value={bEmail} onChange={(e) => setBEmail(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-ui text-xs focus:border-sky-600 focus:outline-none" placeholder="supply@brand.co.za" />
            </div>
            <button
              type="button"
              onClick={handleBrandAdd}
              className="w-full rounded-lg bg-sky-700 py-2.5 text-xs font-semibold text-white hover:bg-sky-800 transition-colors"
            >
              Add Brand
            </button>
          </div>
        </div>
      )}

      {/* WAREHOUSES TAB */}
      {tab === 'warehouses' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="xl:col-span-8 rounded-xl border border-slate-200 bg-white overflow-auto max-h-[580px]">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Warehouse ID</th>
                  <th className="px-4 py-2.5 font-semibold">Brand</th>
                  <th className="px-4 py-2.5 font-semibold">Location Name</th>
                  <th className="px-4 py-2.5 font-semibold text-right">X</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Y</th>
                </tr>
              </thead>
              <tbody>
                {db.warehouses.map((w) => (
                  <tr
                    key={w.WarehouseID}
                    onClick={() => {
                      setWId(w.WarehouseID);
                      setWBrandId(w.BrandID);
                      setWLocName(w.Location_Name);
                      setWX(String(w.X_Coordinates));
                      setWY(String(w.Y_Coordinates));
                    }}
                    className="cursor-pointer border-b border-slate-100 hover:bg-slate-50"
                  >
                    <td className="px-4 py-2.5 font-mono-ui font-semibold text-slate-900">{w.WarehouseID}</td>
                    <td className="px-4 py-2.5 font-mono-ui text-slate-700">{w.BrandID}</td>
                    <td className="px-4 py-2.5 text-slate-800">{w.Location_Name}</td>
                    <td className="px-4 py-2.5 font-mono-ui text-right text-slate-600">{w.X_Coordinates}</td>
                    <td className="px-4 py-2.5 font-mono-ui text-right text-slate-600">{w.Y_Coordinates}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="xl:col-span-4 rounded-xl border border-slate-200 bg-white p-5 space-y-4 h-fit">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-3">
              Register Warehouse
            </h3>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Warehouse ID</label>
              <input value={wId} onChange={(e) => setWId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-ui text-xs focus:border-sky-600 focus:outline-none" placeholder="WH-ADI-02" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Brand ID</label>
              <input value={wBrandId} onChange={(e) => setWBrandId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-ui text-xs focus:border-sky-600 focus:outline-none" placeholder="ADI" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Location Name</label>
              <input value={wLocName} onChange={(e) => setWLocName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-sky-600 focus:outline-none" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">X-Coord (0–1000)</label>
                <input value={wX} onChange={(e) => setWX(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-ui text-xs focus:border-sky-600 focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Y-Coord (0–1000)</label>
                <input value={wY} onChange={(e) => setWY(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-ui text-xs focus:border-sky-600 focus:outline-none" />
              </div>
            </div>
            <button
              type="button"
              onClick={handleWarehouseAdd}
              className="w-full rounded-lg bg-sky-700 py-2.5 text-xs font-semibold text-white hover:bg-sky-800 transition-colors"
            >
              Add Warehouse
            </button>
          </div>
        </div>
      )}

      {/* INVENTORY TAB */}
      {tab === 'inventory' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="xl:col-span-8 rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">
                Catalog ({filteredInventory.length})
              </h2>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search item ID, name, brand, category, colour..."
                className="w-full sm:w-80 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div className="overflow-auto max-h-[580px]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">Item ID</th>
                    <th className="px-3 py-2.5 font-semibold">Brand</th>
                    <th className="px-3 py-2.5 font-semibold">Name</th>
                    <th className="px-3 py-2.5 font-semibold">Category</th>
                    <th className="px-3 py-2.5 font-semibold">Colour</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Price</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Stock</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Warmth</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Formality</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInventory.map((item) => (
                    <tr
                      key={item.ItemID}
                      onClick={() => {
                        setSelItemId(item.ItemID);
                        setIId(item.ItemID);
                        setIBrandId(item.BrandID);
                        setIName(item.Item_Name);
                        setICat(item.Category);
                        setIColour(item.Color_Family);
                        setIPrice(item.Price.toFixed(2));
                        setIWarmth(item.Warmth_Rating);
                        setIFormality(item.Formality_Score);
                        setIWeight(Math.round(item.Weight) || 1);
                        setIVolume(Math.round(item.Volume) || 1);
                        setIStock(item.Quantity_Stock);
                      }}
                      className={`cursor-pointer border-b border-slate-100 hover:bg-slate-50 ${
                        selItemId === item.ItemID ? 'bg-sky-50' : ''
                      }`}
                    >
                      <td className="px-3 py-2 font-mono-ui font-medium text-slate-900">{item.ItemID}</td>
                      <td className="px-3 py-2 font-mono-ui text-slate-600">{item.BrandID}</td>
                      <td className="px-3 py-2 text-slate-800">{item.Item_Name}</td>
                      <td className="px-3 py-2 text-slate-600">{item.Category}</td>
                      <td className="px-3 py-2 text-slate-600">{item.Color_Family}</td>
                      <td className="px-3 py-2 font-mono-ui text-right text-slate-800">{formatCurrency(item.Price)}</td>
                      <td className="px-3 py-2 font-mono-ui text-right text-slate-800">{item.Quantity_Stock}</td>
                      <td className="px-3 py-2 font-mono-ui text-right text-slate-600">{item.Warmth_Rating}</td>
                      <td className="px-3 py-2 font-mono-ui text-right text-slate-600">{item.Formality_Score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="xl:col-span-4 rounded-xl border border-slate-200 bg-white p-5 space-y-3 h-fit">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-3">
              Item Specification
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Item ID</label>
                <input value={iId} onChange={(e) => setIId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono-ui text-xs focus:border-sky-600 focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Brand ID</label>
                <input value={iBrandId} onChange={(e) => setIBrandId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono-ui text-xs focus:border-sky-600 focus:outline-none" />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600">Item Name</label>
                <input value={iName} onChange={(e) => setIName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-sky-600 focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Category</label>
                <input value={iCat} onChange={(e) => setICat(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-sky-600 focus:outline-none" placeholder="Top/Bottom/Shoes/Outerwear" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Colour Family</label>
                <input value={iColour} onChange={(e) => setIColour(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-sky-600 focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Price (R)</label>
                <input value={iPrice} onChange={(e) => setIPrice(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono-ui text-xs focus:border-sky-600 focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Stock Quantity</label>
                <input type="number" min={0} value={iStock} onChange={(e) => setIStock(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono-ui text-xs focus:border-sky-600 focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Warmth (1–10)</label>
                <input type="number" min={1} max={10} value={iWarmth} onChange={(e) => setIWarmth(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono-ui text-xs focus:border-sky-600 focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Formality (1–10)</label>
                <input type="number" min={1} max={10} value={iFormality} onChange={(e) => setIFormality(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono-ui text-xs focus:border-sky-600 focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Weight (kg)</label>
                <input type="number" min={1} value={iWeight} onChange={(e) => setIWeight(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono-ui text-xs focus:border-sky-600 focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Volume (l)</label>
                <input type="number" min={1} value={iVolume} onChange={(e) => setIVolume(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono-ui text-xs focus:border-sky-600 focus:outline-none" />
              </div>
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleInventoryAdd}
                className="flex-1 rounded-lg bg-sky-700 py-2 text-xs font-semibold text-white hover:bg-sky-800 transition-colors"
              >
                Add Item
              </button>
              <button
                type="button"
                disabled={!selItemId}
                onClick={handleInventoryEdit}
                className="flex-1 rounded-lg border border-sky-700 bg-white py-2 text-xs font-semibold text-sky-700 hover:bg-sky-50 disabled:opacity-40 transition-colors"
              >
                Update Item
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TRUCKS TAB */}
      {tab === 'trucks' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="xl:col-span-8 rounded-xl border border-slate-200 bg-white overflow-auto max-h-[580px]">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Vehicle ID</th>
                  <th className="px-4 py-2.5 font-semibold">Registration</th>
                  <th className="px-4 py-2.5 font-semibold">Vehicle Type</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Max Weight</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Max Volume</th>
                </tr>
              </thead>
              <tbody>
                {db.trucks.map((t) => (
                  <tr
                    key={t.VehicleID}
                    onClick={() => {
                      setTId(t.VehicleID);
                      setTReg(t.Vehicle_Reg);
                      setTType(t.Vehicle_Type);
                      setTStatus(t.Status);
                      setTMaxW(Math.round(t.Max_Weight));
                      setTMaxV(Math.round(t.Max_Volume));
                    }}
                    className="cursor-pointer border-b border-slate-100 hover:bg-slate-50"
                  >
                    <td className="px-4 py-2.5 font-mono-ui font-semibold text-slate-900">{t.VehicleID}</td>
                    <td className="px-4 py-2.5 font-mono-ui text-slate-700">{t.Vehicle_Reg}</td>
                    <td className="px-4 py-2.5 text-slate-800">{t.Vehicle_Type}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-700">{t.Status}</td>
                    <td className="px-4 py-2.5 font-mono-ui text-right text-slate-700">{t.Max_Weight} kg</td>
                    <td className="px-4 py-2.5 font-mono-ui text-right text-slate-700">{t.Max_Volume} l</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="xl:col-span-4 rounded-xl border border-slate-200 bg-white p-5 space-y-3 h-fit">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-3">
              Register Fleet Vehicle
            </h3>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Vehicle ID</label>
              <input value={tId} onChange={(e) => setTId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-ui text-xs focus:border-sky-600 focus:outline-none" placeholder="VEH-TRK-03" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Registration</label>
              <input value={tReg} onChange={(e) => setTReg(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-ui text-xs focus:border-sky-600 focus:outline-none" placeholder="GP 123-456" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Vehicle Type</label>
              <input value={tType} onChange={(e) => setTType(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-sky-600 focus:outline-none" placeholder="Medium Box Truck" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Status</label>
              <input value={tStatus} onChange={(e) => setTStatus(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-sky-600 focus:outline-none" placeholder="Available" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Max Weight (kg)</label>
                <input type="number" min={0} value={tMaxW} onChange={(e) => setTMaxW(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-ui text-xs focus:border-sky-600 focus:outline-none" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Max Volume (l)</label>
                <input type="number" min={0} value={tMaxV} onChange={(e) => setTMaxV(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-ui text-xs focus:border-sky-600 focus:outline-none" />
              </div>
            </div>
            <button
              type="button"
              onClick={handleTruckAdd}
              className="w-full rounded-lg bg-sky-700 py-2.5 text-xs font-semibold text-white hover:bg-sky-800 transition-colors"
            >
              Add Vehicle
            </button>
          </div>
        </div>
      )}
    </PortalShell>
  );
};
