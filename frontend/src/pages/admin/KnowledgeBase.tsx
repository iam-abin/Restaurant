import React, { useCallback, useEffect, useState } from 'react';
import { Button, Chip, Pagination, Switch } from '@mui/material';
import AddOutlinedIcon from '@mui/icons-material/AddOutlined';
import AutoStoriesOutlinedIcon from '@mui/icons-material/AutoStoriesOutlined';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import SearchIcon from '@mui/icons-material/Search';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import SyncOutlinedIcon from '@mui/icons-material/SyncOutlined';
import AutoFixHighOutlinedIcon from '@mui/icons-material/AutoFixHighOutlined';

import {
    askChatbotApi,
    createKnowledgeBaseDocApi,
    deleteKnowledgeBaseDocApi,
    getKnowledgeBaseDocsApi,
    reindexKnowledgeBaseApi,
    seedStarterKnowledgeBaseApi,
    syncCatalogToKnowledgeBaseApi,
    updateChatbotModelApi,
    updateKnowledgeBaseDocApi,
} from '../../api/apiMethods';
import {
    IChatbotAskResponse,
    IKnowledgeBaseStats,
    IKnowledgeDocument,
    KNOWLEDGE_CATEGORIES,
    KnowledgeCategory,
    KnowledgeSourceType,
} from '../../types';
import { hotToastMessage } from '../../utils';
import { useConfirmationContext } from '../../context/confirmationContext';
import StatSummaryCard from '../../components/cards/StatSummaryCard';
import ApiErrorState from '../../components/common/ApiErrorState';
import TableRowsSkeleton from '../../components/shimmer/TableRowsSkeleton';
import KnowledgeDocumentModal from '../../components/admin/KnowledgeDocumentModal';

const KnowledgeBase: React.FC = () => {
    const { showConfirmation } = useConfirmationContext();
    const [documents, setDocuments] = useState<IKnowledgeDocument[]>([]);
    const [stats, setStats] = useState<IKnowledgeBaseStats>({
        totalDocs: 0,
        activeDocs: 0,
        totalChunks: 0,
        llmEnabled: false,
    });
    const [page, setPage] = useState<number>(1);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [search, setSearch] = useState<string>('');
    const [debouncedSearch, setDebouncedSearch] = useState<string>('');
    const [categoryFilter, setCategoryFilter] = useState<string>('');
    const [statusFilter, setStatusFilter] = useState<string>('');
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [busyAction, setBusyAction] = useState<string | null>(null);

    const [modalOpen, setModalOpen] = useState<boolean>(false);
    const [editingDoc, setEditingDoc] = useState<IKnowledgeDocument | null>(null);
    const [isSaving, setIsSaving] = useState<boolean>(false);

    const [testQuery, setTestQuery] = useState<string>('');
    const [testingBot, setTestingBot] = useState<boolean>(false);
    const [testResult, setTestResult] = useState<IChatbotAskResponse | null>(null);
    const [selectedModel, setSelectedModel] = useState<string>('gemini-2.5-flash');
    const [savingModel, setSavingModel] = useState<boolean>(false);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search);
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    const fetchDocuments = useCallback(async () => {
        setIsLoading(true);
        setLoadError(null);
        try {
            const res = await getKnowledgeBaseDocsApi({
                page,
                limit: 10,
                search: debouncedSearch || undefined,
                category: categoryFilter || undefined,
                isActive: statusFilter || undefined,
            });
            if (res.data) {
                setDocuments(res.data.documents ?? []);
                setTotalPages(Math.max(res.data.numberOfPages || 1, 1));
                setStats(res.data.stats);
                if (res.data.stats?.geminiModel) {
                    setSelectedModel(res.data.stats.geminiModel);
                }
            }
        } catch (error: unknown) {
            setLoadError((error as Error).message || 'Failed to load knowledge base');
            setDocuments([]);
        } finally {
            setIsLoading(false);
        }
    }, [page, debouncedSearch, categoryFilter, statusFilter]);

    useEffect(() => {
        void fetchDocuments();
    }, [fetchDocuments]);

    const handleSaveDocument = async (payload: {
        title: string;
        category: KnowledgeCategory;
        sourceType: KnowledgeSourceType;
        content: string;
        tags: string[];
        fileUrl?: string;
        fileKey?: string;
        clearFile?: boolean;
        isActive: boolean;
    }): Promise<void> => {
        setIsSaving(true);
        try {
            if (editingDoc) {
                const res = await updateKnowledgeBaseDocApi(editingDoc._id, {
                    title: payload.title,
                    category: payload.category,
                    content: payload.content,
                    tags: payload.tags,
                    ...(payload.fileUrl ? { fileUrl: payload.fileUrl } : {}),
                    ...(payload.fileKey ? { fileKey: payload.fileKey } : {}),
                    ...(payload.clearFile ? { clearFile: true } : {}),
                    isActive: payload.isActive,
                });
                hotToastMessage(res.message || 'Document updated', 'success');
            } else {
                const res = await createKnowledgeBaseDocApi(payload);
                hotToastMessage(res.message || 'Document created and indexed', 'success');
            }
            setModalOpen(false);
            setEditingDoc(null);
            await fetchDocuments();
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to save document', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleToggleActive = async (doc: IKnowledgeDocument): Promise<void> => {
        try {
            await updateKnowledgeBaseDocApi(doc._id, { isActive: !doc.isActive });
            hotToastMessage(`${doc.title} ${!doc.isActive ? 'activated' : 'paused'} in RAG index`, 'success');
            await fetchDocuments();
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to toggle document status', 'error');
        }
    };

    const handleDeleteDocument = (doc: IKnowledgeDocument): void => {
        showConfirmation({
            title: `Delete "${doc.title}"?`,
            description: 'This removes the document and all its indexed RAG chunks from the chatbot.',
            okayText: 'Delete',
            closeText: 'Cancel',
            onAgree: async () => {
                try {
                    const res = await deleteKnowledgeBaseDocApi(doc._id);
                    hotToastMessage(res.message || 'Document deleted', 'success');
                    await fetchDocuments();
                } catch (error: unknown) {
                    hotToastMessage((error as Error).message || 'Failed to delete document', 'error');
                }
            },
        });
    };

    const runAction = async (key: string, action: () => Promise<{ message?: string }>): Promise<void> => {
        setBusyAction(key);
        try {
            const res = await action();
            hotToastMessage(res.message || 'Action completed', 'success');
            await fetchDocuments();
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Action failed', 'error');
        } finally {
            setBusyAction(null);
        }
    };

    const handleSaveModel = async (): Promise<void> => {
        if (!selectedModel || savingModel) return;
        setSavingModel(true);
        try {
            const res = await updateChatbotModelApi(selectedModel);
            const updatedModel = res.data?.geminiModel || selectedModel;
            setSelectedModel(updatedModel);
            setStats((prev) => ({ ...prev, geminiModel: updatedModel }));
            hotToastMessage(res.message || `Gemini model updated to ${updatedModel}`, 'success');
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to update Gemini model', 'error');
        } finally {
            setSavingModel(false);
        }
    };

    const handleTestQuery = async (e: React.FormEvent): Promise<void> => {
        e.preventDefault();
        if (testQuery.trim().length < 2) return;
        setTestingBot(true);
        try {
            const res = await askChatbotApi({ message: testQuery.trim() });
            setTestResult(res.data ?? null);
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Test query failed', 'error');
        } finally {
            setTestingBot(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatSummaryCard title="KB Documents" value={stats.totalDocs} isLoading={isLoading} />
                <StatSummaryCard
                    title="Active in Chatbot"
                    value={stats.activeDocs}
                    valueClassName="text-emerald-600"
                    isLoading={isLoading}
                />
                <StatSummaryCard
                    title="Indexed RAG Chunks"
                    value={stats.qdrant?.connected ? stats.qdrant.pointsCount : stats.totalChunks}
                    subtitle={
                        stats.qdrant?.connected
                            ? `Qdrant (${stats.qdrant.collectionName})`
                            : 'Qdrant disconnected'
                    }
                    valueClassName="text-indigo-600"
                    isLoading={isLoading}
                />
                <StatSummaryCard
                    title="Answer Engine"
                    value={
                        stats.llmEnabled ? stats.geminiModel || 'gemini-2.5-flash' : 'GEMINI_API_KEY Missing'
                    }
                    subtitle={
                        stats.llmEnabled
                            ? 'Qdrant vector search + Gemini LLM'
                            : 'Set GEMINI_API_KEY in backend .env'
                    }
                    isLoading={isLoading}
                />
            </div>

            {/* Action Toolbar */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5 flex-1">
                        <div className="relative min-w-[220px] flex-1 max-w-sm">
                            <SearchIcon className="absolute left-3 top-2.5 text-slate-400" fontSize="small" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search title, content, or tags..."
                                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-indigo-500"
                            />
                        </div>

                        <select
                            value={categoryFilter}
                            onChange={(e) => {
                                setCategoryFilter(e.target.value);
                                setPage(1);
                            }}
                            className="px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:border-indigo-500"
                        >
                            <option value="">All Categories</option>
                            {KNOWLEDGE_CATEGORIES.map((cat) => (
                                <option key={cat.value} value={cat.value}>
                                    {cat.label}
                                </option>
                            ))}
                        </select>

                        <select
                            value={statusFilter}
                            onChange={(e) => {
                                setStatusFilter(e.target.value);
                                setPage(1);
                            }}
                            className="px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:border-indigo-500"
                        >
                            <option value="">All Status</option>
                            <option value="true">Active</option>
                            <option value="false">Paused</option>
                        </select>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            size="small"
                            variant="outlined"
                            disabled={Boolean(busyAction)}
                            startIcon={<AutoFixHighOutlinedIcon />}
                            onClick={() => void runAction('seed', seedStarterKnowledgeBaseApi)}
                            sx={{ textTransform: 'none', borderRadius: '10px' }}
                        >
                            {busyAction === 'seed' ? 'Loading...' : 'Load Starter FAQs'}
                        </Button>
                        <Button
                            size="small"
                            variant="outlined"
                            disabled={Boolean(busyAction)}
                            startIcon={<SyncOutlinedIcon />}
                            onClick={() => void runAction('sync', syncCatalogToKnowledgeBaseApi)}
                            sx={{ textTransform: 'none', borderRadius: '10px' }}
                        >
                            {busyAction === 'sync' ? 'Syncing...' : 'Sync Branches & Menu'}
                        </Button>
                        <Button
                            size="small"
                            variant="outlined"
                            disabled={Boolean(busyAction)}
                            startIcon={<RefreshOutlinedIcon />}
                            onClick={() => void runAction('reindex', reindexKnowledgeBaseApi)}
                            sx={{ textTransform: 'none', borderRadius: '10px' }}
                        >
                            {busyAction === 'reindex' ? 'Indexing...' : 'Re-index RAG'}
                        </Button>
                        <Button
                            variant="contained"
                            startIcon={<AddOutlinedIcon />}
                            onClick={() => {
                                setEditingDoc(null);
                                setModalOpen(true);
                            }}
                            sx={{
                                backgroundColor: '#4f46e5',
                                '&:hover': { backgroundColor: '#4338ca' },
                                textTransform: 'none',
                                fontWeight: 600,
                                borderRadius: '10px',
                            }}
                        >
                            Add Document
                        </Button>
                    </div>
                </div>
            </div>

            {/* RAG Sandbox Tester & Gemini Model Selection */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                        <SmartToyOutlinedIcon className="text-indigo-600" fontSize="small" />
                        <h3 className="text-sm font-bold text-slate-900">
                            Test RAG Chatbot Retrieval &amp; Model Settings
                        </h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <label htmlFor="gemini-model-select" className="text-xs font-semibold text-slate-600">
                            Gemini Model
                        </label>
                        <select
                            id="gemini-model-select"
                            value={selectedModel}
                            onChange={(e) => setSelectedModel(e.target.value)}
                            disabled={isLoading || savingModel}
                            className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-indigo-500"
                        >
                            {(
                                stats.availableModels ?? [
                                    {
                                        value: 'gemini-2.5-flash',
                                        label: 'Gemini 2.5 Flash (Fast & Recommended)',
                                    },
                                ]
                            ).map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                </option>
                            ))}
                        </select>
                        <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            onClick={() => void handleSaveModel()}
                            disabled={
                                isLoading ||
                                savingModel ||
                                selectedModel === (stats.geminiModel || 'gemini-2.5-flash')
                            }
                            sx={{
                                textTransform: 'none',
                                fontWeight: 600,
                                borderRadius: '8px',
                                fontSize: '12px',
                            }}
                        >
                            {savingModel ? 'Saving...' : 'Save Model'}
                        </Button>
                    </div>
                </div>
                <form onSubmit={handleTestQuery} className="flex flex-col sm:flex-row gap-2.5">
                    <input
                        type="text"
                        value={testQuery}
                        onChange={(e) => setTestQuery(e.target.value)}
                        placeholder="Ask a sample customer question (e.g., What payment methods are accepted?)..."
                        className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-indigo-500"
                    />
                    <Button
                        type="submit"
                        variant="contained"
                        disabled={testingBot || testQuery.trim().length < 2}
                        sx={{
                            backgroundColor: '#0f172a',
                            '&:hover': { backgroundColor: '#1e293b' },
                            textTransform: 'none',
                            fontWeight: 600,
                            borderRadius: '10px',
                        }}
                    >
                        {testingBot ? 'Querying...' : 'Run Test Query'}
                    </Button>
                </form>
                {testResult && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-slate-700">
                                Engine: <span className="font-mono text-indigo-700">{testResult.mode}</span>
                                {testResult.vectorStore && (
                                    <span className="ml-2 font-mono text-slate-500">
                                        ({testResult.vectorStore})
                                    </span>
                                )}
                            </span>
                            <span className="font-semibold text-slate-600">
                                Top Match Score: {Math.round(testResult.confidence * 100)}%
                            </span>
                        </div>
                        <p className="text-slate-800 whitespace-pre-line leading-relaxed">
                            {testResult.answer}
                        </p>
                        {testResult.sources.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                                {testResult.sources.map((src) => (
                                    <Chip
                                        key={src.documentId}
                                        size="small"
                                        label={`${src.title} (${Math.round(src.score * 100)}%)`}
                                        variant="outlined"
                                        color="primary"
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Documents Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                {isLoading ? (
                    <TableRowsSkeleton rows={6} columns={5} hasAvatar={false} />
                ) : loadError ? (
                    <ApiErrorState message={loadError} onRetry={fetchDocuments} />
                ) : documents.length === 0 ? (
                    <div className="py-14 text-center px-4 space-y-2">
                        <AutoStoriesOutlinedIcon className="text-slate-300" sx={{ fontSize: 44 }} />
                        <p className="text-sm font-bold text-slate-800">No knowledge base documents yet</p>
                        <p className="text-xs text-slate-500">
                            Click &ldquo;Load Starter FAQs&rdquo;, &ldquo;Sync Branches &amp; Menu&rdquo;, or
                            &ldquo;Add Document&rdquo; to populate the RAG chatbot.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    <th className="py-3.5 px-5">Document</th>
                                    <th className="py-3.5 px-4">Category</th>
                                    <th className="py-3.5 px-4">Chunks</th>
                                    <th className="py-3.5 px-4">Active</th>
                                    <th className="py-3.5 px-5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-sm">
                                {documents.map((doc) => (
                                    <tr key={doc._id} className="hover:bg-slate-50/70">
                                        <td className="py-3.5 px-5 max-w-md">
                                            <p className="font-semibold text-slate-900">{doc.title}</p>
                                            <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">
                                                {doc.content}
                                            </p>
                                            {doc.tags?.length > 0 && (
                                                <div className="flex flex-wrap gap-1 mt-1.5">
                                                    {doc.tags.slice(0, 5).map((tag) => (
                                                        <span
                                                            key={tag}
                                                            className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-medium"
                                                        >
                                                            #{tag}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <Chip size="small" label={doc.category} variant="outlined" />
                                        </td>
                                        <td className="py-3.5 px-4 font-mono text-xs text-slate-700">
                                            {doc.chunkCount}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <Switch
                                                size="small"
                                                checked={doc.isActive}
                                                onChange={() => void handleToggleActive(doc)}
                                            />
                                        </td>
                                        <td className="py-3.5 px-5 text-right">
                                            <div className="inline-flex items-center gap-2">
                                                <Button
                                                    size="small"
                                                    variant="outlined"
                                                    startIcon={<EditOutlinedIcon sx={{ fontSize: 16 }} />}
                                                    onClick={() => {
                                                        setEditingDoc(doc);
                                                        setModalOpen(true);
                                                    }}
                                                    sx={{ textTransform: 'none', borderRadius: '8px' }}
                                                >
                                                    Edit
                                                </Button>
                                                <Button
                                                    size="small"
                                                    variant="outlined"
                                                    color="error"
                                                    startIcon={
                                                        <DeleteOutlineOutlinedIcon sx={{ fontSize: 16 }} />
                                                    }
                                                    onClick={() => handleDeleteDocument(doc)}
                                                    sx={{ textTransform: 'none', borderRadius: '8px' }}
                                                >
                                                    Delete
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {totalPages > 1 && (
                    <div className="flex justify-center py-4 border-t border-slate-100">
                        <Pagination
                            shape="rounded"
                            color="primary"
                            count={totalPages}
                            page={page}
                            onChange={(_e, nextPage) => setPage(nextPage)}
                        />
                    </div>
                )}
            </div>

            <KnowledgeDocumentModal
                isOpen={modalOpen}
                editingDoc={editingDoc}
                isSaving={isSaving}
                onClose={() => {
                    if (!isSaving) {
                        setModalOpen(false);
                        setEditingDoc(null);
                    }
                }}
                onSave={handleSaveDocument}
            />
        </div>
    );
};

export default KnowledgeBase;
