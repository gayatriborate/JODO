
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Send,
  Users,
  MessageSquare,
  Loader2,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';

import {
  getCommunity,
  getMyCommunity,
  getCommunityMessages,
  sendCommunityMessage,
  getCommunityMembers,
} from '../services/userFeatures';

import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function CommunityChat({ embedded = false }) {
  const { id } = useParams();
  const { user } = useAuth();
  const { t, intlLocale } = useLanguage();

  const [community, setCommunity] = useState(null);
  const [messages, setMessages] = useState([]);
  const [members, setMembers] = useState([]);

  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('chat');

  const messagesEndRef = useRef(null);

  const currentUserId = Number(user?.id);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth',
    });
  };

  const loadChat = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      // Verify that the logged-in user belongs to this community.
      const myCommunityResponse = await getMyCommunity();
      const joinedCommunities = myCommunityResponse.data?.communities ||
        (myCommunityResponse.data?.community ? [myCommunityResponse.data.community] : []);
      const isMember = joinedCommunities.some(
        (communityItem) => Number(communityItem.id) === Number(id)
      );

      if (!isMember) {
        setCommunity(null);
        setMessages([]);
        setMembers([]);
        setError('You are not a member of this community.');
        return;
      }

      // Fetch community details, messages and members.
      const [communityResponse, messagesResponse, membersResponse] =
        await Promise.all([
          getCommunity(id),
          getCommunityMessages(id),
          getCommunityMembers(id),
        ]);

      setCommunity(
        communityResponse.data?.community || communityResponse.data
      );

      // Backend returns newest messages first.
      // Reverse them to display oldest first.
      const messageList = messagesResponse.data?.data || [];
      setMessages([...messageList].reverse());

      setMembers(membersResponse.data?.data || []);
    } catch (err) {
      console.error('Community chat loading error:', err);

      setError(
        err.response?.data?.message ||
          'Unable to load community chat. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadChat();
  }, [loadChat]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async (e) => {
    e.preventDefault();

    const trimmedMessage = message.trim();

    if (!trimmedMessage || sending) return;

    try {
      setSending(true);
      setError('');

      const response = await sendCommunityMessage(id, trimmedMessage);

      const newMessage = response.data?.data;

      if (newMessage) {
        setMessages((previousMessages) => [
          ...previousMessages,
          newMessage,
        ]);
      }

      setMessage('');
    } catch (err) {
      console.error('Message sending error:', err);

      setError(
        err.response?.data?.message ||
          t('Message could not be sent. Please try again.')
      );
    } finally {
      setSending(false);
    }
  };

  const formatMessageTime = (date) => {
    if (!date) return '';

    return new Date(date).toLocaleTimeString(intlLocale, {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-navy-950 text-white">
        <div className="text-center">
          <Loader2 className="w-9 h-9 animate-spin mx-auto mb-3 text-saffron-400" />
          <p className="text-slate-300">{t('Loading community chat...')}</p>
        </div>
      </div>
    );
  }

  if (!community) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center bg-navy-950 text-white px-4">
        <AlertCircle className="w-12 h-12 text-red-400 mb-4" />

        <h2 className="text-xl font-bold mb-2">
          {t('Community Chat Unavailable')}
        </h2>

        <p className="text-slate-400 text-center mb-6">
          {error || t('You cannot access this community chat.')}
        </p>

        <Link
          to="/dashboard"
          className="rounded-xl bg-saffron-500 px-5 py-3 font-bold text-navy-950"
        >
          {t('Back to Dashboard')}
        </Link>
      </div>
    );
  }

  return (
    <div className={`${embedded ? 'w-full' : 'min-h-[75vh]'} bg-navy-950 text-white px-4 py-8 rounded-2xl`}>

      <div className="max-w-6xl mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <Link
              to="/dashboard"
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20"
              aria-label={t('Back to Dashboard')}
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>

            <div>
              <h1 className="text-xl md:text-2xl font-bold">
                {community.name}
              </h1>

              <p className="text-sm text-slate-400">
                {t('Community Group Chat')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadChat}
            disabled={loading}
            className="p-3 rounded-xl bg-white/10 hover:bg-white/20"
            title={t('Refresh chat')}
          >
            <RefreshCw className="w-5 h-5" />
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
            {error}
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 mb-5">
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`flex items-center gap-2 px-5 py-3 rounded-xl font-semibold ${
              activeTab === 'chat'
                ? 'bg-saffron-500 text-navy-950'
                : 'bg-white/10 text-slate-300'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            {t('Chat')}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('members')}
            className={`flex items-center gap-2 px-5 py-3 rounded-xl font-semibold ${
              activeTab === 'members'
                ? 'bg-saffron-500 text-navy-950'
                : 'bg-white/10 text-slate-300'
            }`}
          >
            <Users className="w-4 h-4" />
            {t('Members ({count})', { count: members.length })}
          </button>
        </div>

        {/* Chat */}
        {activeTab === 'chat' && (
          <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">

            <div className="h-[430px] overflow-y-auto p-4 md:p-6 space-y-4">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center">
                  <MessageSquare className="w-12 h-12 text-slate-500 mb-3" />

                  <h3 className="font-bold text-lg">
                    {t('No messages yet')}
                  </h3>

                  <p className="text-slate-400 text-sm mt-1">
                    {t('Start the conversation with your community.')}
                  </p>
                </div>
              ) : (
                messages.map((item) => {
                  const isMine =
                    Number(item.user_id) === currentUserId;

                  return (
                    <div
                      key={item.id}
                      className={`flex ${
                        isMine ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      <div
                        className={`max-w-[85%] md:max-w-[70%] rounded-2xl px-4 py-3 ${
                          isMine
                            ? 'bg-saffron-500 text-navy-950 rounded-br-sm'
                            : 'bg-white/10 text-white rounded-bl-sm'
                        }`}
                      >
                        <p className="text-xs font-bold mb-1 opacity-80">
                          {isMine
                            ? t('You')
                            : item.user?.name || t('Community Member')}
                        </p>

                        <p className="text-sm whitespace-pre-wrap break-words">
                          {item.message}
                        </p>

                        <p className="text-[10px] text-right mt-2 opacity-70">
                          {formatMessageTime(item.created_at)}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Send message */}
            <form
              onSubmit={handleSendMessage}
              className="border-t border-white/10 p-3 md:p-4 flex gap-3"
            >
              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={t('Type your message...')}
                maxLength={5000}
                className="flex-1 min-w-0 rounded-xl bg-white/10 border border-white/10 px-4 py-3 text-white placeholder:text-slate-400 outline-none focus:border-saffron-400"
              />

              <button
                type="submit"
                disabled={!message.trim() || sending}
                className="flex items-center justify-center gap-2 rounded-xl bg-saffron-500 hover:bg-saffron-400 disabled:opacity-50 disabled:cursor-not-allowed text-navy-950 px-4 md:px-6 font-bold"
              >
                {sending ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Send className="w-5 h-5" />
                )}

                <span className="hidden sm:inline">{t('Send')}</span>
              </button>
            </form>
          </div>
        )}

        {/* Members */}
        {activeTab === 'members' && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 md:p-6">
            <h2 className="text-lg font-bold mb-5">
              {t('Community Members')}
            </h2>

            {members.length === 0 ? (
              <p className="text-slate-400 text-center py-8">
                {t('No members found.')}
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {members.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center gap-3 p-4 rounded-xl bg-white/5 border border-white/10"
                  >
                    <div className="w-10 h-10 rounded-full bg-saffron-500 text-navy-950 flex items-center justify-center font-bold">
                      {(member.name || 'U').charAt(0).toUpperCase()}
                    </div>

                    <div className="min-w-0">
                      <p className="font-semibold truncate">
                        {member.name}
                      </p>

                      <p className="text-xs text-slate-400">
                        {t('Community Member')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
