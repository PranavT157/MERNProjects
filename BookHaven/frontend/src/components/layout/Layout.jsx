import React from 'react';
import Header from '../common/Header';
import LoginModal from '../common/LoginModal';

const Layout = ({ children }) => {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Header />
      <main className="flex-grow">
        {children}
      </main>
      
      <footer className="bg-white border-t mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <p className="text-center text-gray-500">© 2024 BookClub. All rights reserved.</p>
        </div>
      </footer>
      
      <LoginModal />
    </div>
  );
};

export default Layout;