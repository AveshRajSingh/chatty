import { useState } from 'react';
import './Sidebar.css';

function Sidebar({ 
  activeTab, 
  setActiveTab, 
  groups, 
  privateChats,
  searchQuery, 
  setSearchQuery, 
  searchResults,
  onUserSelect, 
  onGroupSelect,
  onPublicSelect,
  currentUser,
  onCreateGroup,
  onlineUsers,
  allUsers
}) {
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selectedMembers, setSelectedMembers] = useState([]);

  const handleCreateGroup = () => {
    if (groupName.trim() && selectedMembers.length > 0) {
      onCreateGroup(groupName, selectedMembers);
      setShowCreateGroup(false);
      setGroupName('');
      setSelectedMembers([]);
    }
  };

  const toggleMember = (userId) => {
    setSelectedMembers(prev => 
      prev.includes(userId) 
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
  };

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <h2>Chats</h2>
        <div className="user-info">
          <span className="online-indicator"></span>
          <span>{currentUser?.username}</span>
        </div>
      </div>

      <div className="search-container">
        <input
          type="text"
          placeholder="Search users..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="search-input"
        />
      </div>

      {searchQuery && searchResults.length > 0 && (
        <div className="search-results">
          <h4>Search Results</h4>
          {searchResults.map(user => (
            <div 
              key={user._id} 
              className="search-result-item"
              onClick={() => {
                onUserSelect(user);
                setSearchQuery('');
              }}
            >
              <div className="avatar">{user.username[0].toUpperCase()}</div>
              <span>{user.username}</span>
              {onlineUsers.includes(user._id) && <span className="online-dot"></span>}
            </div>
          ))}
        </div>
      )}

      <div className="tabs">
        <button 
          className={activeTab === 'public' ? 'active' : ''} 
          onClick={() => setActiveTab('public')}
        >
          Public
        </button>
        <button 
          className={activeTab === 'groups' ? 'active' : ''} 
          onClick={() => setActiveTab('groups')}
        >
          Groups
        </button>
      </div>

      <div className="chat-list">
        {activeTab === 'public' && (
          <>
            <div className="public-channel" onClick={onPublicSelect}>
              <div className="channel-icon">#</div>
              <div className="channel-info">
                <h4>Public Channel</h4>
                <p>Chat with everyone</p>
              </div>
            </div>
            
            {privateChats.length > 0 && (
              <div className="private-chats-section">
                <h4 className="section-title">Direct Messages</h4>
                {privateChats.map(chatUser => (
                  <div 
                    key={chatUser._id} 
                    className="chat-item"
                    onClick={() => onUserSelect(chatUser)}
                  >
                    <div className="avatar">
                      {chatUser.username[0].toUpperCase()}
                      {onlineUsers.includes(chatUser._id) && <span className="status-online"></span>}
                    </div>
                    <div className="chat-info">
                      <h4>{chatUser.username}</h4>
                      <p>{onlineUsers.includes(chatUser._id) ? 'Online' : 'Offline'}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === 'groups' && (
          <>
            <button 
              className="create-group-btn"
              onClick={() => setShowCreateGroup(true)}
            >
              + Create Group
            </button>
            {groups.length === 0 ? (
              <div className="empty-state">
                <p>No groups yet</p>
                <p className="hint">Create a group to chat with multiple people</p>
              </div>
            ) : (
              groups.map(group => (
                <div 
                  key={group._id} 
                  className="chat-item"
                  onClick={() => onGroupSelect(group)}
                >
                  <div className="avatar group-avatar">
                    {group.name[0].toUpperCase()}
                  </div>
                  <div className="chat-info">
                    <h4>{group.name}</h4>
                    <p>{group.members?.length || 0} members</p>
                  </div>
                </div>
              ))
            )}
          </>
        )}
      </div>

      {showCreateGroup && (
        <div className="modal-overlay" onClick={() => setShowCreateGroup(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>Create Group</h3>
            <input
              type="text"
              placeholder="Group name"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
            />
            <h4>Select Members</h4>
            <div className="member-list">
              {allUsers.map(user => (
                <label key={user._id} className="member-item">
                  <input
                    type="checkbox"
                    checked={selectedMembers.includes(user._id)}
                    onChange={() => toggleMember(user._id)}
                  />
                  <span>{user.username}</span>
                </label>
              ))}
            </div>
            <div className="modal-actions">
              <button onClick={() => setShowCreateGroup(false)}>Cancel</button>
              <button 
                className="primary"
                onClick={handleCreateGroup}
                disabled={!groupName.trim() || selectedMembers.length === 0}
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Sidebar;
