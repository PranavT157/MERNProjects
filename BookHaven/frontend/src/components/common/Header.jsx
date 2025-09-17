import React from 'react';
import { Book, LogOut } from 'lucide-react';
import { useApp } from '../../hooks/useApp';

const Header = () => {
  const { currentUser, setCurrentView, setShowLogin, logout } = useApp();

  return (
    <header className="bg-white shadow-sm border-b">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center py-4">
          <div className="flex items-center cursor-pointer" onClick={() => setCurrentView('dashboard')}>
            <Book className="h-8 w-8 text-indigo-600 mr-2" />
            <span className="font-bold text-2xl text-gray-800">BookClub</span>
          </div>

          <nav className="hidden md:flex space-x-8">
            <button onClick={() => setCurrentView('dashboard')} className="text-gray-700 hover:text-indigo-600">Dashboard</button>
            <button onClick={() => setCurrentView('discover')} className="text-gray-700 hover:text-indigo-600">Discover</button>
            <button onClick={() => setCurrentView('communities')} className="text-gray-700 hover:text-indigo-600">Communities</button>
            {currentUser && <button onClick={() => setCurrentView('collections')} className="text-gray-700 hover:text-indigo-600">My Collections</button>}
            <button onClick={() => setCurrentView('discussions')} className="text-gray-700 hover:text-indigo-600">Discussions</button>
          </nav>

          {currentUser ? (
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <img src={currentUser.avatar} alt={currentUser.name} className="h-8 w-8 rounded-full" />
                <span className="text-sm font-medium">{currentUser.name}</span>
              </div>
              <button onClick={logout} className="text-gray-600 hover:text-gray-800 flex items-center space-x-1">
                <LogOut className="h-5 w-5" />
                <span>Logout</span>
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowLogin(true)}
              className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;