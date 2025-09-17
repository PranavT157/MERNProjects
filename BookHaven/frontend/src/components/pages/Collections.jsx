import React, { useState, useEffect } from 'react';
import { Plus, Eye, EyeOff, Book, Loader2 } from 'lucide-react';
import { useApp } from '../../hooks/useApp';
import api from '../../services/api';

const Collections = () => {
    const { collections, setCollections, currentUser } = useApp();
    const [loading, setLoading] = useState(true);
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [newCollection, setNewCollection] = useState({ name: '', isPublic: false });

    useEffect(() => {
        if (currentUser) {
            setLoading(false); // Data is already in context
        }
    }, [currentUser, collections]);

    const createCollection = async (e) => {
        e.preventDefault();
        try {
            const res = await api.post('/collections', newCollection);
            setCollections([...collections, res.data.data.collection]);
            setNewCollection({ name: '', isPublic: false });
            setShowCreateForm(false);
        } catch (error) {
            console.error("Failed to create collection", error);
            alert(error.response?.data?.message || 'Could not create collection.');
        }
    };

    const toggleVisibility = async (collection) => {
        try {
            const updatedCollection = { ...collection, isPublic: !collection.isPublic };
            await api.put(`/collections/${collection._id}`, { isPublic: updatedCollection.isPublic });
            setCollections(collections.map(c => c._id === collection._id ? updatedCollection : c));
        } catch (error) {
            console.error("Failed to update visibility", error);
            alert('Could not update collection visibility.');
        }
    };
    
    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="flex justify-between items-center mb-8">
                <h1 className="text-3xl font-bold text-gray-900">My Collections</h1>
                <button
                    onClick={() => setShowCreateForm(true)}
                    className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 flex items-center"
                >
                    <Plus className="h-5 w-5 mr-2" />
                    New Collection
                </button>
            </div>

            {showCreateForm && (
                <div className="bg-white p-6 rounded-lg shadow-md mb-8">
                    <h2 className="text-xl font-semibold mb-4">Create New Collection</h2>
                    <form onSubmit={createCollection}>
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 mb-2">Name</label>
                            <input
                                type="text"
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                value={newCollection.name}
                                onChange={(e) => setNewCollection({ ...newCollection, name: e.target.value })}
                                required
                            />
                        </div>
                        <div className="mb-4">
                            <label className="flex items-center">
                                <input
                                    type="checkbox"
                                    className="mr-2"
                                    checked={newCollection.isPublic}
                                    onChange={(e) => setNewCollection({ ...newCollection, isPublic: e.target.checked })}
                                />
                                <span className="text-sm text-gray-700">Make this collection public</span>
                            </label>
                        </div>
                        <div className="flex space-x-4">
                            <button 
                                type="submit" 
                                className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700"
                            >
                                Create Collection
                            </button>
                            <button 
                                type="button" 
                                onClick={() => setShowCreateForm(false)} 
                                className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300"
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                </div>
            )}
            
            {loading ? (
                <div className="text-center">
                    <Loader2 className="h-8 w-8 animate-spin mx-auto text-indigo-600" />
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {collections.map((collection) => (
                        <div key={collection._id} className="bg-white rounded-lg shadow-md p-6">
                            <div className="flex justify-between items-start mb-4">
                                <h3 className="text-lg font-semibold text-gray-900">{collection.name}</h3>
                                <button
                                    onClick={() => toggleVisibility(collection)}
                                    className="text-gray-500 hover:text-gray-700"
                                >
                                    {collection.isPublic ? <Eye className="h-5 w-5" /> : <EyeOff className="h-5 w-5" />}
                                </button>
                            </div>
                            
                            <div className="mb-4">
                                <span className="text-sm text-gray-600">
                                    {collection.bookCount || collection.books.length} books • {collection.isPublic ? 'Public' : 'Private'}
                                </span>
                            </div>
                            
                            {collection.books.length > 0 ? (
                                <div className="grid grid-cols-4 gap-2">
                                    {collection.books.slice(0, 4).map((bookItem, index) => (
                                        <img
                                            key={index}
                                            src={bookItem.book?.imageLinks?.thumbnail || `https://via.placeholder.com/60x80.png/eee/888?text=Book`}
                                            alt={bookItem.book?.title}
                                            className="w-full h-24 object-cover rounded"
                                        />
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-8 text-gray-500">
                                    <Book className="h-8 w-8 mx-auto mb-2 opacity-50" />
                                    <p className="text-sm">No books yet</p>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default Collections;
