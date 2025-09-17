import React, { useState, useEffect, useRef } from 'react';
import { Send, ArrowLeft, Users, Hash } from 'lucide-react';
import { useApp } from '../../hooks/useApp';
import api from '../../services/api';
import websocketService from '../../services/websocket';

const CommunityChat = ({ communityId, onBack }) => {
    const { currentUser } = useApp();
    const [community, setCommunity] = useState(null);
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [members, setMembers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [connectionStatus, setConnectionStatus] = useState('connecting');
    const messagesEndRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    useEffect(() => {
        const fetchCommunityData = async () => {
            try {
                setLoading(true);
                
                // Fetch community details
                const communityRes = await api.get(`/communities/${communityId}`);
                setCommunity(communityRes.data.data.community);
                
                // Fetch community members
                const membersRes = await api.get(`/communities/${communityId}/members`);
                setMembers(membersRes.data.data.members);
                
                // Fetch chat messages
                const messagesRes = await api.get(`/communities/${communityId}/messages`);
                setMessages(messagesRes.data.data.messages);
                
            } catch (error) {
                console.error('Error fetching community data:', error);
                alert('Failed to load community data.');
            } finally {
                setLoading(false);
            }
        };

        fetchCommunityData();

        // Initialize WebSocket connection for real-time chat
        const handleMessage = (data) => {
            if (data.type === 'message') {
                setMessages(prev => [...prev, data.message]);
            } else if (data.type === 'user_joined') {
                setMembers(prev => [...prev, data.user]);
            } else if (data.type === 'user_left') {
                setMembers(prev => prev.filter(member => member._id !== data.userId));
            }
        };

        const handleError = (error) => {
            console.error('WebSocket error:', error);
            setConnectionStatus('error');
        };

        setConnectionStatus('connecting');
        websocketService.connect(communityId, handleMessage, handleError);
        setConnectionStatus('connected');

        // Cleanup WebSocket connection on unmount
        return () => {
            websocketService.disconnect(communityId);
        };
    }, [communityId]);

    const sendMessage = async (e) => {
        e.preventDefault();
        if (!newMessage.trim() || sending) return;

        setSending(true);
        try {
            const messageData = {
                content: newMessage.trim(),
                communityId: communityId
            };

            // Send message via REST API (will also broadcast via WebSocket)
            await api.post(`/communities/${communityId}/messages`, messageData);
            setNewMessage('');
            
        } catch (error) {
            console.error('Error sending message:', error);
            alert('Failed to send message.');
        } finally {
            setSending(false);
        }
    };

    const formatMessageTime = (timestamp) => {
        const date = new Date(timestamp);
        const now = new Date();
        const diffInHours = (now - date) / (1000 * 60 * 60);
        
        if (diffInHours < 24) {
            return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        } else {
            return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-96">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
                    <p className="text-gray-500">Loading community...</p>
                </div>
            </div>
        );
    }

    if (!community) {
        return (
            <div className="text-center py-12">
                <p className="text-gray-500">Community not found.</p>
                <button onClick={onBack} className="mt-4 text-indigo-600 hover:text-indigo-800">
                    Go Back
                </button>
            </div>
        );
    }

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="bg-white rounded-lg shadow-lg overflow-hidden h-[calc(100vh-12rem)]">
                {/* Community Header */}
                <div className="bg-indigo-600 text-white p-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-4">
                            <button 
                                onClick={onBack}
                                className="hover:bg-indigo-700 p-2 rounded-lg transition-colors"
                            >
                                <ArrowLeft className="h-5 w-5" />
                            </button>
                            <div className="flex items-center space-x-2">
                                <Hash className="h-6 w-6" />
                                <div>
                                    <h1 className="text-xl font-bold">{community.name}</h1>
                                    <p className="text-indigo-200 text-sm">{community.category}</p>
                                </div>
                            </div>
                        </div>
                        <div className="flex items-center space-x-2 text-indigo-200">
                            <Users className="h-4 w-4" />
                            <span className="text-sm">{members.length} members</span>
                            {connectionStatus === 'connected' && (
                                <div className="flex items-center space-x-1">
                                    <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                                    <span className="text-xs">Live</span>
                                </div>
                            )}
                            {connectionStatus === 'connecting' && (
                                <span className="text-xs">Connecting...</span>
                            )}
                            {connectionStatus === 'error' && (
                                <span className="text-xs text-red-300">Connection Error</span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex h-full">
                    {/* Chat Area */}
                    <div className="flex-1 flex flex-col">
                        {/* Messages */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-4">
                            {messages.length === 0 ? (
                                <div className="text-center py-12">
                                    <Hash className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                                    <p className="text-gray-500">No messages yet. Start the conversation!</p>
                                </div>
                            ) : (
                                messages.map((message, index) => (
                                    <div key={message._id || index} className="flex space-x-3">
                                        <img
                                            src={message.author.avatar || `https://ui-avatars.com/api/?name=${message.author.name}&background=random`}
                                            alt={message.author.name}
                                            className="w-8 h-8 rounded-full flex-shrink-0"
                                        />
                                        <div className="flex-1">
                                            <div className="flex items-center space-x-2 mb-1">
                                                <span className="font-medium text-sm text-gray-900">
                                                    {message.author.name}
                                                </span>
                                                <span className="text-xs text-gray-500">
                                                    {formatMessageTime(message.createdAt)}
                                                </span>
                                            </div>
                                            <p className="text-gray-800 text-sm leading-relaxed">
                                                {message.content}
                                            </p>
                                        </div>
                                    </div>
                                ))
                            )}
                            <div ref={messagesEndRef} />
                        </div>

                        {/* Message Input */}
                        <div className="border-t p-4">
                            <form onSubmit={sendMessage} className="flex space-x-2">
                                <input
                                    type="text"
                                    value={newMessage}
                                    onChange={(e) => setNewMessage(e.target.value)}
                                    placeholder={`Message #${community.name.toLowerCase()}`}
                                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                    disabled={sending}
                                />
                                <button
                                    type="submit"
                                    disabled={!newMessage.trim() || sending}
                                    className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-1"
                                >
                                    <Send className="h-4 w-4" />
                                </button>
                            </form>
                        </div>
                    </div>

                    {/* Members Sidebar */}
                    <div className="w-64 border-l bg-gray-50">
                        <div className="p-4">
                            <h3 className="font-medium text-gray-900 mb-3">Members ({members.length})</h3>
                            <div className="space-y-2 max-h-96 overflow-y-auto">
                                {members.map((member) => (
                                    <div key={member._id} className="flex items-center space-x-2">
                                        <img
                                            src={member.avatar || `https://ui-avatars.com/api/?name=${member.name}&background=random`}
                                            alt={member.name}
                                            className="w-6 h-6 rounded-full"
                                        />
                                        <span className="text-sm text-gray-700 truncate">
                                            {member.name}
                                            {member._id === currentUser?._id && (
                                                <span className="text-indigo-600 ml-1">(you)</span>
                                            )}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CommunityChat;