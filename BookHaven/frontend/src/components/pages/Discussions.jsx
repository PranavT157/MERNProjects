import React, { useState, useEffect } from 'react';
import { Plus, Heart, MessageCircle, Loader2 } from 'lucide-react';
import api from '../../services/api';

const Discussions = () => {
    const [discussions, setDiscussions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [newDiscussion, setNewDiscussion] = useState({ title: '', content: '' });

    const fetchDiscussions = async () => {
        setLoading(true);
        try {
            const res = await api.get('/discussions');
            setDiscussions(res.data.data.discussions);
        } catch (error) {
            console.error("Failed to fetch discussions", error);
        } finally {
            setLoading(false);
        }
    };
    
    useEffect(() => {
        fetchDiscussions();
    }, []);

    const createDiscussion = async (e) => {
        e.preventDefault();
        try {
            await api.post('/discussions', newDiscussion);
            setNewDiscussion({ title: '', content: '' });
            setShowCreateForm(false);
            fetchDiscussions(); // Refresh list
        } catch (error) {
            console.error("Failed to create discussion", error);
            alert(error.response?.data?.message || 'Could not create discussion.');
        }
    };

    const likeDiscussion = async (discussionId) => {
        try {
            const res = await api.post(`/discussions/${discussionId}/like`);
            setDiscussions(discussions.map(d => 
                d._id === discussionId ? { ...d, likes: res.data.data.likeCount, isLiked: res.data.data.isLiked } : d
            ));
        } catch (error) {
            console.error("Failed to like discussion", error);
        }
    };
  
    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="flex justify-between items-center mb-8">
                <h1 className="text-3xl font-bold text-gray-900">Discussions</h1>
                <button
                    onClick={() => setShowCreateForm(true)}
                    className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 flex items-center"
                >
                    <Plus className="h-5 w-5 mr-2" />
                    Start Discussion
                </button>
            </div>
            
            {showCreateForm && (
                <div className="bg-white p-6 rounded-lg shadow-md mb-8">
                    <h2 className="text-xl font-semibold mb-4">Start a New Discussion</h2>
                    <form onSubmit={createDiscussion}>
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 mb-2">Title</label>
                            <input
                                type="text"
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                value={newDiscussion.title}
                                onChange={(e) => setNewDiscussion({ ...newDiscussion, title: e.target.value })}
                                required
                            />
                        </div>
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 mb-2">Content</label>
                            <textarea
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                rows="4"
                                value={newDiscussion.content}
                                onChange={(e) => setNewDiscussion({ ...newDiscussion, content: e.target.value })}
                                required
                            />
                        </div>
                        <div className="flex space-x-4">
                            <button 
                                type="submit" 
                                className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700"
                            >
                                Create Discussion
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
                <div className="space-y-6">
                    {discussions.map((discussion) => (
                        <div key={discussion._id} className="bg-white rounded-lg shadow-md p-6">
                            <div className="flex-1">
                                <h3 className="text-lg font-semibold text-gray-900 mb-2">{discussion.title}</h3>
                                <div className="flex items-center space-x-4 text-sm text-gray-600 mb-3">
                                    <span>by {discussion.author.name}</span>
                                    <span>{new Date(discussion.createdAt).toLocaleDateString()}</span> 
                                </div>
                                <p className="text-gray-700 mb-4">{discussion.content}</p>
                            </div>
                            <div className="flex justify-between items-center">
                                <div className="flex space-x-6 text-sm text-gray-600">
                                    <button 
                                        onClick={() => likeDiscussion(discussion._id)}
                                        className={`flex items-center hover:text-red-600 ${discussion.isLiked ? 'text-red-600' : ''}`}
                                    >
                                        <Heart className="h-4 w-4 mr-1" />
                                        {discussion.likeCount}
                                    </button>
                                    <span className="flex items-center">
                                        <MessageCircle className="h-4 w-4 mr-1" />
                                        {discussion.replyCount} replies
                                    </span>
                                </div>
                                <button className="text-indigo-600 hover:text-indigo-800 font-medium">
                                    Join Discussion
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default Discussions;
