import React, { useState } from 'react';
import { User } from '../types/opticorp';
import { useOptiCorpDb } from '../data/dbContext';
import {
  CITIES,
  CITY_CODES,
  isAlphaSpaceStrict,
  isValidPassword,
  isValidUsername,
  presence,
} from '../utils/validation';

interface LoginPortalProps {
  onLoginSuccess: (user: User) => void;
}

type AuthMode = 'login' | 'register';

export const LoginPortal: React.FC<LoginPortalProps> = ({ onLoginSuccess }) => {
  const { db, showAlert, showConfirm, registerConsumer } = useOptiCorpDb();
  const [mode, setMode] = useState<AuthMode>('login');

  // Login fields
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  // Register fields
  const [regName, setRegName] = useState('');
  const [regSurname, setRegSurname] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regCityIndex, setRegCityIndex] = useState<number>(-1);

  const clearLogin = () => {
    setUsername('');
    setPassword('');
  };

  const clearRegister = () => {
    setRegName('');
    setRegSurname('');
    setRegUsername('');
    setRegPassword('');
    setRegCityIndex(-1);
  };

  const handleEnter = (e: React.FormEvent) => {
    e.preventDefault();
    if (username === '') {
      showAlert('Please enter your username.');
      return;
    }
    if (password === '') {
      showAlert('Please enter your password.');
      return;
    }

    const found = db.users.find(
      (u) => u.Username === username && u.Password === password
    );

    if (found) {
      const fullName = `${found.User_Name} ${found.User_Surname}`;
      if (
        found.Role !== 'Admin' &&
        found.Role !== 'Consumer' &&
        found.Role !== 'Dispatcher'
      ) {
        showAlert(
          `Your account has an unrecognised role (${found.Role}). Please contact an administrator.`
        );
        return;
      }
      showAlert(`Welcome back ${fullName}`, 'Login Successful', () => {
        clearLogin();
        onLoginSuccess(found);
      });
    } else {
      showConfirm(
        'Those details do not match an account. Would you like to create one?',
        () => {
          clearLogin();
          setMode('register');
        },
        {
          title: 'Account Not Found',
          onCancel: () => clearLogin(),
        }
      );
    }
  };

  const nextConsumerId = (cityCode: string): string => {
    let highest = 100;
    for (const u of db.users) {
      if (u.UserID.startsWith('CON-')) {
        const num = parseInt(u.UserID.slice(4, 7), 10);
        if (!Number.isNaN(num) && num > highest) {
          highest = num;
        }
      }
    }
    return `CON-${highest + 1}-${cityCode}`;
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (regCityIndex === -1) {
      showAlert('You must select a city!');
      return;
    }
    const city = CITIES[regCityIndex];
    const cityCode = CITY_CODES[city];

    const valid =
      isAlphaSpaceStrict(regName) &&
      presence(regName) &&
      isAlphaSpaceStrict(regSurname) &&
      presence(regSurname) &&
      isValidUsername(regUsername) &&
      presence(regUsername) &&
      isValidPassword(regPassword) &&
      presence(regPassword);

    if (!valid) {
      showAlert(
        'Invalid input. Please try again.\n\n• Name & Surname: letters and spaces only\n• Username: min 3 chars (letters, digits, _, .)\n• Password: min 8 chars with uppercase, lowercase, digit & special character'
      );
      return;
    }

    const newUser: User = {
      UserID: nextConsumerId(cityCode),
      Username: regUsername,
      User_Name: regName,
      User_Surname: regSurname,
      City: city,
      Password: regPassword,
      Budget: 0.0,
      Role: 'Consumer',
    };

    const res = registerConsumer(newUser);
    if (!res.ok) {
      showAlert(res.error ?? 'Could not create account.');
      return;
    }

    showAlert(
      `Account successfully created! Welcome to OptiCorp, ${regName} ${regSurname}`,
      'Registration Complete',
      () => {
        clearRegister();
        onLoginSuccess(newUser);
      }
    );
  };

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-opticorp-canvas">
      {/* Left Architectural Brand Panel */}
      <div className="lg:col-span-5 bg-opticorp-dark-panel text-slate-100 p-8 lg:p-12 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3">
            <img
              src="/Gemini_Generated_Image_th2j2jth2j2jth2j.png"
              alt="OptiCorp"
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-lg bg-slate-800 object-contain p-1 border border-slate-700"
            />
            <span className="text-lg font-bold tracking-tight text-white">OptiCorp</span>
          </div>

          <div className="mt-14 max-w-md">
            <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
              Apparel logistics, fleet routing, and smart wardrobe operations.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">
              Unified workspace connecting South African distribution hubs, fleet dispatchers, and consumer wardrobes on a single inventory ledger.
            </p>
          </div>
        </div>

        {/* Network Summary Strip */}
        <div className="mt-12 grid grid-cols-3 gap-6 border-t border-slate-800 pt-6">
          <div>
            <div className="font-mono-ui text-xl font-semibold text-white">
              {db.warehouses.length}
            </div>
            <div className="mt-1 text-xs text-slate-400">Regional depots</div>
          </div>
          <div>
            <div className="font-mono-ui text-xl font-semibold text-white">
              {db.inventory.length}
            </div>
            <div className="mt-1 text-xs text-slate-400">Catalog garments</div>
          </div>
          <div>
            <div className="font-mono-ui text-xl font-semibold text-white">
              {db.trucks.length}
            </div>
            <div className="mt-1 text-xs text-slate-400">Fleet vehicles</div>
          </div>
        </div>
      </div>

      {/* Right Auth Workspace */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-8 shadow-xs">
          {/* Mode Switcher */}
          <div className="mb-8 flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {mode === 'login' ? 'Sign in to your workspace' : 'Create consumer account'}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {mode === 'login'
                  ? 'Access Admin, Dispatcher, or Consumer portals'
                  : 'Register a personal wardrobe and wallet account'}
              </p>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 shrink-0">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                New User
              </button>
            </div>
          </div>

          {mode === 'login' ? (
            <>
              <form onSubmit={handleEnter} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Username
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                    placeholder="Enter username"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Password
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                    placeholder="Enter password"
                  />
                </div>

                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="submit"
                    className="flex-1 rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 transition-colors"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={clearLogin}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    Clear
                  </button>
                </div>
              </form>

              <div className="mt-8 border-t border-slate-200 pt-5">
                <div className="mb-3 text-xs font-semibold text-slate-500">
                  Quick Tester Accounts
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => {
                      setUsername('sys_vharrison');
                      setPassword('vH@rr1s0n!X');
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left hover:border-sky-400 hover:bg-sky-50 transition-colors"
                  >
                    <div className="text-xs font-semibold text-slate-800">Admin</div>
                    <div className="font-mono-ui text-[11px] text-slate-500">sys_vharrison</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUsername('dsp_cape');
                      setPassword('CptLog!stics9');
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left hover:border-sky-400 hover:bg-sky-50 transition-colors"
                  >
                    <div className="text-xs font-semibold text-slate-800">Dispatcher</div>
                    <div className="font-mono-ui text-[11px] text-slate-500">dsp_cape</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUsername('j.smith_88');
                      setPassword('J@yS_88L0g');
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left hover:border-sky-400 hover:bg-sky-50 transition-colors"
                  >
                    <div className="text-xs font-semibold text-slate-800">Consumer</div>
                    <div className="font-mono-ui text-[11px] text-slate-500">j.smith_88</div>
                  </button>
                </div>
              </div>
            </>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    First Name
                  </label>
                  <input
                    type="text"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Surname
                  </label>
                  <input
                    type="text"
                    value={regSurname}
                    onChange={(e) => setRegSurname(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Username
                  </label>
                  <input
                    type="text"
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Password
                  </label>
                  <input
                    type="password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
                  />
                </div>
              </div>
              <p className="text-xs text-slate-500">
                8-4 rule: minimum 8 characters with uppercase, lowercase, digit, and special character.
              </p>

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  City
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {CITIES.map((city, idx) => (
                    <label
                      key={city}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                        regCityIndex === idx
                          ? 'border-sky-600 bg-sky-50 font-semibold text-sky-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="regCity"
                        checked={regCityIndex === idx}
                        onChange={() => setRegCityIndex(idx)}
                        className="accent-sky-700"
                      />
                      <span>{city}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 transition-colors"
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearRegister();
                    setMode('login');
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Back
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
