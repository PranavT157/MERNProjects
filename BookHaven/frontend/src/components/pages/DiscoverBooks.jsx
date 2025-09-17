import React, { useState } from 'react';
import { Search, Book, Loader2, X } from 'lucide-react';
import { useApp } from '../../hooks/useApp';
import api from '../../services/api';
import BookCard from '../common/BookCard';

const CollectionModal = ({ book, collections, onClose, onAddToCollection }) => {
    const [selectedCollection, setSelectedCollection] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!selectedCollection) return;
        
        setLoading(true);
        try {
            await onAddToCollection(book, selectedCollection);
            onClose();
        } catch (error) {
            console.error('Error adding to collection:', error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded-lg w-full max-w-md">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl font-bold">Add to Collection</h2>
                    <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
                        <X className="h-6 w-6" />
                    </button>
                </div>
                
                <div className="mb-4">
                    <div className="flex items-center space-x-3 mb-4">
                        <img 
                            src={book.imageLinks?.thumbnail || `https://via.placeholder.com/60x80.png/009688/fff?text=${book.title.charAt(0)}`}
                            alt={book.title}
                            className="w-12 h-16 object-cover rounded"
                        />
                        <div>
                            <h3 className="font-medium text-gray-900">{book.title}</h3>
                            <p className="text-sm text-gray-600">by {book.authors?.join(', ')}</p>
                        </div>
                    </div>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="mb-6">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Choose Collection
                        </label>
                        <select
                            value={selectedCollection}
                            onChange={(e) => setSelectedCollection(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            required
                        >
                            <option value="">Select a collection...</option>
                            {collections.map((collection) => (
                                <option key={collection._id} value={collection._id}>
                                    {collection.name} ({collection.books?.length || 0} books)
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex space-x-3">
                        <button
                            type="submit"
                            disabled={loading || !selectedCollection}
                            className="flex-1 bg-indigo-600 text-white py-2 px-4 rounded-md hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center"
                        >
                            {loading && <Loader2 className="animate-spin mr-2 h-4 w-4" />}
                            Add to Collection
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 bg-gray-200 text-gray-800 py-2 px-4 rounded-md hover:bg-gray-300"
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

const DiscoverBooks = () => {
    const [searchQuery, setSearchQuery] = useState('');
    const [books, setBooks] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showCollectionModal, setShowCollectionModal] = useState(false);
    const [selectedBook, setSelectedBook] = useState(null);
    const { collections, setCollections } = useApp();

    const searchBooks = async () => {
        if (!searchQuery.trim()) return;
        setLoading(true);
        try {
            const res = await api.get(`/books/search?q=${searchQuery}`);
            setBooks(res.data.data.books);
        } catch (error) {
            console.error("Error searching books:", error);
            alert('Failed to search for books.');
        } finally {
            setLoading(false);
        }
    };

    const handleAddToCollection = (book) => {
        setSelectedBook(book);
        setShowCollectionModal(true);
    };

    const addToCollection = async (book, collectionId) => {
        const selectedCollection = collections.find(c => c._id === collectionId);
        if (!selectedCollection) {
            alert('Could not find the selected collection.');
            return;
        }

        try {
            // First, add the book to our database to get a local _id
            const addResponse = await api.post('/books', book);
            const dbBook = addResponse.data.data.book;

            // Then, add the book (by its _id) to the collection
            const res = await api.post(`/collections/${collectionId}/books`, {
                bookId: dbBook._id,
                status: getStatusFromCollectionName(selectedCollection.name)
            });

            // Update local state
            const updatedCollections = collections.map(c => 
                c._id === collectionId ? res.data.data.collection : c
            );
            setCollections(updatedCollections);

        } catch (error) {
            console.error("Error adding book to collection:", error);
            alert(error.response?.data?.message || 'Failed to add book.');
        }
    };

    const getStatusFromCollectionName = (collectionName) => {
        const statusMap = {
            'Want to Read': 'want-to-read',
            'Currently Reading': 'currently-reading',
            'Read': 'read',
            'Favorites': 'favorites'
        };
        return statusMap[collectionName] || 'want-to-read';
    };
    
    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-gray-900 mb-4">Discover Books</h1>
                <div className="flex space-x-4">
                    <div className="flex-1 relative">
                        <Search className="h-5 w-5 absolute left-3 top-3 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search for books, authors, or genres..."
                            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && searchBooks()}
                        />
                    </div>
                    <button
                        onClick={searchBooks}
                        disabled={loading}
                        className="bg-indigo-600 text-white px-6 py-2 rounded-md hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center"
                    >
                        {loading ? <Loader2 className="animate-spin h-5 w-5"/> : 'Search'}
                    </button>
                </div>
            </div>
            
            <div className="grid gap-6">
                {books.map((book) => (
                    <BookCard
                        key={book.googleBooksId || book._id}
                        book={book}
                        onAddToCollection={handleAddToCollection}
                    />
                ))}
            </div>
            
            {books.length === 0 && !loading && (
                <div className="text-center py-12">
                    <Book className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                    <p className="text-gray-500">No books found. Try searching for something!</p>
                </div>
            )}

            {showCollectionModal && selectedBook && (
                <CollectionModal
                    book={selectedBook}
                    collections={collections}
                    onClose={() => {
                        setShowCollectionModal(false);
                        setSelectedBook(null);
                    }}
                    onAddToCollection={addToCollection}
                />
            )}
        </div>
    );
};

export default DiscoverBooks;