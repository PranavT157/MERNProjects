import React, { useState, useEffect } from 'react';
import { Plus, Loader2, MessageCircle } from 'lucide-react';
import api from '../../services/api';
import CommunityChat from './CommunityChat';

const Communities = () => {
    const [communities, setCommunities] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [newCommunity, setNewCommunity] = useState({ name: '', description: '', category: 'General' });
    const [selectedCommunityId, setSelectedCommunityId] = useState(null);

    const fetchCommunities = async () => {
        setLoading(true);
        try {
            const res = await api.get('/communities');
            setCommunities(res.data.data.communities);
        } catch (error) {
            console.error("Failed to fetch communities", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCommunities();
    }, []);

    const toggleJoin = async (communityId, isJoined) => {
        try {
            const endpoint = isJoined ? `/communities/${communityId}/leave` : `/communities/${communityId}/join`;
            await api.post(endpoint);
            // Refresh the list to show updated member count and join status
            fetchCommunities();
        } catch (error) {
            console.error("Failed to update membership", error);
            alert(error.response?.data?.message || 'Could not update membership.');
        }
    };

    const createCommunity = async (e) => {
        e.preventDefault();
        try {
            const res = await api.post('/communities', newCommunity);
            setCommunities([...communities, res.data.data.community]);
            setNewCommunity({ name: '', description: '', category: 'General' });
            setShowCreateForm(false);
        } catch (error) {
            console.error("Failed to create community", error);
            alert(error.response?.data?.message || 'Could not create community.');
        }
    };

    return (
        <>
            {selectedCommunityId ? (
                <CommunityChat 
                    communityId={selectedCommunityId} 
                    onBack={() => setSelectedCommunityId(null)} 
                />
            ) : (
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="flex justify-between items-center mb-8">
                <h1 className="text-3xl font-bold text-gray-900">Communities</h1>
                <button
                    onClick={() => setShowCreateForm(true)}
                    className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 flex items-center"
                >
                    <Plus className="h-5 w-5 mr-2" />
                    Create Community
                </button>
            </div>
            
            {showCreateForm && (
                <div className="bg-white p-6 rounded-lg shadow-md mb-8">
                    <h2 className="text-xl font-semibold mb-4">Create New Community</h2>
                    <form onSubmit={createCommunity}>
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 mb-2">Name</label>
                            <input
                                type="text"
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                value={newCommunity.name}
                                onChange={(e) => setNewCommunity({ ...newCommunity, name: e.target.value })}
                                required
                            />
                        </div>
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                            <textarea
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                rows="3"
                                value={newCommunity.description}
                                onChange={(e) => setNewCommunity({ ...newCommunity, description: e.target.value })}
                                required
                            />
                        </div>
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 mb-2">Category</label>
                            <select
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                value={newCommunity.category}
                                onChange={(e) => setNewCommunity({ ...newCommunity, category: e.target.value })}
                            >
                                <option value="General">General</option>
                                <option value="Fiction">Fiction</option>
                                <option value="Non-Fiction">Non-Fiction</option>
                                <option value="Science Fiction">Science Fiction</option>
                                <option value="Fantasy">Fantasy</option>
                                <option value="Mystery">Mystery</option>
                                <option value="Romance">Romance</option>
                                <option value="Biography">Biography</option>
                                <option value="History">History</option>
                                <option value="Self-Help">Self-Help</option>
                                <option value="Business">Business</option>
                                <option value="Technology">Technology</option>
                            </select>
                        </div>
                        <div className="flex space-x-4">
                            <button
                                type="submit"
                                className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700"
                            >
                                Create Community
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
                    {communities.map((community) => (
                        <div key={community._id} className="bg-white rounded-lg shadow-md p-6">
                            <div className="flex justify-between items-start mb-4">
                                <div>
                                    <h3 className="text-lg font-semibold text-gray-900">{community.name}</h3>
                                    <p className="text-sm text-indigo-600">{community.category}</p>
                                </div>
                                <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded-full text-xs">
                                    {community.memberCount} members
                                </span>
                            </div>
                            
                            <p className="text-gray-600 text-sm mb-4">{community.description}</p>
                            
                            <div className="flex space-x-2">
                                <button
                                    onClick={() => toggleJoin(community._id, community.isJoined)}
                                    className={`flex-1 py-2 px-4 rounded-md text-sm font-medium ${
                                        community.isJoined
                                            ? 'bg-gray-200 text-gray-800 hover:bg-gray-300'
                                            : 'bg-indigo-600 text-white hover:bg-indigo-700'
                                    }`}
                                >
                                    {community.isJoined ? 'Leave' : 'Join'}
                                </button>
                                
                                {community.isJoined && (
                                    <button
                                        onClick={() => setSelectedCommunityId(community._id)}
                                        className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 flex items-center space-x-1"
                                    >
                                        <MessageCircle className="h-4 w-4" />
                                        <span>Chat</span>
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
            )}
        </>
    );
};

export default Communities;