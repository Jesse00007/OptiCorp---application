import React, { useMemo, useState } from 'react';
import { InventoryItem, User, WardrobeViewItem } from '../types/opticorp';
import { useOptiCorpDb } from '../data/dbContext';
import { PortalShell } from './PortalShell';
import { formatCurrency, parseRealAmount } from '../utils/validation';
import {
  CLEAN_COST,
  DEFAULT_TEMP,
  DISCARD_COST,
  MAINTENANCE_COST,
  MAX_DEPOSIT,
  MIN_DEPOSIT,
  OutfitSelection,
  checkOutfitCompatibility,
  fetchCityWeather,
  recommendOutfit,
} from '../utils/garmentAlgorithm';

type CustomerTab = 'dashboard' | 'wardrobe' | 'wallet' | 'shop';
type WardrobeSubTab = 'general' | 'event';

const TAB_LABELS: Record<CustomerTab, string> = {
  dashboard: 'Overview',
  wardrobe: 'Wardrobe',
  wallet: 'Wallet',
  shop: 'Catalog Shop',
};

interface CustomerPortalProps {
  currentUser: User;
  onLogout: () => void;
}

export const CustomerPortal: React.FC<CustomerPortalProps> = ({ currentUser, onLogout }) => {
  const {
    db,
    showAlert,
    showConfirm,
    getConsumerWardrobe,
    getShopItemsForConsumer,
    depositFunds,
    cleanGarment,
    maintainGarment,
    discardGarment,
    purchaseItem,
    wearOutfit,
  } = useOptiCorpDb();

  const liveUser = db.users.find((u) => u.UserID === currentUser.UserID) ?? currentUser;
  const wardrobe = useMemo(
    () => getConsumerWardrobe(liveUser.UserID),
    [db.wardrobes, db.inventory, liveUser.UserID]
  );
  const shopItems = useMemo(
    () => getShopItemsForConsumer(liveUser.UserID),
    [db.wardrobes, db.inventory, liveUser.UserID]
  );

  const [tab, setTab] = useState<CustomerTab>('dashboard');
  const [wardSubTab, setWardSubTab] = useState<WardrobeSubTab>('general');
  const [searchQuery, setSearchQuery] = useState('');

  // General Wardrobe state
  const [selWardItem, setSelWardItem] = useState<WardrobeViewItem | null>(null);
  const [discardMode, setDiscardMode] = useState<number>(-1);

  // Event Outfit state
  const [formalityIdx, setFormalityIdx] = useState<number>(0);
  const [weatherFetched, setWeatherFetched] = useState(false);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [currentTemp, setCurrentTemp] = useState<number>(DEFAULT_TEMP);
  const [consoleLines, setConsoleLines] = useState<string[]>([
    'Select a dress code and check the weather to generate or test an outfit.',
  ]);
  const [outfit, setOutfit] = useState<OutfitSelection>({
    top: null,
    bottom: null,
    shoes: null,
    outerwear: null,
  });

  // Wallet state
  const [depositInput, setDepositInput] = useState('');

  // Shop state
  const [selShopItem, setSelShopItem] = useState<InventoryItem | null>(null);

  const filteredWardrobe = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return wardrobe;
    return wardrobe.filter(
      (w) =>
        w.Item_Name.toLowerCase().includes(q) ||
        w.BrandID.toLowerCase().includes(q) ||
        w.Category.toLowerCase().includes(q) ||
        w.Color_Family.toLowerCase().includes(q)
    );
  }, [wardrobe, searchQuery]);

  const filteredShop = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return shopItems;
    return shopItems.filter(
      (s) =>
        s.Item_Name.toLowerCase().includes(q) ||
        s.BrandID.toLowerCase().includes(q) ||
        s.Category.toLowerCase().includes(q) ||
        s.Color_Family.toLowerCase().includes(q)
    );
  }, [shopItems, searchQuery]);

  const hasFunds = (cost: number) => liveUser.Budget >= cost;

  const handleWardrobeInfo = () => {
    const totalCost = wardrobe.reduce((sum, w) => sum + w.Price, 0);
    const dirtyCount = wardrobe.filter((w) => !w.Is_Clean).length;
    showAlert(
      `WARDROBE INFO\nWARDROBE VALUE: ${formatCurrency(totalCost)}\n${dirtyCount} out of ${wardrobe.length} items need washing (${wardrobe.length - dirtyCount} clean).`,
      'Wardrobe Summary'
    );
  };

  const handleClean = () => {
    if (!selWardItem) return showAlert('Please select an item from your wardrobe.');
    const fresh = wardrobe.find((w) => w.ItemID === selWardItem.ItemID) ?? selWardItem;
    if (fresh.Is_Clean) return showAlert('That item is already clean.');
    if (!hasFunds(CLEAN_COST)) {
      return showAlert(
        'You do not have enough funds to clean this item. Deposit more money in order to wash it.'
      );
    }
    showConfirm(
      `Clean this item? A cost of ${formatCurrency(CLEAN_COST)} will be charged.`,
      () => {
        cleanGarment(liveUser.UserID, fresh.ItemID, CLEAN_COST);
        setSelWardItem({ ...fresh, Is_Clean: true });
        showAlert(`Item cleaned. ${formatCurrency(CLEAN_COST)} charged.`);
      }
    );
  };

  const handleMaintain = () => {
    if (!selWardItem) return showAlert('Please select an item from your wardrobe.');
    if (!hasFunds(MAINTENANCE_COST)) {
      return showAlert('You do not have enough funds to maintain this item.');
    }
    showConfirm(
      `Maintain this item? A cost of ${formatCurrency(MAINTENANCE_COST)} will be charged.`,
      () => {
        maintainGarment(liveUser.UserID, selWardItem.ItemID, MAINTENANCE_COST);
        setSelWardItem({
          ...selWardItem,
          Times_Worn: Math.max(0, selWardItem.Times_Worn - 3),
        });
        showAlert(`Item maintained. ${formatCurrency(MAINTENANCE_COST)} charged.`);
      }
    );
  };

  const handleDiscard = () => {
    if (!selWardItem) return showAlert('Please select an item from your wardrobe.');
    if (discardMode === -1) return showAlert('Please choose a method of discarding the item.');
    if (!hasFunds(DISCARD_COST)) {
      return showAlert('You do not have enough funds to discard this item.');
    }
    showConfirm(
      `Permanently ${discardMode === 1 ? 'donate' : 'discard'} ${selWardItem.Item_Name}?\nA cost of ${formatCurrency(DISCARD_COST)} will be charged. This cannot be undone.`,
      () => {
        discardGarment(liveUser.UserID, selWardItem.ItemID, DISCARD_COST);
        setSelWardItem(null);
        showAlert(`${selWardItem.Item_Name} discarded.`);
      },
      { warning: true }
    );
  };

  const handleCheckWeather = async () => {
    setWeatherLoading(true);
    const info = await fetchCityWeather(liveUser.City);
    setWeatherLoading(false);
    setCurrentTemp(info.temp);
    setWeatherFetched(true);
    setConsoleLines(info.lines);
  };

  const handleGenerateOutfit = () => {
    if (formalityIdx === 0) {
      return showAlert('Please choose a dress code before generating an outfit.');
    }
    if (!weatherFetched) {
      return showAlert(
        "Please fetch the current weather first, so the outfit can be matched to today's temperature."
      );
    }
    const result = recommendOutfit(wardrobe, formalityIdx, currentTemp);
    if (result.error) {
      showAlert(result.error);
      return;
    }
    if (result.outfit && result.lines) {
      setOutfit(result.outfit);
      setConsoleLines(result.lines);
    }
  };

  const handleSelectEventPiece = (item: WardrobeViewItem) => {
    if (!item.Is_Clean) {
      showAlert(
        'This clothing item is dirty and cannot be worn in your outfit. Select another or wash the item.'
      );
      return;
    }
    setOutfit((prev) => {
      if (item.Category === 'Top') return { ...prev, top: item };
      if (item.Category === 'Bottom') return { ...prev, bottom: item };
      if (item.Category === 'Shoes') return { ...prev, shoes: item };
      if (item.Category === 'Outerwear') return { ...prev, outerwear: item };
      return prev;
    });
  };

  const handleCheckOutfit = () => {
    if (!outfit.top) return showAlert('Generate an outfit first, or select one to check.');
    setConsoleLines(checkOutfitCompatibility(outfit, formalityIdx, currentTemp));
  };

  const handleFinaliseOutfit = () => {
    if (!outfit.top) return showAlert('Generate an outfit before finalising it.');
    showConfirm(
      'Wear this outfit today?\nEach piece will be marked as worn and will need cleaning.',
      () => {
        const ids = [outfit.top, outfit.bottom, outfit.shoes, outfit.outerwear]
          .filter((g): g is WardrobeViewItem => g !== null)
          .map((g) => g.ItemID);
        const count = wearOutfit(liveUser.UserID, ids);
        setOutfit({ top: null, bottom: null, shoes: null, outerwear: null });
        showAlert(
          `${count} item(s) marked as worn. Remember to clean them before wearing again.`
        );
      }
    );
  };

  const handleDeposit = (e: React.FormEvent) => {
    e.preventDefault();
    if (depositInput.trim() === '') return showAlert('Please enter an amount to deposit.');
    const amt = parseRealAmount(depositInput);
    if (amt === null) {
      return showAlert(
        `"${depositInput}" is not a valid amount.\nEnter digits only, for example 250 or 250.50`
      );
    }
    if (amt <= 0) return showAlert('The deposit must be greater than R0.00.');
    if (amt < MIN_DEPOSIT) return showAlert(`The minimum deposit is ${formatCurrency(MIN_DEPOSIT)}.`);
    if (amt > MAX_DEPOSIT) {
      return showAlert(
        `The maximum single deposit is ${formatCurrency(MAX_DEPOSIT)}.\nPlease check the amount you entered.`
      );
    }
    if (Math.abs(amt * 100 - Math.round(amt * 100)) > 0.001) {
      return showAlert('Enter at most two decimal places, for example 250.50');
    }

    showConfirm(`Deposit ${formatCurrency(amt)} into your OptiCorp wallet?`, () => {
      const { oldBudget, newBudget } = depositFunds(liveUser.UserID, amt);
      setDepositInput('');
      showAlert(
        `${formatCurrency(amt)} deposited successfully.\nPrevious balance : ${formatCurrency(
          oldBudget
        )}\nNew balance      : ${formatCurrency(newBudget)}`
      );
    });
  };

  const handlePurchase = () => {
    if (!selShopItem) return showAlert('Please select an item to purchase.');
    if (!hasFunds(selShopItem.Price)) {
      return showAlert(
        `You cannot afford ${selShopItem.Item_Name}.\nPrice ${formatCurrency(
          selShopItem.Price
        )}, balance ${formatCurrency(liveUser.Budget)}.`
      );
    }
    showConfirm(
      `Purchase ${selShopItem.Item_Name} for ${formatCurrency(selShopItem.Price)}?`,
      () => {
        const res = purchaseItem(liveUser.UserID, selShopItem.ItemID);
        if (!res.ok) {
          showAlert(res.error ?? 'The purchase could not be completed.');
          return;
        }
        showAlert(`${selShopItem.Item_Name} purchased and added to your wardrobe.`);
        setSelShopItem(null);
      }
    );
  };

  const cleanCount = wardrobe.filter((w) => w.Is_Clean).length;
  const totalWardrobeValue = wardrobe.reduce((sum, w) => sum + w.Price, 0);

  const navItems = [
    { id: 'dashboard', label: 'Overview' },
    { id: 'wardrobe', label: 'Wardrobe', count: wardrobe.length },
    { id: 'wallet', label: 'Wallet', count: formatCurrency(liveUser.Budget) },
    { id: 'shop', label: 'Catalog Shop', count: shopItems.length },
  ];

  return (
    <PortalShell
      portalTitle="Consumer Workspace"
      activeSectionLabel={TAB_LABELS[tab]}
      currentUser={liveUser}
      navItems={navItems}
      activeNavId={tab}
      onSelectNav={(id) => {
        setTab(id as CustomerTab);
        setSearchQuery('');
      }}
      onLogout={onLogout}
      headerExtra={
        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-600 whitespace-nowrap">
          <span>Balance</span>
          <span className="font-mono-ui font-semibold text-emerald-700">
            {formatCurrency(liveUser.Budget)}
          </span>
        </div>
      }
    >
      {/* OVERVIEW */}
      {tab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <button
              type="button"
              onClick={() => setTab('wardrobe')}
              className="rounded-xl border border-slate-200 bg-white p-6 text-left hover:border-sky-500 transition-colors"
            >
              <div className="text-xs font-medium text-slate-500">Personal Wardrobe</div>
              <div className="mt-2 font-mono-ui text-2xl font-semibold text-slate-900">
                {wardrobe.length} garments
              </div>
              <div className="mt-2 text-xs text-slate-500">
                {cleanCount} clean · {wardrobe.length - cleanCount} in wash · Valued at{' '}
                <span className="font-mono-ui">{formatCurrency(totalWardrobeValue)}</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTab('wallet')}
              className="rounded-xl border border-slate-200 bg-white p-6 text-left hover:border-sky-500 transition-colors"
            >
              <div className="text-xs font-medium text-slate-500">Wallet Balance</div>
              <div className="mt-2 font-mono-ui text-2xl font-semibold text-emerald-700">
                {formatCurrency(liveUser.Budget)}
              </div>
              <div className="mt-2 text-xs text-slate-500">
                Available for garment care and new purchases
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTab('shop')}
              className="rounded-xl border border-slate-200 bg-white p-6 text-left hover:border-sky-500 transition-colors"
            >
              <div className="text-xs font-medium text-slate-500">Catalog Shop</div>
              <div className="mt-2 font-mono-ui text-2xl font-semibold text-slate-900">
                {shopItems.length} in stock
              </div>
              <div className="mt-2 text-xs text-slate-500">
                Items from partner brands not yet owned
              </div>
            </button>
          </div>
        </div>
      )}

      {/* WARDROBE TAB */}
      {tab === 'wardrobe' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
              <button
                type="button"
                onClick={() => setWardSubTab('general')}
                className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  wardSubTab === 'general'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                General Wardrobe
              </button>
              <button
                type="button"
                onClick={() => setWardSubTab('event')}
                className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  wardSubTab === 'event'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Event Outfit Engine
              </button>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search wardrobe..."
                className="w-56 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-sky-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleWardrobeInfo}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                Wardrobe Summary
              </button>
            </div>
          </div>

          {wardSubTab === 'general' ? (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <div className="xl:col-span-8 rounded-xl border border-slate-200 bg-white overflow-auto max-h-[560px]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold">ID</th>
                      <th className="px-3 py-2.5 font-semibold">Item Name</th>
                      <th className="px-3 py-2.5 font-semibold">Brand</th>
                      <th className="px-3 py-2.5 font-semibold">Category</th>
                      <th className="px-3 py-2.5 font-semibold">Colour</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Formality</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Warmth</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Worn</th>
                      <th className="px-3 py-2.5 font-semibold">State</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredWardrobe.map((w) => (
                      <tr
                        key={w.WardrobeID}
                        onClick={() => setSelWardItem(w)}
                        className={`cursor-pointer border-b border-slate-100 hover:bg-slate-50 ${
                          selWardItem?.WardrobeID === w.WardrobeID ? 'bg-sky-50' : ''
                        }`}
                      >
                        <td className="px-3 py-2 font-mono-ui font-medium text-slate-800">{w.WardrobeID}</td>
                        <td className="px-3 py-2 text-slate-900 font-medium">{w.Item_Name}</td>
                        <td className="px-3 py-2 font-mono-ui text-slate-600">{w.BrandID}</td>
                        <td className="px-3 py-2 text-slate-600">{w.Category}</td>
                        <td className="px-3 py-2 text-slate-600">{w.Color_Family}</td>
                        <td className="px-3 py-2 font-mono-ui text-right text-slate-700">{w.Formality_Score}</td>
                        <td className="px-3 py-2 font-mono-ui text-right text-slate-700">{w.Warmth_Rating}</td>
                        <td className="px-3 py-2 font-mono-ui text-right text-slate-700">{w.Times_Worn}</td>
                        <td className="px-3 py-2">
                          <span
                            className={`text-xs font-semibold ${
                              w.Is_Clean ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {w.Is_Clean ? 'Clean' : 'Needs wash'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="xl:col-span-4 rounded-xl border border-slate-200 bg-white p-5 space-y-5 h-fit">
                <div className="flex h-60 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                  {selWardItem ? (
                    <img
                      src={`/clothes/${selWardItem.ItemID}.jpg`}
                      alt={selWardItem.Item_Name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain p-3"
                    />
                  ) : (
                    <span className="text-xs text-slate-400">
                      Select a garment from your wardrobe
                    </span>
                  )}
                </div>

                {selWardItem && (
                  <div className="border-b border-slate-200 pb-3">
                    <div className="text-sm font-bold text-slate-900">{selWardItem.Item_Name}</div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                      <span>{selWardItem.Category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{selWardItem.Color_Family}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          (wardrobe.find((x) => x.WardrobeID === selWardItem.WardrobeID) ??
                            selWardItem).Is_Clean
                            ? 'text-emerald-700 font-semibold'
                            : 'text-amber-700 font-semibold'
                        }
                      >
                        {(wardrobe.find((x) => x.WardrobeID === selWardItem.WardrobeID) ??
                          selWardItem).Is_Clean
                          ? 'Clean'
                          : 'Needs wash'}
                      </span>
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={handleClean}
                    className="w-full rounded-lg bg-sky-700 py-2.5 text-xs font-semibold text-white hover:bg-sky-800 transition-colors"
                  >
                    Wash Garment ({formatCurrency(CLEAN_COST)})
                  </button>
                  <button
                    type="button"
                    onClick={handleMaintain}
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    Repair & Maintain ({formatCurrency(MAINTENANCE_COST)})
                  </button>

                  <div className="pt-2 border-t border-slate-200">
                    <div className="mb-2 text-xs font-semibold text-slate-700">
                      Retire Garment
                    </div>
                    <div className="flex gap-5 mb-3 text-xs text-slate-700">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="discardMode"
                          checked={discardMode === 0}
                          onChange={() => setDiscardMode(0)}
                          className="accent-red-600"
                        />
                        Discard
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="discardMode"
                          checked={discardMode === 1}
                          onChange={() => setDiscardMode(1)}
                          className="accent-red-600"
                        />
                        Donate
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={handleDiscard}
                      className="w-full rounded-lg border border-red-300 bg-red-50 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors"
                    >
                      Confirm Retire ({formatCurrency(DISCARD_COST)})
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* EVENT OUTFIT ENGINE */
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <div className="xl:col-span-5 rounded-xl border border-slate-200 bg-white overflow-auto max-h-[560px]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold">Item</th>
                      <th className="px-3 py-2.5 font-semibold">Category</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Form</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Warm</th>
                      <th className="px-3 py-2.5 font-semibold">State</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredWardrobe.map((w) => (
                      <tr
                        key={w.WardrobeID}
                        onClick={() => handleSelectEventPiece(w)}
                        className="cursor-pointer border-b border-slate-100 hover:bg-slate-50"
                      >
                        <td className="px-3 py-2 font-medium text-slate-800">{w.Item_Name}</td>
                        <td className="px-3 py-2 text-slate-600">{w.Category}</td>
                        <td className="px-3 py-2 font-mono-ui text-right text-slate-700">{w.Formality_Score}</td>
                        <td className="px-3 py-2 font-mono-ui text-right text-slate-700">{w.Warmth_Rating}</td>
                        <td className="px-3 py-2">
                          <span className={w.Is_Clean ? 'text-emerald-700 font-medium' : 'text-amber-700'}>
                            {w.Is_Clean ? 'Clean' : 'Dirty'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="xl:col-span-7 space-y-5">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {(
                    [
                      ['Top', outfit.top],
                      ['Bottom', outfit.bottom],
                      ['Shoes', outfit.shoes],
                      ['Outerwear', outfit.outerwear],
                    ] as [string, WardrobeViewItem | null][]
                  ).map(([label, piece]) => (
                    <div
                      key={label}
                      className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-3"
                    >
                      <span className="mb-2 text-xs font-semibold text-slate-500">
                        {label}
                      </span>
                      <div className="flex h-32 w-full items-center justify-center overflow-hidden rounded-lg bg-slate-50">
                        {piece ? (
                          <img
                            src={`/clothes/${piece.ItemID}.jpg`}
                            alt={piece.Item_Name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-contain p-1"
                          />
                        ) : (
                          <span className="text-xs text-slate-400">Empty</span>
                        )}
                      </div>
                      <span className="mt-2 line-clamp-1 text-center text-xs font-medium text-slate-700">
                        {piece ? piece.Item_Name : '—'}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-4">
                  <select
                    value={formalityIdx}
                    onChange={(e) => setFormalityIdx(Number(e.target.value))}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium focus:border-sky-600 focus:outline-none"
                  >
                    <option value={0}>Select Dress Code...</option>
                    <option value={1}>Casual (1–3)</option>
                    <option value={2}>Smart Casual (4–7)</option>
                    <option value={3}>Formal (8–10)</option>
                  </select>
                  <button
                    type="button"
                    disabled={weatherLoading}
                    onClick={handleCheckWeather}
                    className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    {weatherLoading ? 'Fetching...' : 'Check Weather'}
                  </button>
                  <button
                    type="button"
                    onClick={handleGenerateOutfit}
                    className="rounded-lg bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 whitespace-nowrap"
                  >
                    Generate Outfit
                  </button>
                  <button
                    type="button"
                    onClick={handleCheckOutfit}
                    className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    Check Compatibility
                  </button>
                  <button
                    type="button"
                    onClick={handleFinaliseOutfit}
                    className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                  >
                    Wear Outfit
                  </button>
                </div>

                <pre className="max-h-60 overflow-auto rounded-xl border border-slate-200 bg-slate-900 p-5 font-mono-ui text-xs leading-relaxed text-slate-100">
                  {consoleLines.join('\n')}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}

      {/* WALLET TAB */}
      {tab === 'wallet' && (
        <div className="max-w-lg rounded-xl border border-slate-200 bg-white p-6 space-y-6">
          <div>
            <div className="text-xs font-medium text-slate-500">Current Balance</div>
            <div className="mt-1 font-mono-ui text-3xl font-bold text-emerald-700">
              {formatCurrency(liveUser.Budget)}
            </div>
          </div>

          <form onSubmit={handleDeposit} className="space-y-4 border-t border-slate-200 pt-5">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Deposit Amount (R50.00 – R10,000.00)
              </label>
              <input
                type="text"
                value={depositInput}
                onChange={(e) => setDepositInput(e.target.value)}
                placeholder="250.00"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono-ui text-sm focus:border-sky-600 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-sky-700 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 transition-colors"
            >
              Deposit Funds
            </button>
          </form>
        </div>
      )}

      {/* SHOP TAB */}
      {tab === 'shop' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="xl:col-span-8 rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">
                Available Catalog ({filteredShop.length})
              </h2>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search item, brand, category, colour..."
                className="w-full sm:w-72 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div className="overflow-auto max-h-[560px]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">Item Name</th>
                    <th className="px-3 py-2.5 font-semibold">Brand</th>
                    <th className="px-3 py-2.5 font-semibold">Category</th>
                    <th className="px-3 py-2.5 font-semibold">Colour</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Form</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Warm</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Price</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Stock</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredShop.map((item) => (
                    <tr
                      key={item.ItemID}
                      onClick={() => setSelShopItem(item)}
                      className={`cursor-pointer border-b border-slate-100 hover:bg-slate-50 ${
                        selShopItem?.ItemID === item.ItemID ? 'bg-sky-50' : ''
                      }`}
                    >
                      <td className="px-3 py-2 font-medium text-slate-900">{item.Item_Name}</td>
                      <td className="px-3 py-2 font-mono-ui text-slate-600">{item.BrandID}</td>
                      <td className="px-3 py-2 text-slate-600">{item.Category}</td>
                      <td className="px-3 py-2 text-slate-600">{item.Color_Family}</td>
                      <td className="px-3 py-2 font-mono-ui text-right text-slate-700">{item.Formality_Score}</td>
                      <td className="px-3 py-2 font-mono-ui text-right text-slate-700">{item.Warmth_Rating}</td>
                      <td className="px-3 py-2 font-mono-ui text-right font-medium text-slate-900">{formatCurrency(item.Price)}</td>
                      <td className="px-3 py-2 font-mono-ui text-right text-slate-600">{item.Quantity_Stock}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="xl:col-span-4 rounded-xl border border-slate-200 bg-white p-5 space-y-5 h-fit">
            <div className="flex h-60 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
              {selShopItem ? (
                <img
                  src={`/clothes/${selShopItem.ItemID}.jpg`}
                  alt={selShopItem.Item_Name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain p-3"
                />
              ) : (
                <span className="text-xs text-slate-400">Select an item to preview</span>
              )}
            </div>

            {selShopItem && (
              <div>
                <div className="text-sm font-bold text-slate-900">{selShopItem.Item_Name}</div>
                <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                  <span>{selShopItem.BrandID}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selShopItem.Category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selShopItem.Color_Family}</span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-3 border-t border-slate-200 pt-4 text-xs">
              <div>
                <div className="text-slate-500">Formality</div>
                <div className="mt-1 font-mono-ui text-sm font-semibold text-slate-900">
                  {selShopItem ? `${selShopItem.Formality_Score}/10` : '—'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Warmth</div>
                <div className="mt-1 font-mono-ui text-sm font-semibold text-slate-900">
                  {selShopItem ? `${selShopItem.Warmth_Rating}/10` : '—'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Price</div>
                <div className="mt-1 font-mono-ui text-sm font-semibold text-sky-700">
                  {selShopItem ? formatCurrency(selShopItem.Price) : '—'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handlePurchase}
              className="w-full rounded-lg bg-sky-700 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 transition-colors"
            >
              Purchase Item
            </button>
          </div>
        </div>
      )}
    </PortalShell>
  );
};
