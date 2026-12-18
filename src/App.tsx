import React, { useState } from 'react';
import { OptiCorpProvider } from './data/dbContext';
import { User } from './types/opticorp';
import { LoginPortal } from './components/LoginPortal';
import { AdminPortal } from './components/AdminPortal';
import { CustomerPortal } from './components/CustomerPortal';
import { DispatcherPortal } from './components/DispatcherPortal';

const OptiCorpRouter: React.FC = () => {
  const [activeUser, setActiveUser] = useState<User | null>(null);

  if (!activeUser) {
    return <LoginPortal onLoginSuccess={setActiveUser} />;
  }

  if (activeUser.Role === 'Admin') {
    return <AdminPortal currentUser={activeUser} onLogout={() => setActiveUser(null)} />;
  }

  if (activeUser.Role === 'Consumer') {
    return <CustomerPortal currentUser={activeUser} onLogout={() => setActiveUser(null)} />;
  }

  return <DispatcherPortal currentUser={activeUser} onLogout={() => setActiveUser(null)} />;
};

export function App() {
  return (
    <OptiCorpProvider>
      <OptiCorpRouter />
    </OptiCorpProvider>
  );
}

export default App;
