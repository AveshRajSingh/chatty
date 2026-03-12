import { useState, useEffect, useRef } from 'react';
import { connectSocket, getSocket, disconnectSocket } from './ws.js';
import { Login, Sidebar, ChatArea } from './components';
import { API_BASE, WS_URL } from './config/constants';
import './App.css';

// Main App Component
function App() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('public');
  const [chatType, setChatType] = useState('public');
  const [selectedChat, setSelectedChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [privateChats, setPrivateChats] = useState([]);
  const [groups, setGroups] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [typingUsers, setTypingUsers] = useState([]);
  const [showSidebar, setShowSidebar] = useState(true);

  // Refs to track current values for socket handlers (avoid stale closures)
  const chatTypeRef = useRef(chatType);
  const selectedChatRef = useRef(selectedChat);

  // Keep refs in sync with state
  useEffect(() => {
    chatTypeRef.current = chatType;
  }, [chatType]);

  useEffect(() => {
    selectedChatRef.current = selectedChat;
  }, [selectedChat]);

  // Check for existing user session
  useEffect(() => {
    const savedUser = localStorage.getItem('chatUser');
    if (savedUser) {
      const parsedUser = JSON.parse(savedUser);
      setUser(parsedUser);
    }
  }, []);

  // Setup socket connection when user logs in
  useEffect(() => {
    if (!user) return;

    const socket = connectSocket(import.meta.env.VITE_WS_URL || 'http://localhost:3000');

    socket.on('connect', () => {
      console.log('Connected to server');
      socket.emit('user:join', user._id);
    });

    socket.on('message:public', (msg) => {
      if (chatTypeRef.current === 'public') {
        setMessages(prev => [...prev, msg]);
      }
    });

    socket.on('message:private', (msg) => {
      // Use ref to get current value, not stale closure
      const currentChatType = chatTypeRef.current;
      const currentSelectedChat = selectedChatRef.current;
      
      if (currentChatType === 'private' && currentSelectedChat) {
        const isRelevant = 
          msg.senderId === currentSelectedChat._id || 
          msg.senderId === user._id ||
          (msg.roomId && currentSelectedChat.roomId === msg.roomId);
        if (isRelevant) {
          setMessages(prev => [...prev, msg]);
        }
      }
    });

    socket.on('message:group', (msg) => {
      const currentChatType = chatTypeRef.current;
      const currentSelectedChat = selectedChatRef.current;
      
      if (currentChatType === 'group' && currentSelectedChat && msg.roomId === currentSelectedChat._id) {
        setMessages(prev => [...prev, msg]);
      }
    });

    socket.on('user:online', (userId) => {
      setOnlineUsers(prev => [...new Set([...prev, userId])]);
    });

    socket.on('user:offline', (userId) => {
      setOnlineUsers(prev => prev.filter(id => id !== userId));
    });

    socket.on('typing:start', ({ userId, userName }) => {
      if (userId !== user._id) {
        setTypingUsers(prev => [...new Set([...prev, userName])]);
      }
    });

    socket.on('typing:stop', ({ userId }) => {
      setTypingUsers(prev => prev.filter(name => name !== userId));
      setTimeout(() => setTypingUsers([]), 100);
    });

    socket.on('group:created', (group) => {
      setGroups(prev => {
        // Check if group already exists
        if (prev.find(g => g._id === group._id)) return prev;
        return [...prev, group];
      });
    });

    // Load initial data
    loadPublicMessages();
    loadAllUsers();
    loadUserRooms();

    return () => {
      disconnectSocket();
    };
  }, [user]);

  // Search for users
  useEffect(() => {
    if (searchQuery.trim().length >= 2) {
      const searchUsers = async () => {
        try {
          const res = await fetch(`${API_BASE}/users/search?q=${encodeURIComponent(searchQuery)}`);
          const data = await res.json();
          setSearchResults(data.filter(u => u._id !== user?._id));
        } catch (err) {
          console.error('Search error:', err);
        }
      };
      const timer = setTimeout(searchUsers, 300);
      return () => clearTimeout(timer);
    } else {
      setSearchResults([]);
    }
  }, [searchQuery, user]);

  // Load messages when chat changes
  useEffect(() => {
    if (chatType === 'public') {
      loadPublicMessages();
    } else if (chatType === 'private' && selectedChat) {
      loadPrivateMessages(selectedChat._id);
    } else if (chatType === 'group' && selectedChat) {
      loadGroupMessages(selectedChat._id);
    }
  }, [chatType, selectedChat?._id]);

  const loadPublicMessages = async () => {
    try {
      const res = await fetch(`${API_BASE}/messages/public`);
      const data = await res.json();
      setMessages(data.messages || []);
    } catch (err) {
      console.error('Error loading public messages:', err);
    }
  };

  const loadPrivateMessages = async (receiverId) => {
    try {
      // First get or create the room
      const roomRes = await fetch(`${API_BASE}/rooms/private`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId1: user._id, userId2: receiverId })
      });
      const room = await roomRes.json();
      
      // Then get messages for that room
      const msgRes = await fetch(`${API_BASE}/messages/room/${room._id}`);
      const data = await msgRes.json();
      setMessages(data.messages || []);
      
      // Store room ID for future reference
      setSelectedChat(prev => prev ? { ...prev, roomId: room._id } : prev);
      
      // Join the room via socket
      const socket = getSocket();
      if (socket) {
        socket.emit('room:join', room._id);
      }
    } catch (err) {
      console.error('Error loading private messages:', err);
    }
  };

  const loadGroupMessages = async (roomId) => {
    try {
      const res = await fetch(`${API_BASE}/messages/room/${roomId}`);
      const data = await res.json();
      setMessages(data.messages || []);
      
      // Join the room via socket
      const socket = getSocket();
      if (socket) {
        socket.emit('room:join', roomId);
      }
    } catch (err) {
      console.error('Error loading group messages:', err);
    }
  };

  const loadAllUsers = async () => {
    try {
      const res = await fetch(`${API_BASE}/users`);
      const data = await res.json();
      setAllUsers(data.filter(u => u._id !== user?._id));
    } catch (err) {
      console.error('Error loading users:', err);
    }
  };

  const loadUserRooms = async () => {
    try {
      const res = await fetch(`${API_BASE}/rooms/user/${user?._id}`);
      const data = await res.json();
      
      // Separate groups and private chats
      const groupRooms = data.filter(r => r.isGroup && r.name !== 'Public Channel');
      setGroups(groupRooms);
      
      // Get private chat users
      const privateChatRooms = data.filter(r => !r.isGroup);
      const privateChatUsers = privateChatRooms.map(room => {
        const otherMember = room.members?.find(m => m._id !== user?._id);
        return otherMember;
      }).filter(Boolean);
      setPrivateChats(privateChatUsers);
    } catch (err) {
      console.error('Error loading rooms:', err);
    }
  };

  const handleSendMessage = (content) => {
    const socket = getSocket();
    if (!socket || !user) return;

    if (chatType === 'public') {
      socket.emit('message:public', {
        senderId: user._id,
        senderName: user.username,
        content
      });
    } else if (chatType === 'private' && selectedChat) {
      socket.emit('message:private', {
        senderId: user._id,
        senderName: user.username,
        receiverId: selectedChat._id,
        content
      });
      
      // Add to private chats list if not already there
      setPrivateChats(prev => {
        if (prev.find(u => u._id === selectedChat._id)) return prev;
        return [...prev, selectedChat];
      });
    } else if (chatType === 'group' && selectedChat) {
      socket.emit('message:group', {
        senderId: user._id,
        senderName: user.username,
        roomId: selectedChat._id,
        content
      });
    }
  };

  const handleUserSelect = (selectedUser) => {
    setSelectedChat(selectedUser);
    setChatType('private');
    setShowSidebar(false);
    
    // Add to private chats list if not already there
    setPrivateChats(prev => {
      if (prev.find(u => u._id === selectedUser._id)) return prev;
      return [...prev, selectedUser];
    });
  };

  const handleGroupSelect = (group) => {
    setSelectedChat(group);
    setChatType('group');
    setShowSidebar(false);
  };

  const handlePublicSelect = () => {
    setChatType('public');
    setSelectedChat(null);
    setShowSidebar(false);
  };

  const handleCreateGroup = async (name, members) => {
    const socket = getSocket();
    if (socket && user) {
      socket.emit('group:create', {
        name,
        members,
        adminId: user._id
      });
    }
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
  };

  const handleBack = () => {
    setShowSidebar(true);
    setChatType('public');
    setSelectedChat(null);
    loadPublicMessages();
  };

  const handleLogin = (loggedInUser) => {
    setUser(loggedInUser);
  };

  const handleLogout = () => {
    disconnectSocket();
    localStorage.removeItem('chatUser');
    setUser(null);
    setMessages([]);
    setSelectedChat(null);
  };

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className="app">
      <div className={`sidebar-container ${showSidebar ? 'show' : ''}`}>
        <Sidebar
          activeTab={activeTab}
          setActiveTab={handleTabChange}
          users={allUsers}
          allUsers={allUsers}
          privateChats={privateChats}
          groups={groups}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          searchResults={searchResults}
          onUserSelect={handleUserSelect}
          onGroupSelect={handleGroupSelect}
          onPublicSelect={handlePublicSelect}
          currentUser={user}
          onCreateGroup={handleCreateGroup}
          onlineUsers={onlineUsers}
        />
        <button className="logout-btn" onClick={handleLogout}>
          Logout
        </button>
      </div>
      <div className={`chat-container ${!showSidebar ? 'show' : ''}`}>
        <ChatArea
          chatType={chatType}
          selectedChat={selectedChat}
          messages={messages}
          onSendMessage={handleSendMessage}
          currentUser={user}
          typingUsers={typingUsers}
          onBack={handleBack}
        />
      </div>
    </div>
  );
}

export default App;