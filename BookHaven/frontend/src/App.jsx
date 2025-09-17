import React from 'react';
import { Loader2 } from 'lucide-react';
import { AppProvider } from './context/AppContext';
import { useApp } from './hooks/useApp';
import Layout from './components/layout/Layout';
import Dashboard from './components/pages/Dashboard';
import DiscoverBooks from './components/pages/DiscoverBooks';
import Communities from './components/pages/Communities';
import Collections from './components/pages/Collections';
import Discussions from './components/pages/Discussions';

const AppContent = () => {
    const { currentView, loadingAuth, currentUser } = useApp();

    const renderCurrentView = () => {
        switch (currentView) {
            case 'discover': 
                return <DiscoverBooks />;
            case 'communities': 
                return <Communities />;
            case 'collections': 
                return currentUser ? <Collections /> : <p className="text-center mt-8">Please sign in to view your collections.</p>;
            case 'discussions': 
                return <Discussions />;
            default: 
                return <Dashboard />;
        }
    };

    if (loadingAuth) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <Loader2 className="h-12 w-12 animate-spin text-indigo-600" />
            </div>
        );
    }
    
    return (
        <Layout>
            {renderCurrentView()}
        </Layout>
    );
};

const App = () => {
    return (
        <AppProvider>
            <AppContent />
        </AppProvider>
    );
};

export default App;