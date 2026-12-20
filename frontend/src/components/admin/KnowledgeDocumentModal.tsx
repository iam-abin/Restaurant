import React, { useEffect, useRef, useState } from 'react';
import {
    Button,
    Chip,
    CircularProgress,
    FormControl,
    FormControlLabel,
    InputLabel,
    MenuItem,
    Select,
    Switch,
    TextField,
} from '@mui/material';
import AutoStoriesOutlinedIcon from '@mui/icons-material/AutoStoriesOutlined';
import CloudUploadOutlinedIcon from '@mui/icons-material/CloudUploadOutlined';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import { deleteS3ObjectApi, parseKnowledgeBaseFileApi, uploadFileDirectlyToS3 } from '../../api/apiMethods';
import {
    IKnowledgeDocument,
    KNOWLEDGE_CATEGORIES,
    KnowledgeCategory,
    KnowledgeSourceType,
} from '../../types';
import { hotToastMessage } from '../../utils';
import AppDialog from '../common/AppDialog';

interface KnowledgeDocumentModalProps {
    isOpen: boolean;
    editingDoc: IKnowledgeDocument | null;
    isSaving: boolean;
    onClose: () => void;
    onSave: (payload: {
        title: string;
        category: KnowledgeCategory;
        sourceType: KnowledgeSourceType;
        content: string;
        tags: string[];
        fileUrl?: string;
        fileKey?: string;
        clearFile?: boolean;
        isActive: boolean;
    }) => Promise<void>;
}

const ACCEPTED_EXTENSIONS = ['.pdf', '.txt', '.md', '.markdown', '.doc', '.docx', '.csv'];
const FORMAT_BADGES = ['PDF', 'TXT', 'MD', 'DOC', 'DOCX', 'CSV'];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const MAX_CONTENT_CHARS = 200000;

const FIELD_SURFACE_SX = {
    '& .MuiOutlinedInput-root': {
        borderRadius: '12px',
        backgroundColor: (theme: { palette: { mode: string } }) =>
            theme.palette.mode === 'dark' ? 'rgba(15, 23, 42, 0.72)' : '#ffffff',
        '& fieldset': {
            borderColor: (theme: { palette: { mode: string } }) =>
                theme.palette.mode === 'dark' ? 'rgba(148, 163, 184, 0.25)' : '#cbd5e1',
        },
        '&:hover fieldset': {
            borderColor: '#6366f1',
        },
    },
};

const KnowledgeDocumentModal: React.FC<KnowledgeDocumentModalProps> = ({
    isOpen,
    editingDoc,
    isSaving,
    onClose,
    onSave,
}) => {
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const dragDepthRef = useRef<number>(0);

    const [title, setTitle] = useState<string>('');
    const [category, setCategory] = useState<KnowledgeCategory>('faq');
    const [tagsInput, setTagsInput] = useState<string>('');
    const [content, setContent] = useState<string>('');
    const [isActive, setIsActive] = useState<boolean>(true);
    const [sourceType, setSourceType] = useState<KnowledgeSourceType>('manual');
    const [isParsingFile, setIsParsingFile] = useState<boolean>(false);
    const [isDragging, setIsDragging] = useState<boolean>(false);
    const [fileUrl, setFileUrl] = useState<string>('');
    const [fileKey, setFileKey] = useState<string>('');
    const [clearFile, setClearFile] = useState<boolean>(false);
    const [pendingUploadKey, setPendingUploadKey] = useState<string>('');
    const [importedFileMeta, setImportedFileMeta] = useState<{
        name: string;
        fileType: string;
        characterCount: number;
    } | null>(null);

    useEffect(() => {
        if (!isOpen) return;
        dragDepthRef.current = 0;
        setIsDragging(false);
        setImportedFileMeta(null);
        setPendingUploadKey('');
        setClearFile(false);

        if (editingDoc) {
            setTitle(editingDoc.title);
            setCategory(editingDoc.category);
            setTagsInput((editingDoc.tags ?? []).join(', '));
            setContent(editingDoc.content);
            setIsActive(editingDoc.isActive);
            setSourceType(editingDoc.sourceType ?? 'manual');
            setFileUrl(editingDoc.fileUrl || '');
            setFileKey(editingDoc.fileKey || '');
        } else {
            setTitle('');
            setCategory('faq');
            setTagsInput('');
            setContent('');
            setIsActive(true);
            setSourceType('manual');
            setFileUrl('');
            setFileKey('');
        }
    }, [editingDoc, isOpen]);

    const handleCloseModal = (): void => {
        if (isSaving || isParsingFile) return;
        if (pendingUploadKey) {
            void deleteS3ObjectApi(pendingUploadKey).catch(() => undefined);
        }
        onClose();
    };

    const processSelectedFile = async (file?: File): Promise<void> => {
        if (!file || isParsingFile || isSaving) return;

        const lowerName = file.name.toLowerCase();
        const hasValidExtension = ACCEPTED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
        if (!hasValidExtension) {
            hotToastMessage('Unsupported file. Please upload .pdf, .txt, .md, .doc, .docx, or .csv', 'error');
            return;
        }

        if (file.size > MAX_FILE_SIZE_BYTES) {
            hotToastMessage('Please upload a document file under 5 MB', 'error');
            return;
        }

        setIsParsingFile(true);
        let uploadedKeyForRollback = '';
        try {
            const s3Upload = await uploadFileDirectlyToS3('knowledge_base', file);
            uploadedKeyForRollback = s3Upload.key;

            const res = await parseKnowledgeBaseFileApi({
                fileKey: s3Upload.key,
                fileName: file.name,
            });
            if (!res.data?.content) {
                await deleteS3ObjectApi(s3Upload.key).catch(() => undefined);
                hotToastMessage('No readable text found in selected file', 'error');
                return;
            }
            if (pendingUploadKey && pendingUploadKey !== s3Upload.key) {
                void deleteS3ObjectApi(pendingUploadKey).catch(() => undefined);
            }
            if (!title.trim() && res.data.suggestedTitle) {
                setTitle(res.data.suggestedTitle);
            }
            setContent(res.data.content.slice(0, MAX_CONTENT_CHARS));
            setSourceType('file_upload');
            setFileUrl(s3Upload.fileUrl);
            setFileKey(s3Upload.key);
            setPendingUploadKey(s3Upload.key);
            setClearFile(false);
            setImportedFileMeta({
                name: file.name,
                fileType: res.data.fileType,
                characterCount: res.data.characterCount,
            });
            hotToastMessage(
                res.data.truncated
                    ? `Uploaded to S3 (${s3Upload.folder}) & truncated to ${MAX_CONTENT_CHARS.toLocaleString()} chars`
                    : `Uploaded to S3 (${s3Upload.folder}) & extracted ${res.data.characterCount.toLocaleString()} chars`,
                'success',
            );
        } catch (error: unknown) {
            if (uploadedKeyForRollback) {
                void deleteS3ObjectApi(uploadedKeyForRollback).catch(() => undefined);
            }
            hotToastMessage(
                (error as Error).message || 'Could not upload or extract text from selected file',
                'error',
            );
        } finally {
            setIsParsingFile(false);
        }
    };

    const handleRemoveAttachedFile = (e: React.MouseEvent): void => {
        e.stopPropagation();
        if (pendingUploadKey) {
            void deleteS3ObjectApi(pendingUploadKey).catch(() => undefined);
            setPendingUploadKey('');
        }
        setFileUrl('');
        setFileKey('');
        setImportedFileMeta(null);
        if (editingDoc?.fileUrl || editingDoc?.fileKey) {
            setClearFile(true);
        }
    };

    const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
        const file = e.target.files?.[0];
        e.target.value = '';
        void processSelectedFile(file);
    };

    const isFileDrag = (e: React.DragEvent<HTMLDivElement>): boolean =>
        Array.from(e.dataTransfer?.types ?? []).includes('Files');

    const handleDragEnter = (e: React.DragEvent<HTMLDivElement>): void => {
        if (!isFileDrag(e) || isParsingFile || isSaving) return;
        e.preventDefault();
        e.stopPropagation();
        dragDepthRef.current += 1;
        setIsDragging(true);
    };

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>): void => {
        if (!isFileDrag(e) || isParsingFile || isSaving) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = 'copy';
        if (!isDragging) setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent<HTMLDivElement>): void => {
        if (!isFileDrag(e)) return;
        e.preventDefault();
        e.stopPropagation();
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) {
            setIsDragging(false);
        }
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>): void => {
        if (!isFileDrag(e)) return;
        e.preventDefault();
        e.stopPropagation();
        dragDepthRef.current = 0;
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        void processSelectedFile(file);
    };

    const handleSubmit = async (e: React.FormEvent): Promise<void> => {
        e.preventDefault();
        if (title.trim().length < 3) {
            hotToastMessage('Title must be at least 3 characters', 'error');
            return;
        }
        if (content.trim().length < 10) {
            hotToastMessage('Content must be at least 10 characters', 'error');
            return;
        }
        const tags = tagsInput
            .split(',')
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean);

        await onSave({
            title: title.trim(),
            category,
            sourceType,
            content: content.trim(),
            tags,
            ...(fileUrl ? { fileUrl } : {}),
            ...(fileKey ? { fileKey } : {}),
            ...(clearFile ? { clearFile: true } : {}),
            isActive,
        });
    };

    return (
        <AppDialog
            open={isOpen}
            onClose={handleCloseModal}
            disableClose={isSaving || isParsingFile}
            maxWidth="md"
            accent="indigo"
            surfaceContent
            icon={<AutoStoriesOutlinedIcon fontSize="small" />}
            title={editingDoc ? 'Edit Knowledge Base Document' : 'Add Knowledge Base Document'}
            subtitle="Write content directly or drop PDF, Word, CSV, Markdown, or TXT files to store in S3 & index for RAG"
            onSubmit={handleSubmit}
            actions={
                <>
                    <Button
                        onClick={handleCloseModal}
                        disabled={isSaving || isParsingFile}
                        sx={{ textTransform: 'none', color: 'text.secondary', fontWeight: 600 }}
                    >
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        variant="contained"
                        disabled={isSaving || isParsingFile}
                        sx={{
                            backgroundColor: '#4f46e5',
                            '&:hover': { backgroundColor: '#4338ca' },
                            textTransform: 'none',
                            fontWeight: 600,
                            borderRadius: '10px',
                            px: 2.5,
                        }}
                    >
                        {isSaving ? 'Indexing...' : editingDoc ? 'Save & Re-index' : 'Create & Index'}
                    </Button>
                </>
            }
        >
            <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                        <TextField
                            fullWidth
                            required
                            size="small"
                            label="Document Title"
                            placeholder="e.g., Accepted Payment Methods & Refunds"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            sx={FIELD_SURFACE_SX}
                        />
                    </div>
                    <FormControl fullWidth size="small" sx={FIELD_SURFACE_SX}>
                        <InputLabel id="kb-category-label">Category</InputLabel>
                        <Select
                            labelId="kb-category-label"
                            value={category}
                            label="Category"
                            onChange={(e) => setCategory(e.target.value as KnowledgeCategory)}
                        >
                            {KNOWLEDGE_CATEGORIES.map((cat) => (
                                <MenuItem key={cat.value} value={cat.value}>
                                    {cat.label}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                </div>

                <TextField
                    fullWidth
                    size="small"
                    label="Tags (comma separated)"
                    placeholder="e.g., stripe, cash, cod, refund"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    sx={FIELD_SURFACE_SX}
                />

                {/* Drag & Drop + File Picker Import Box */}
                <div
                    role="button"
                    tabIndex={0}
                    onClick={() => !isParsingFile && !isSaving && fileInputRef.current?.click()}
                    onKeyDown={(e) => {
                        if ((e.key === 'Enter' || e.key === ' ') && !isParsingFile && !isSaving) {
                            e.preventDefault();
                            fileInputRef.current?.click();
                        }
                    }}
                    onDragEnter={handleDragEnter}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={`rounded-xl border-2 border-dashed p-4 transition-all cursor-pointer select-none ${
                        isDragging
                            ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40'
                            : 'border-slate-300 bg-white hover:border-indigo-400 hover:bg-slate-50/80'
                    }`}
                >
                    <input
                        ref={fileInputRef}
                        hidden
                        type="file"
                        accept=".pdf,.txt,.md,.markdown,.doc,.docx,.csv,application/pdf,text/plain,text/markdown,text/csv,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        onChange={handleFileInputChange}
                    />
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center shrink-0">
                                {isParsingFile ? (
                                    <CircularProgress size={18} color="inherit" />
                                ) : importedFileMeta ? (
                                    <DescriptionOutlinedIcon fontSize="small" />
                                ) : (
                                    <CloudUploadOutlinedIcon fontSize="small" />
                                )}
                            </div>
                            <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900 truncate">
                                    {isParsingFile
                                        ? 'Extracting document text...'
                                        : isDragging
                                          ? 'Drop document here to extract text'
                                          : importedFileMeta
                                            ? `Imported: ${importedFileMeta.name}`
                                            : 'Drag & drop a document here, or click to browse'}
                                </p>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {importedFileMeta
                                        ? `${importedFileMeta.fileType.toUpperCase()} • ${importedFileMeta.characterCount.toLocaleString()} chars extracted — drop another file to replace`
                                        : 'Supports PDF, TXT, Markdown (.md), Word (.doc/.docx), and CSV (max 5 MB)'}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {(fileUrl || importedFileMeta) && !isParsingFile && (
                                <Button
                                    size="small"
                                    color="error"
                                    variant="outlined"
                                    onClick={handleRemoveAttachedFile}
                                    startIcon={<DeleteOutlineOutlinedIcon sx={{ fontSize: 15 }} />}
                                    sx={{ textTransform: 'none', borderRadius: '8px', py: 0.25 }}
                                >
                                    Remove File
                                </Button>
                            )}
                            {FORMAT_BADGES.map((fmt) => (
                                <Chip
                                    key={fmt}
                                    size="small"
                                    label={fmt}
                                    variant="outlined"
                                    sx={{
                                        height: 22,
                                        fontSize: '10px',
                                        fontWeight: 700,
                                        borderColor: 'divider',
                                    }}
                                />
                            ))}
                        </div>
                    </div>
                </div>

                <TextField
                    fullWidth
                    required
                    multiline
                    minRows={6}
                    maxRows={10}
                    label="Knowledge Content (automatically chunked & indexed for RAG)"
                    placeholder="Write clear Q&A pairs, policies, or drag & drop a .pdf, .txt, .md, .doc, .docx, or .csv file above..."
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    sx={FIELD_SURFACE_SX}
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 pb-2 px-1">
                    <FormControlLabel
                        control={
                            <Switch
                                checked={isActive}
                                onChange={(e) => setIsActive(e.target.checked)}
                                color="primary"
                            />
                        }
                        label={
                            <span className="text-sm font-medium text-slate-700">
                                Active in customer chatbot RAG retrieval
                            </span>
                        }
                    />
                    <span className="text-xs text-slate-500 font-mono">
                        {content.length.toLocaleString()} / {MAX_CONTENT_CHARS.toLocaleString()} chars
                    </span>
                </div>
            </div>
        </AppDialog>
    );
};

export default KnowledgeDocumentModal;
