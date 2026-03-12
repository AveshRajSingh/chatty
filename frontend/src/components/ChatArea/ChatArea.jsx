import { useState, useEffect, useRef } from 'react';
import { getSocket } from '../../ws';
import './ChatArea.css';

function ChatArea({ 
  chatType, 
  selectedChat, 
  messages, 
  onSendMessage, 
  currentUser,
  typingUsers,
  onBack 
}) {
  const [message, setMessage] = useState('');
  const messagesEndRef = useRef(null);
  const socket = getSocket();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = (e) => {
    e.preventDefault();
    if (message.trim()) {
      onSendMessage(message);
      setMessage('');
    }
  };

  const handleTyping = (e) => {
    setMessage(e.target.value);
    if (socket && currentUser) {
      socket.emit('typing:start', {
        roomId: selectedChat?._id,
        userId: currentUser._id,
        userName: currentUser.username,
        chatType
      });

      // Stop typing after 2 seconds of no input
      clearTimeout(window.typingTimeout);
      window.typingTimeout = setTimeout(() => {
        socket.emit('typing:stop', {
          roomId: selectedChat?._id,
          chatType
        });
      }, 2000);
    }
  };

  const getChatTitle = () => {
    if (chatType === 'public') return 'Public Channel';
    if (chatType === 'private' && selectedChat) return selectedChat.username;
    if (chatType === 'group' && selectedChat) return selectedChat.name;
    return 'Select a chat';
  };

  const formatTime = (date) => {
    return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="chat-area">
      <div className="chat-header">
        <button className="back-btn" onClick={onBack}>
          ←
        </button>
        <div className="chat-title">
          <h3>{getChatTitle()}</h3>
          {chatType === 'public' && <span className="subtitle">Everyone can see messages here</span>}
          {chatType === 'group' && selectedChat && (
            <span className="subtitle">{selectedChat.members?.length || 0} members</span>
          )}
        </div>
      </div>

      <div className="messages-container">
        {messages.length === 0 ? (
          <div className="no-messages">
            <p>No messages yet</p>
            <p className="hint">Be the first to say hello! 👋</p>
          </div>
        ) : (
          messages.map((msg, index) => (
            <div 
              key={msg._id || index} 
              className={`message ${msg.senderId === currentUser?._id || msg.senderId?._id === currentUser?._id ? 'own' : ''}`}
            >
              <div className="message-content">
                {(msg.senderId !== currentUser?._id && msg.senderId?._id !== currentUser?._id) && (
                  <span className="sender-name">
                    {msg.senderName || msg.senderId?.username || 'Unknown'}
                  </span>
                )}
                <p>{msg.content}</p>
                <span className="message-time">{formatTime(msg.createdAt)}</span>
              </div>
            </div>
          ))
        )}
        {typingUsers.length > 0 && (
          <div className="typing-indicator">
            {typingUsers.join(', ')} {typingUsers.length === 1 ? 'is' : 'are'} typing...
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <form className="message-input" onSubmit={handleSend}>
        <input
          type="text"
          placeholder="Type a message..."
          value={message}
          onChange={handleTyping}
        />
        <button type="submit" disabled={!message.trim()}>
          Send
        </button>
      </form>
    </div>
  );
}

export default ChatArea;
