class WebSocketService {
    constructor() {
        this.connections = new Map();
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 1000;
    }

    connect(communityId, onMessage, onError) {
        const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${wsProtocol}//${window.location.hostname}:${window.location.port || (window.location.protocol === 'https:' ? 443 : 80)}/ws/community/${communityId}`;
        
        try {
            const ws = new WebSocket(wsUrl);
            
            ws.onopen = () => {
                console.log(`WebSocket connected to community: ${communityId}`);
                this.reconnectAttempts = 0;
                
                // Send authentication token if available
                const token = localStorage.getItem('token');
                if (token) {
                    ws.send(JSON.stringify({
                        type: 'auth',
                        token: token
                    }));
                }
            };
            
            ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    onMessage(data);
                } catch (error) {
                    console.error('Error parsing WebSocket message:', error);
                }
            };
            
            ws.onclose = (event) => {
                console.log(`WebSocket disconnected from community: ${communityId}`, event);
                this.connections.delete(communityId);
                
                // Attempt to reconnect if not a normal closure
                if (event.code !== 1000 && this.reconnectAttempts < this.maxReconnectAttempts) {
                    setTimeout(() => {
                        this.reconnectAttempts++;
                        console.log(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);
                        this.connect(communityId, onMessage, onError);
                    }, this.reconnectDelay * this.reconnectAttempts);
                }
            };
            
            ws.onerror = (error) => {
                console.error('WebSocket error:', error);
                if (onError) onError(error);
            };
            
            this.connections.set(communityId, ws);
            return ws;
            
        } catch (error) {
            console.error('Failed to establish WebSocket connection:', error);
            if (onError) onError(error);
            return null;
        }
    }

    disconnect(communityId) {
        const ws = this.connections.get(communityId);
        if (ws) {
            ws.close(1000, 'User disconnected');
            this.connections.delete(communityId);
        }
    }

    sendMessage(communityId, message) {
        const ws = this.connections.get(communityId);
        if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(message));
            return true;
        }
        return false;
    }

    disconnectAll() {
        this.connections.forEach((ws, communityId) => {
            this.disconnect(communityId);
        });
    }
}

// Create a singleton instance
const websocketService = new WebSocketService();

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    websocketService.disconnectAll();
});

export default websocketService;
