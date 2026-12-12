import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Send, Paperclip, CheckCheck, Check, MessageSquare } from 'lucide-react';
import api from '../../api/axios';
import { useSocket } from '../../context/SocketContext';
import { Spinner } from '../../components/common/UI';

const ChatPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeId = searchParams.get('conversationId');
  const { user } = useSelector((state) => state.auth);
  const { onlineUserIds, typingByConversation } = useSelector((state) => state.socket);
  const socket = useSocket();
  const queryClient = useQueryClient();

  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const { data: conversations = [], isLoading: convLoading } = useQuery({
    queryKey: ['chat-conversations'],
    queryFn: async () => {
      const { data } = await api.get('/chat/conversations');
      return data.conversations;
    },
  });

  const { data: messages = [], isLoading: msgLoading } = useQuery({
    queryKey: ['chat-messages', activeId],
    enabled: Boolean(activeId),
    queryFn: async () => {
      const { data } = await api.get(`/chat/conversations/${activeId}/messages`);
      await api.patch(`/chat/conversations/${activeId}/read`);
      return data.messages;
    },
  });

  useEffect(() => {
    if (!activeId && conversations.length > 0) {
      setSearchParams({ conversationId: conversations[0]._id });
    }
  }, [activeId, conversations, setSearchParams]);

  useEffect(() => {
    if (!socket || !activeId) return;
    socket.emit('conversation:join', activeId);

    const handleNewMessage = (msg) => {
      if (String(msg.conversation) === String(activeId)) {
        queryClient.setQueryData(['chat-messages', activeId], (old = []) => {
          if (old.some((m) => m._id === msg._id)) return old;
          return [...old, msg];
        });
        api.patch(`/chat/conversations/${activeId}/read`).catch(() => {});
      }
      queryClient.invalidateQueries(['chat-conversations']);
    };

    const handleReadReceipt = ({ conversationId, readerId }) => {
      if (String(conversationId) === String(activeId)) {
        queryClient.setQueryData(['chat-messages', activeId], (old = []) =>
          old.map((m) =>
            m.readBy?.includes(readerId) ? m : { ...m, readBy: [...(m.readBy || []), readerId] }
          )
        );
      }
    };

    socket.on('message:new', handleNewMessage);
    socket.on('message:read', handleReadReceipt);

    return () => {
      socket.emit('conversation:leave', activeId);
      socket.off('message:new', handleNewMessage);
      socket.off('message:read', handleReadReceipt);
    };
  }, [socket, activeId, queryClient]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleTyping = (value) => {
    setText(value);
    if (!socket || !activeId) return;
    socket.emit('typing:start', { conversationId: activeId });
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('typing:stop', { conversationId: activeId });
    }, 1200);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!activeId || (!text.trim() && files.length === 0)) return;
    setSending(true);
    try {
      const fd = new FormData();
      fd.append('text', text);
      for (const f of files) fd.append('files', f);

      const { data } = await api.post(`/chat/conversations/${activeId}/messages`, fd);
      queryClient.setQueryData(['chat-messages', activeId], (old = []) => {
        if (old.some((m) => m._id === data.message._id)) return old;
        return [...old, data.message];
      });
      setText('');
      setFiles([]);
      socket?.emit('typing:stop', { conversationId: activeId });
      queryClient.invalidateQueries(['chat-conversations']);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const activeConv = conversations.find((c) => c._id === activeId);
  const peer = activeConv?.participants?.find((p) => String(p._id) !== String(user?._id));
  const typingUsers = (typingByConversation[activeId] || []).filter(
    (id) => String(id) !== String(user?._id)
  );

  if (convLoading) return <Spinner text="Loading conversations..." />;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid h-[calc(100vh-8rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:grid-cols-3">
        {/* Conversations sidebar */}
        <div className="border-r border-slate-200 overflow-y-auto">
          <div className="border-b border-slate-100 p-4 font-bold text-slate-900">Messages</div>
          {conversations.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              No conversations yet. Message a freelancer or client from any gig or profile!
            </div>
          ) : (
            conversations.map((conv) => {
              const other = conv.participants?.find((p) => String(p._id) !== String(user?._id));
              const isOnline = onlineUserIds.includes(String(other?._id));
              const unread = conv.unreadCounts?.[user?._id] || 0;
              return (
                <button
                  key={conv._id}
                  type="button"
                  onClick={() => setSearchParams({ conversationId: conv._id })}
                  className={`flex w-full items-center gap-3 border-b border-slate-100 p-4 text-left transition ${
                    conv._id === activeId ? 'bg-indigo-50' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="relative">
                    <img
                      src={
                        other?.avatar ||
                        `https://ui-avatars.com/api/?name=${encodeURIComponent(other?.name || 'U')}`
                      }
                      alt={other?.name}
                      className="h-10 w-10 rounded-full object-cover"
                    />
                    {isOnline && (
                      <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <p className="truncate text-sm font-bold text-slate-900">{other?.name}</p>
                      {unread > 0 && (
                        <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          {unread}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-slate-500">
                      {conv.lastMessage || conv.gig?.title || 'Start chatting'}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Active Chat Thread */}
        <div className="flex flex-col md:col-span-2">
          {activeConv ? (
            <>
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <div>
                  <p className="font-bold text-slate-900">{peer?.name}</p>
                  <p className="text-xs text-slate-500">
                    {onlineUserIds.includes(String(peer?._id)) ? 'Online' : 'Offline'}
                    {activeConv.gig?.title ? ` • ${activeConv.gig.title}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-5">
                {msgLoading ? (
                  <Spinner text="Loading messages..." />
                ) : (
                  messages.map((msg) => {
                    const isMine = String(msg.sender?._id || msg.sender) === String(user?._id);
                    const isRead = msg.readBy?.some((id) => String(id) !== String(user?._id));
                    return (
                      <div
                        key={msg._id}
                        className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                            isMine
                              ? 'bg-indigo-600 text-white'
                              : 'border border-slate-200 bg-white text-slate-800'
                          }`}
                        >
                          {msg.text && <p className="whitespace-pre-wrap">{msg.text}</p>}
                          {msg.attachments?.length > 0 && (
                            <div className="mt-2 space-y-1">
                              {msg.attachments.map((att, idx) => (
                                <a
                                  key={idx}
                                  href={att.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className={`block text-xs underline ${
                                    isMine ? 'text-indigo-100' : 'text-indigo-600'
                                  }`}
                                >
                                  📎 {att.name}
                                </a>
                              ))}
                            </div>
                          )}
                          <div className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-75">
                            <span>
                              {new Date(msg.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            {isMine &&
                              (isRead ? (
                                <CheckCheck className="h-3.5 w-3.5 text-sky-300" />
                              ) : (
                                <Check className="h-3.5 w-3.5" />
                              ))}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                {typingUsers.length > 0 && (
                  <p className="text-xs italic text-slate-500">{peer?.name} is typing...</p>
                )}
                <div ref={messagesEndRef} />
              </div>

              <form
                onSubmit={handleSend}
                className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
              >
                <label className="cursor-pointer rounded-lg p-2 text-slate-500 hover:bg-slate-100">
                  <Paperclip className="h-5 w-5" />
                  <input
                    type="file"
                    multiple
                    onChange={(e) => setFiles(Array.from(e.target.files || []))}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  value={text}
                  onChange={(e) => handleTyping(e.target.value)}
                  placeholder={
                    files.length > 0 ? `${files.length} file(s) attached — add message...` : 'Type a message...'
                  }
                  className="input-field flex-1"
                />
                <button type="submit" disabled={sending} className="btn-primary !px-4">
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center text-slate-400">
              <MessageSquare className="mb-2 h-10 w-10" />
              <p className="text-sm">Select a conversation to start messaging</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ChatPage;
