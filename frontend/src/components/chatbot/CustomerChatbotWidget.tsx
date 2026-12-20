import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { CircularProgress, IconButton, Tooltip } from '@mui/material';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import CloseIcon from '@mui/icons-material/Close';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import DeleteSweepOutlinedIcon from '@mui/icons-material/DeleteSweepOutlined';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import SourceOutlinedIcon from '@mui/icons-material/SourceOutlined';
import { askChatbotApi, getChatbotSuggestionsApi } from '../../api/apiMethods';
import { getPublicPlatformFeaturesApi } from '../../api/apiMethods/featureSettings';
import { IChatHistoryMessage, IRagSourceCitation, IUser, UserRole } from '../../types';

interface UiChatMessage {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    sources?: IRagSourceCitation[];
    confidence?: number;
    createdAt: string;
}

interface CustomerChatbotWidgetProps {
    currentUser: IUser | null;
}

const CHAT_STORAGE_KEY = 'restro_customer_chat_v1';
const CHAT_HIDDEN_KEY = 'restro_customer_chat_hidden_v1';

const loadHiddenState = (): boolean => {
    try {
        return sessionStorage.getItem(CHAT_HIDDEN_KEY) === 'true';
    } catch {
        return false;
    }
};

const WELCOME_MESSAGE: UiChatMessage = {
    id: 'welcome',
    role: 'assistant',
    content:
        'Hi! I am Restro Assistant. Ask me anything about menu dishes, restaurant branches, payments (Stripe or cash), order tracking, timings, or support.',
    createdAt: new Date().toISOString(),
};

const loadStoredMessages = (): UiChatMessage[] => {
    try {
        const raw = sessionStorage.getItem(CHAT_STORAGE_KEY);
        if (!raw) return [WELCOME_MESSAGE];
        const parsed = JSON.parse(raw) as UiChatMessage[];
        return Array.isArray(parsed) && parsed.length > 0 ? parsed : [WELCOME_MESSAGE];
    } catch {
        return [WELCOME_MESSAGE];
    }
};

const CustomerChatbotWidget: React.FC<CustomerChatbotWidgetProps> = ({ currentUser }) => {
    const [isOpen, setIsOpen] = useState<boolean>(false);
    const [messages, setMessages] = useState<UiChatMessage[]>(loadStoredMessages);
    const [input, setInput] = useState<string>('');
    const [isSending, setIsSending] = useState<boolean>(false);
    const [suggestions, setSuggestions] = useState<string[]>([]);
    const [expandedSourcesId, setExpandedSourcesId] = useState<string | null>(null);
    const [chatbotEnabled, setChatbotEnabled] = useState<boolean>(false);
    const [isWidgetHidden, setIsWidgetHidden] = useState<boolean>(loadHiddenState);
    const messagesEndRef = useRef<HTMLDivElement | null>(null);

    const isCustomerOrGuest = !currentUser || currentUser.role === UserRole.USER;

    useEffect(() => {
        if (!isCustomerOrGuest) return;
        let mounted = true;
        void getPublicPlatformFeaturesApi()
            .then((res) => {
                if (mounted) {
                    const enabled = Boolean(res.data?.chatbotEnabled);
                    setChatbotEnabled(enabled);
                    if (!enabled) setIsOpen(false);
                }
            })
            .catch(() => {
                if (mounted) setChatbotEnabled(false);
            });
        return () => {
            mounted = false;
        };
    }, [isCustomerOrGuest]);

    useEffect(() => {
        try {
            sessionStorage.setItem(CHAT_HIDDEN_KEY, String(isWidgetHidden));
        } catch {
            // Ignore storage quota errors
        }
    }, [isWidgetHidden]);

    useEffect(() => {
        try {
            sessionStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-24)));
        } catch {
            // Ignore storage quota errors
        }
    }, [messages]);

    useEffect(() => {
        if (!isOpen || !isCustomerOrGuest || !chatbotEnabled) return;
        let active = true;
        void getChatbotSuggestionsApi()
            .then((res) => {
                if (active && res.data?.suggestions) {
                    setSuggestions(res.data.suggestions);
                }
            })
            .catch(() => undefined);
        return () => {
            active = false;
        };
    }, [isOpen, isCustomerOrGuest, chatbotEnabled]);

    useEffect(() => {
        if (isOpen) {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages, isOpen, isSending]);

    if (!isCustomerOrGuest || !chatbotEnabled) {
        return null;
    }

    const sendQuestion = async (rawQuestion: string): Promise<void> => {
        const question = rawQuestion.trim();
        if (question.length < 2 || isSending) return;

        const userMsg: UiChatMessage = {
            id: `u-${Date.now()}`,
            role: 'user',
            content: question,
            createdAt: new Date().toISOString(),
        };

        const history: IChatHistoryMessage[] = messages
            .filter((m) => m.id !== 'welcome')
            .slice(-6)
            .map((m) => ({ role: m.role, content: m.content }));

        setMessages((prev) => [...prev, userMsg]);
        setInput('');
        setIsSending(true);

        try {
            const res = await askChatbotApi({ message: question, history });
            const data = res.data;
            const botMsg: UiChatMessage = {
                id: `a-${Date.now()}`,
                role: 'assistant',
                content: data?.answer || 'I could not generate a response right now. Please try again.',
                sources: data?.sources ?? [],
                confidence: data?.confidence ?? 0,
                createdAt: new Date().toISOString(),
            };
            if (data?.suggestedQuestions?.length) {
                setSuggestions(data.suggestedQuestions);
            }
            setMessages((prev) => [...prev, botMsg]);
        } catch (error: unknown) {
            setMessages((prev) => [
                ...prev,
                {
                    id: `err-${Date.now()}`,
                    role: 'assistant',
                    content:
                        (error as Error)?.message ||
                        'Sorry, I had trouble reaching the assistant. Please try again in a moment.',
                    confidence: 0,
                    createdAt: new Date().toISOString(),
                },
            ]);
        } finally {
            setIsSending(false);
        }
    };

    const handleSubmit = (e: React.FormEvent): void => {
        e.preventDefault();
        void sendQuestion(input);
    };

    const handleClearChat = (): void => {
        setMessages([{ ...WELCOME_MESSAGE, createdAt: new Date().toISOString() }]);
        setExpandedSourcesId(null);
    };

    const handleHideToSide = (): void => {
        setIsOpen(false);
        setIsWidgetHidden(true);
    };

    const handleShowFromSide = (): void => {
        setIsWidgetHidden(false);
        setIsOpen(true);
    };

    if (isWidgetHidden) {
        return (
            <Tooltip title="Show Restro Assistant" placement="left">
                <button
                    type="button"
                    onClick={handleShowFromSide}
                    aria-label="Show Restro Assistant"
                    className="fixed bottom-6 right-0 z-50 inline-flex items-center justify-center pl-2 pr-1.5 py-2.5 rounded-l-full bg-slate-900/95 hover:bg-slate-800 text-amber-400 border border-r-0 border-amber-400/50 shadow-xl transition-all hover:pr-2 cursor-pointer"
                >
                    <ChevronLeftIcon fontSize="small" />
                </button>
            </Tooltip>
        );
    }

    return (
        <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
            {isOpen && (
                <section
                    aria-label="Restro Assistant Chat"
                    className="w-[calc(100vw-2rem)] sm:w-[390px] h-[520px] max-h-[78vh] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden"
                >
                    {/* Header */}
                    <div className="px-4 py-3 bg-gradient-to-r from-slate-900 via-slate-900 to-amber-950 text-white flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="h-9 w-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
                                <SmartToyOutlinedIcon className="text-amber-400" fontSize="small" />
                            </div>
                            <div className="min-w-0">
                                <h2 className="text-sm font-bold truncate flex items-center gap-1.5">
                                    Restro Assistant
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                                        RAG
                                    </span>
                                </h2>
                                <p className="text-[11px] text-slate-300 truncate">
                                    Ask about menu, orders, payments &amp; branches
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                            <Tooltip title="Clear conversation">
                                <IconButton
                                    size="small"
                                    onClick={handleClearChat}
                                    aria-label="Clear conversation"
                                    sx={{ color: '#cbd5e1', '&:hover': { color: '#ffffff' } }}
                                >
                                    <DeleteSweepOutlinedIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>
                            <Tooltip title="Close assistant">
                                <IconButton
                                    size="small"
                                    onClick={() => setIsOpen(false)}
                                    aria-label="Close assistant"
                                    sx={{ color: '#cbd5e1', '&:hover': { color: '#ffffff' } }}
                                >
                                    <CloseIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>
                        </div>
                    </div>

                    {/* Messages */}
                    <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-slate-50/70 dark:bg-slate-950/50">
                        {messages.map((msg) => {
                            const isUser = msg.role === 'user';
                            const showSources = expandedSourcesId === msg.id;
                            const hasSources = Boolean(msg.sources && msg.sources.length > 0);
                            return (
                                <div
                                    key={msg.id}
                                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                                >
                                    <div
                                        className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-line shadow-sm ${
                                            isUser
                                                ? 'bg-amber-500 text-slate-950 font-medium rounded-br-sm'
                                                : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700 rounded-bl-sm'
                                        }`}
                                    >
                                        {msg.content}

                                        {!isUser && msg.id !== 'welcome' && msg.confidence === 0 && (
                                            <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                                                <Link
                                                    to={currentUser ? '/raise-ticket' : '/contact-us'}
                                                    onClick={() => setIsOpen(false)}
                                                    className="inline-flex items-center text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline"
                                                >
                                                    {currentUser
                                                        ? 'Raise a Support Ticket →'
                                                        : 'Contact Support Team →'}
                                                </Link>
                                            </div>
                                        )}
                                    </div>

                                    {!isUser && hasSources && (
                                        <div className="mt-1 max-w-[88%]">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setExpandedSourcesId(showSources ? null : msg.id)
                                                }
                                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-amber-600 dark:text-slate-400 dark:hover:text-amber-400"
                                            >
                                                <SourceOutlinedIcon sx={{ fontSize: 13 }} />
                                                {showSources
                                                    ? 'Hide sources'
                                                    : `${msg.sources?.length} knowledge source${msg.sources?.length === 1 ? '' : 's'}`}
                                            </button>

                                            {showSources && (
                                                <div className="mt-1.5 space-y-1.5">
                                                    {msg.sources?.map((src) => (
                                                        <div
                                                            key={src.documentId}
                                                            className="rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 p-2 text-[11px]"
                                                        >
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                                                                    {src.title}
                                                                </span>
                                                                <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 text-[10px] font-medium shrink-0">
                                                                    {src.category}
                                                                </span>
                                                            </div>
                                                            <p className="text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                                                                {src.snippet}
                                                            </p>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })}

                        {isSending && (
                            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 px-1">
                                <CircularProgress size={14} color="inherit" />
                                <span>Searching knowledge base...</span>
                            </div>
                        )}

                        {messages.length <= 1 && suggestions.length > 0 && !isSending && (
                            <div className="pt-2 space-y-1.5">
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                                    <AutoAwesomeOutlinedIcon sx={{ fontSize: 13 }} />
                                    Quick Questions
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                    {suggestions.slice(0, 4).map((prompt) => (
                                        <button
                                            key={prompt}
                                            type="button"
                                            onClick={() => void sendQuestion(prompt)}
                                            className="text-left text-[11px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-amber-400 hover:bg-amber-50/70 dark:hover:bg-slate-700 transition-colors"
                                        >
                                            {prompt}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div ref={messagesEndRef} />
                    </div>

                    {/* Input */}
                    <form
                        onSubmit={handleSubmit}
                        className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2"
                    >
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder="Ask a question..."
                            maxLength={1000}
                            disabled={isSending}
                            className="flex-1 px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
                        />
                        <button
                            type="submit"
                            disabled={isSending || input.trim().length < 2}
                            aria-label="Send message"
                            className="h-9 w-9 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 flex items-center justify-center transition-colors disabled:opacity-50 shrink-0"
                        >
                            <SendRoundedIcon fontSize="small" />
                        </button>
                    </form>
                </section>
            )}

            {/* Floating Launcher + Close/Hide Control */}
            <div className="inline-flex items-center gap-1.5">
                <button
                    type="button"
                    onClick={() => setIsOpen((prev) => !prev)}
                    aria-label={isOpen ? 'Close Restro Assistant' : 'Open Restro Assistant'}
                    className="inline-flex items-center gap-2 px-4 py-3 rounded-full bg-slate-900 hover:bg-slate-800 text-white shadow-xl border border-amber-400/40 transition-transform hover:scale-105 cursor-pointer"
                >
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400 animate-pulse" />
                    <SmartToyOutlinedIcon fontSize="small" className="text-amber-400" />
                    <span className="text-xs sm:text-sm font-bold">
                        {isOpen ? 'Hide Assistant' : 'Ask Assistant'}
                    </span>
                </button>

                <Tooltip title="Hide to right edge">
                    <button
                        type="button"
                        onClick={handleHideToSide}
                        aria-label="Hide assistant to right side"
                        className="h-9 w-9 rounded-full bg-slate-900/95 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/90 shadow-lg flex items-center justify-center transition-colors cursor-pointer"
                    >
                        <CloseIcon sx={{ fontSize: 16 }} />
                    </button>
                </Tooltip>
            </div>
        </div>
    );
};

export default CustomerChatbotWidget;
