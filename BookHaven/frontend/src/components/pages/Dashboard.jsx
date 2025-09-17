import React, { useState, useEffect } from 'react';
import { Book, Users, MessageCircle, Star } from 'lucide-react';
import { useApp } from '../../hooks/useApp';
import api from '../../services/api';

const Dashboard = () => {
    const { currentUser, collections } = useApp();
    const [trendingBooks, setTrendingBooks] = useState([]);

    useEffect(() => {
        const fetchTrending = async () => {
            try {
                const res = await api.get('/books/trending?limit=5');
                setTrendingBooks(res.data.data.books);
            } catch (error) {
                console.error("Failed to fetch trending books", error);
            }
        };
        fetchTrending();
    }, []);

    const currentlyReading = collections.find(c => c.name === 'Currently Reading')?.books[0];
    console.log(currentlyReading);
    const stats = [
        { label: 'Books in Collections', value: collections.reduce((acc, c) => acc + c.books.length, 0), icon: Book },
        { label: 'Joined Communities', value: currentUser?.joinedCommunities?.length || 0, icon: Users },
        { label: 'Discussions Started', value: 'N/A', icon: MessageCircle }, 
        { label: 'Reviews Written', value: 'N/A', icon: Star }
    ];

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-gray-900">Welcome back, {currentUser?.name || 'Book Lover'}!</h1>
                <p className="text-gray-600 mt-2">Here's what's happening in your reading world</p>
            </div>
            
            {currentUser && (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                        {stats.map((stat, index) => (
                            <div key={index} className="bg-white p-6 rounded-lg shadow-md">
                                <div className="flex items-center">
                                    <stat.icon className="h-8 w-8 text-indigo-600" />
                                    <div className="ml-4">
                                        <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
                                        <p className="text-sm text-gray-600">{stat.label}</p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        <div className="bg-white p-6 rounded-lg shadow-md">
                            <h2 className="text-xl font-semibold mb-4">Currently Reading</h2>
                            {currentlyReading ? (
                                <div className="flex items-center space-x-4">
                                    <img src={currentlyReading.book.imageLinks?.thumbnail || ''} alt={currentlyReading.title} className="w-12 h-16 object-cover rounded" />
                                    <div>
                                        <h3 className="font-medium">{currentlyReading.book.title}</h3>
                                        <p className="text-sm text-gray-600">by {currentlyReading.book.authors?.join(', ')}</p>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-gray-500">You're not currently reading any books.</p>
                            )}
                        </div>

                        <div className="bg-white p-6 rounded-lg shadow-md">
                            <h2 className="text-xl font-semibold mb-4">Trending Books</h2>
                            <div className="space-y-4">
                                {trendingBooks.map((book) => (
                                    <div key={book._id} className="flex items-center space-x-4">
                                        <img
                                            src={book.imageLinks?.thumbnail}
                                            alt={book.title}
                                            className="w-12 h-16 object-cover rounded"
                                        />
                                        <div>
                                            <h3 className="font-medium">{book.title}</h3>
                                            <p className="text-sm text-gray-600">by {book.authors?.join(', ')}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export default Dashboard;