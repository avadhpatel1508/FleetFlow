import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { useAuth, useSocket } from '../context/contexts';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Send, MessageSquare, Search } from 'lucide-react';
import usePageTitle from '../hooks/usePageTitle';
import { WorkspaceHeader } from '../components/FleetWorkspace';

const ROLE_COLORS = {
    'Fleet Manager': 'bg-indigo-500/20 text-indigo-400',
    'Dispatcher': 'bg-blue-500/20 text-blue-400',
    'Safety Officer': 'bg-rose-500/20 text-rose-400',
    'Financial Analyst': 'bg-emerald-500/20 text-emerald-400',
    'Driver': 'bg-amber-500/20 text-amber-400',
};

const Avatar = ({ name, role }) => {
    const initials = name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    const color = ROLE_COLORS[role] || 'bg-slate-600/30 text-slate-300';
    return (
        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0 ${color}`}>
            {initials}
        </div>
    );
};

const Chat = () => {
    usePageTitle('Chat');
    const { user } = useAuth();
    const socket = useSocket();
    const queryClient = useQueryClient();
    const [selectedUser, setSelectedUser] = useState(null);
    const [drafts, setDrafts] = useState({});
    const [search, setSearch] = useState('');
    const threadRef = useRef(null);
    const selectedUserId = selectedUser?._id;
    const message = drafts[selectedUserId] ?? '';

    // Fetch all chat users
    const { data: users = [] } = useQuery({
        queryKey: ['chat-users'],
        queryFn: async () => { const { data } = await api.get('/messages/users'); return data; }
    });

    // Fetch messages for selected user
    const { data: messages = [] } = useQuery({
        queryKey: ['messages', selectedUserId],
        queryFn: async ({ signal }) => {
            const { data } = await api.get(`/messages/${selectedUserId}`, { signal });
            void queryClient.invalidateQueries({ queryKey: ['unread-counts'] });
            return data;
        },
        enabled: !!selectedUserId,
    });

    // Fetch unread counts
    const { data: unreadCounts = {} } = useQuery({
        queryKey: ['unread-counts'],
        queryFn: async () => { const { data } = await api.get('/messages/unread'); return data; },
        refetchInterval: 10000,
    });

    useEffect(() => {
        if (!socket) return;
        const refreshChat = () => {
            void queryClient.invalidateQueries({ queryKey: ['messages'] });
            void queryClient.invalidateQueries({ queryKey: ['unread-counts'] });
        };
        const handleNewMessage = (msg) => {
            const senderId = msg.senderId._id;
            const key = ['messages', senderId];
            if (senderId === selectedUserId) {
                // An in-flight initial fetch cannot be canceled by invalidation alone.
                const refresh = async () => {
                    await queryClient.cancelQueries({ queryKey: key });
                    await queryClient.invalidateQueries({ queryKey: key });
                };
                void refresh();
                return;
            }
            void queryClient.invalidateQueries({ queryKey: key, refetchType: 'none' });
            void queryClient.invalidateQueries({ queryKey: ['unread-counts'] });
        };
        socket.on('connect', refreshChat);
        socket.on('newMessage', handleNewMessage);
        return () => {
            socket.off('connect', refreshChat);
            socket.off('newMessage', handleNewMessage);
        };
    }, [socket, selectedUserId, queryClient]);

    // Auto-scroll to bottom
    useEffect(() => {
        const thread = threadRef.current;
        if (thread) thread.scrollTop = thread.scrollHeight;
    }, [messages]);

    const sendMutation = useMutation({
        mutationFn: (payload) => api.post('/messages', payload),
        onSuccess: async (_, { receiverId, content }) => {
            const key = ['messages', receiverId];
            await queryClient.cancelQueries({ queryKey: key });
            await queryClient.invalidateQueries({ queryKey: key });
            setDrafts(current => current[receiverId]?.trim() === content
                ? { ...current, [receiverId]: '' }
                : current);
        },
    });

    const handleSend = (e) => {
        e.preventDefault();
        if (!message.trim() || !selectedUser || sendMutation.isPending) return;
        sendMutation.mutate({ receiverId: selectedUserId, content: message.trim() });
    };

    const filteredUsers = users.filter(u =>
        u.name.toLowerCase().includes(search.toLowerCase()) ||
        u.role.toLowerCase().includes(search.toLowerCase())
    );

    const formatTime = (dateStr) => {
        const d = new Date(dateStr);
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    const formatDate = (dateStr) => {
        const d = new Date(dateStr);
        const today = new Date();
        if (d.toDateString() === today.toDateString()) return 'Today';
        const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
        if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
        return d.toLocaleDateString();
    };

    // Group messages by date
    const groupedMessages = messages.reduce((groups, msg) => {
        const key = new Date(msg.createdAt).toDateString();
        if (!groups[key]) groups[key] = [];
        groups[key].push(msg);
        return groups;
    }, {});

    return (
        <div className="workspace-view space-y-6">
            <WorkspaceHeader icon={MessageSquare} title="Messages"
                description="Keep dispatchers, drivers and fleet staff in touch." />
            <div className={`fleet-chat${selectedUser ? ' has-conversation' : ''}`}>

            {/* Left: User list */}
            <div className="fleet-chat-list border-r border-slate-800 flex flex-col bg-[var(--bg-panel)]">
                <div className="p-4 border-b border-slate-800">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                        <input
                            type="text"
                            aria-label="Search people"
                            placeholder="Search people..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            className="w-full pl-9 pr-4 py-2 bg-slate-800/50 border border-slate-700 rounded-lg text-sm text-white outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                    </div>
                </div>

                <div className="overflow-y-auto flex-1">
                    {filteredUsers.map(u => {
                        const unread = u._id === selectedUserId ? 0 : unreadCounts[u._id] || 0;
                        const isActive = selectedUser?._id === u._id;
                        return (
                            <button
                                key={u._id}
                                onClick={() => { setSelectedUser(u); sendMutation.reset(); }}
                                className={`w-full px-4 py-3 flex items-center gap-3 hover:bg-slate-800/40 transition-colors text-left ${isActive ? 'bg-indigo-500/10 border-r-2 border-indigo-500' : ''}`}
                            >
                                <Avatar name={u.name} role={u.role} />
                                <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-center">
                                        <p className="text-sm font-semibold text-white truncate">{u.name}</p>
                                        {unread > 0 && (
                                            <span className="ml-2 bg-indigo-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full min-w-[1.2rem] text-center">
                                                {unread}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-slate-500 truncate">{u.role}</p>
                                </div>
                            </button>
                        );
                    })}
                    {filteredUsers.length === 0 && (
                        <p className="text-slate-500 text-sm text-center p-8">No users found.</p>
                    )}
                </div>
            </div>

            {/* Right: Chat area */}
            {selectedUser ? (
                <div className="fleet-chat-thread flex flex-col">
                    {/* Header */}
                    <div className="px-4 sm:px-6 py-3 border-b border-slate-800 flex items-center gap-3 bg-[var(--bg-panel)]">
                        <button className="fleet-icon-button fleet-chat-back" type="button" aria-label="Back to people"
                            onClick={() => { setSelectedUser(null); sendMutation.reset(); }}>
                            <ArrowLeft size={19} aria-hidden="true" />
                        </button>
                        <Avatar name={selectedUser.name} role={selectedUser.role} />
                        <div>
                            <p className="font-bold text-white">{selectedUser.name}</p>
                            <p className="text-xs text-slate-400">{selectedUser.role}</p>
                        </div>
                    </div>

                    {/* Messages */}
                    <div ref={threadRef} className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4" role="log" aria-label="Conversation">
                        {Object.entries(groupedMessages).map(([dateKey, msgs]) => (
                            <div key={dateKey}>
                                <div className="flex items-center gap-3 my-4">
                                    <div className="flex-1 h-px bg-slate-800" />
                                    <span className="text-xs text-slate-500 px-2">{formatDate(msgs[0].createdAt)}</span>
                                    <div className="flex-1 h-px bg-slate-800" />
                                </div>
                                {msgs.map(msg => {
                                    const isMine = msg.senderId === user._id || msg.senderId?._id === user._id;
                                    return (
                                        <Motion.div
                                            key={msg._id}
                                            initial={{ opacity: 0, y: 6 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            className={`flex ${isMine ? 'justify-end' : 'justify-start'} mb-2`}
                                        >
                                            <div className={`max-w-[70%] ${isMine ? 'items-end' : 'items-start'} flex flex-col`}>
                                                <div className={`px-4 py-2.5 rounded-2xl text-sm wrap-anywhere whitespace-pre-wrap ${isMine
                                                    ? 'bg-indigo-600 text-white rounded-br-sm'
                                                    : 'bg-slate-800 text-slate-200 rounded-bl-sm'}`}>
                                                    {msg.content}
                                                </div>
                                                <span className="text-xs text-slate-600 mt-1 px-1">
                                                    {formatTime(msg.createdAt)}
                                                    {isMine && <span className="ml-1">{msg.read ? ' ✓✓' : ' ✓'}</span>}
                                                </span>
                                            </div>
                                        </Motion.div>
                                    );
                                })}
                            </div>
                        ))}
                        {messages.length === 0 && (
                            <div className="flex flex-col items-center justify-center h-full text-slate-600">
                                <MessageSquare className="w-12 h-12 mb-3 opacity-20" />
                                <p>No messages yet.</p>
                            </div>
                        )}
                    </div>

                    {/* Input */}
                    {sendMutation.isError && (
                        <p role="alert" className="px-4 text-sm text-red-400">
                            {sendMutation.error.response?.data?.message || 'Could not send the message.'}
                        </p>
                    )}
                    <form onSubmit={handleSend} className="px-4 py-4 border-t border-slate-800 bg-[var(--bg-panel)] flex items-center gap-3">
                        <input
                            type="text"
                            aria-label={`Message ${selectedUser.name}`}
                            value={message}
                            onChange={e => {
                                const draft = e.target.value;
                                setDrafts(current => ({ ...current, [selectedUserId]: draft }));
                            }}
                            placeholder={`Message ${selectedUser.name}...`}
                            className="flex-1 min-w-0 px-4 py-2.5 bg-slate-800/50 border border-slate-700 rounded-xl text-sm text-white outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <button
                            type="submit"
                            aria-label="Send message"
                            disabled={!message.trim() || sendMutation.isPending}
                            className="fleet-icon-button fleet-chat-send"
                        >
                            <Send size={17} aria-hidden="true" />
                        </button>
                    </form>
                </div>
            ) : (
                <div className="fleet-chat-thread flex flex-col items-center justify-center text-slate-600 gap-4">
                    <div className="w-20 h-20 rounded-full bg-slate-800/50 flex items-center justify-center">
                        <MessageSquare className="w-10 h-10 opacity-30" />
                    </div>
                    <div className="text-center">
                        <p className="text-lg font-semibold text-slate-400">Select a conversation</p>
                    </div>
                </div>
            )}
            </div>
        </div>
    );
};

export default Chat;
