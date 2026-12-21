import React, { useEffect, useState } from 'react';
import {
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControl,
    InputLabel,
    MenuItem,
    Select,
    Tab,
    Tabs,
    TextField,
} from '@mui/material';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import EditNoteOutlinedIcon from '@mui/icons-material/EditNoteOutlined';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import { createBlogApi, updateBlogApi } from '../../api/apiMethods/blog';
import { uploadFileDirectlyToS3 } from '../../api/apiMethods/storage';
import { BlogStatus, BlogTemplate, IBlogPost } from '../../types';
import { hotToastMessage } from '../../utils';
import { BLOG_TEMPLATE_CONFIGS, getBlogTemplateConfig, stripHtmlText } from '../blog/blogTemplates';
import RichTextEditor from '../blog/RichTextEditor';
import BlogTemplateRenderer from '../blog/BlogTemplateRenderer';
import ImageDropzone from '../common/ImageDropzone';

interface IBlogEditorModalProps {
    open: boolean;
    editingBlog: IBlogPost | null;
    onClose: () => void;
    onSuccess: () => void;
}

const BlogEditorModal: React.FC<IBlogEditorModalProps> = ({ open, editingBlog, onClose, onSuccess }) => {
    const [activeTab, setActiveTab] = useState<'edit' | 'preview'>('edit');
    const [template, setTemplate] = useState<BlogTemplate>('editorial');
    const [title, setTitle] = useState<string>('');
    const [excerpt, setExcerpt] = useState<string>('');
    const [category, setCategory] = useState<string>('Culture & Stories');
    const [tagsInput, setTagsInput] = useState<string>('');
    const [highlightText, setHighlightText] = useState<string>('');
    const [coverImageUrl, setCoverImageUrl] = useState<string>('');
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [previewImageUrl, setPreviewImageUrl] = useState<string>('');
    const [content, setContent] = useState<string>(BLOG_TEMPLATE_CONFIGS[0].starterHtml);
    const [status, setStatus] = useState<BlogStatus>('published');
    const [isSaving, setIsSaving] = useState<boolean>(false);

    useEffect(() => {
        if (!open) return;
        setActiveTab('edit');
        setImageFile(null);

        if (editingBlog) {
            setTemplate(editingBlog.template);
            setTitle(editingBlog.title);
            setExcerpt(editingBlog.excerpt);
            setCategory(editingBlog.category || 'Stories');
            setTagsInput((editingBlog.tags ?? []).join(', '));
            setHighlightText(editingBlog.highlightText || '');
            setCoverImageUrl(editingBlog.coverImageUrl || '');
            setPreviewImageUrl(editingBlog.coverImageUrl || '');
            setContent(editingBlog.content);
            setStatus(editingBlog.status);
        } else {
            const defaultTpl = BLOG_TEMPLATE_CONFIGS[0];
            setTemplate(defaultTpl.key);
            setTitle('');
            setExcerpt('');
            setCategory(defaultTpl.defaultCategory);
            setTagsInput('');
            setHighlightText('');
            setCoverImageUrl('');
            setPreviewImageUrl('');
            setContent(defaultTpl.starterHtml);
            setStatus('published');
        }
    }, [open, editingBlog]);

    useEffect(() => {
        if (!imageFile) {
            setPreviewImageUrl(coverImageUrl.trim());
            return;
        }
        const objectUrl = URL.createObjectURL(imageFile);
        setPreviewImageUrl(objectUrl);
        return () => URL.revokeObjectURL(objectUrl);
    }, [imageFile, coverImageUrl]);

    const handleSelectTemplate = (nextTemplate: BlogTemplate): void => {
        const prevConfig = getBlogTemplateConfig(template);
        const nextConfig = getBlogTemplateConfig(nextTemplate);
        setTemplate(nextTemplate);

        if (!editingBlog) {
            if (!category.trim() || category === prevConfig.defaultCategory) {
                setCategory(nextConfig.defaultCategory);
            }
            const plain = stripHtmlText(content);
            const isDefaultStarter =
                !plain || BLOG_TEMPLATE_CONFIGS.some((cfg) => cfg.starterHtml === content);
            if (isDefaultStarter) {
                setContent(nextConfig.starterHtml);
            }
        }
    };

    const handleImageFileSelect = (file: File): void => {
        setImageFile(file);
    };

    const handleSubmit = async (targetStatus?: BlogStatus): Promise<void> => {
        const finalStatus = targetStatus ?? status;
        if (title.trim().length < 3) {
            hotToastMessage('Blog title must be at least 3 characters long', 'error');
            return;
        }
        if (excerpt.trim().length < 10) {
            hotToastMessage('Excerpt must be at least 10 characters long', 'error');
            return;
        }
        if (stripHtmlText(content).length < 5) {
            hotToastMessage('Please add some content to the blog editor', 'error');
            return;
        }

        const tags = tagsInput
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 10);

        setIsSaving(true);
        try {
            let nextCoverUrl = coverImageUrl.trim();
            if (imageFile) {
                const s3Result = await uploadFileDirectlyToS3('blogs', imageFile);
                nextCoverUrl = s3Result.fileUrl;
            }

            const payload = new FormData();
            payload.append('title', title.trim());
            payload.append('excerpt', excerpt.trim());
            payload.append('content', content);
            payload.append('template', template);
            payload.append('category', category.trim() || 'Stories');
            payload.append('tags', JSON.stringify(tags));
            payload.append('status', finalStatus);
            if (highlightText.trim()) {
                payload.append('highlightText', highlightText.trim());
            }
            if (nextCoverUrl) {
                payload.append('coverImageUrl', nextCoverUrl);
            } else if (editingBlog?.coverImageUrl) {
                payload.append('clearCoverImage', 'true');
            }

            const res = editingBlog
                ? await updateBlogApi(editingBlog._id, payload)
                : await createBlogApi(payload);
            hotToastMessage(
                res.message || `Blog ${editingBlog ? 'updated' : 'created'} successfully`,
                'success',
            );
            onSuccess();
            onClose();
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to save blog post', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const activeTemplateConfig = getBlogTemplateConfig(template);
    const previewWords = stripHtmlText(content).split(/\s+/).filter(Boolean).length;

    return (
        <Dialog
            open={open}
            onClose={() => !isSaving && onClose()}
            fullWidth
            maxWidth="lg"
            PaperProps={{ sx: { borderRadius: '20px' } }}
        >
            <DialogTitle
                sx={{
                    pb: 0,
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 2,
                }}
            >
                <div>
                    <p className="text-lg font-extrabold text-slate-900">
                        {editingBlog ? 'Edit Blog Post' : 'Create New Blog Post'}
                    </p>
                    <p className="text-xs font-normal text-slate-500">
                        Choose a template, write with the rich text editor, and preview live before
                        publishing.
                    </p>
                </div>

                <Tabs value={activeTab} onChange={(_e, val) => setActiveTab(val)} sx={{ minHeight: 38 }}>
                    <Tab
                        value="edit"
                        icon={<EditNoteOutlinedIcon sx={{ fontSize: 18 }} />}
                        iconPosition="start"
                        label="Editor"
                        sx={{ textTransform: 'none', fontWeight: 600, minHeight: 38 }}
                    />
                    <Tab
                        value="preview"
                        icon={<VisibilityOutlinedIcon sx={{ fontSize: 18 }} />}
                        iconPosition="start"
                        label="Live Template Preview"
                        sx={{ textTransform: 'none', fontWeight: 600, minHeight: 38 }}
                    />
                </Tabs>
            </DialogTitle>

            <DialogContent
                dividers
                sx={{
                    backgroundColor: (theme) => (theme.palette.mode === 'dark' ? '#0b1120' : '#f8fafc'),
                    p: 3,
                }}
            >
                {activeTab === 'preview' ? (
                    <BlogTemplateRenderer
                        post={{
                            title: title || 'Untitled Blog Post',
                            excerpt: excerpt || 'Add a short summary excerpt to appear below your title.',
                            content,
                            template,
                            category,
                            tags: tagsInput
                                .split(',')
                                .map((t) => t.trim())
                                .filter(Boolean),
                            coverImageUrl: previewImageUrl || undefined,
                            highlightText,
                            authorName: editingBlog?.authorName || 'Super Admin',
                            readingTimeMinutes: Math.max(1, Math.ceil(previewWords / 200)),
                            publishedAt: status === 'published' ? new Date().toISOString() : null,
                        }}
                    />
                ) : (
                    <div className="space-y-6">
                        {/* Step 1: Multiple Blog Templates Selector */}
                        <section className="space-y-2.5">
                            <div className="flex items-center justify-between">
                                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                                    1. Select Blog Template
                                </h3>
                                <span className="text-xs text-slate-500">
                                    Active:{' '}
                                    <strong className="text-indigo-700">{activeTemplateConfig.name}</strong>
                                </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                {BLOG_TEMPLATE_CONFIGS.map((tpl) => {
                                    const selected = template === tpl.key;
                                    return (
                                        <button
                                            key={tpl.key}
                                            type="button"
                                            onClick={() => handleSelectTemplate(tpl.key)}
                                            className={`text-left p-4 rounded-2xl border transition-all relative ${
                                                selected
                                                    ? 'bg-indigo-50/70 border-indigo-500 ring-2 ring-indigo-500/20 shadow-sm'
                                                    : 'bg-white border-slate-200 hover:border-indigo-300'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between gap-2 mb-2">
                                                <span
                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                        selected
                                                            ? 'bg-indigo-600 text-white'
                                                            : 'bg-slate-100 text-slate-600'
                                                    }`}
                                                >
                                                    {tpl.badge}
                                                </span>
                                                {selected && (
                                                    <CheckCircleOutlinedIcon
                                                        className="text-indigo-600"
                                                        sx={{ fontSize: 18 }}
                                                    />
                                                )}
                                            </div>
                                            <p className="text-sm font-bold text-slate-900">{tpl.name}</p>
                                            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                                                {tpl.description}
                                            </p>
                                        </button>
                                    );
                                })}
                            </div>
                        </section>

                        {/* Step 2: Post Metadata & Cover */}
                        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                                2. Post Details &amp; Template Highlights
                            </h3>

                            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                                <div className="md:col-span-8">
                                    <TextField
                                        fullWidth
                                        required
                                        size="small"
                                        label="Blog Title"
                                        placeholder="e.g. Behind Our New Wood-Fired Sourdough Menu"
                                        value={title}
                                        onChange={(e) => setTitle(e.target.value)}
                                    />
                                </div>
                                <div className="md:col-span-4">
                                    <FormControl fullWidth size="small">
                                        <InputLabel id="blog-status-select">Status</InputLabel>
                                        <Select
                                            labelId="blog-status-select"
                                            value={status}
                                            label="Status"
                                            onChange={(e) => setStatus(e.target.value as BlogStatus)}
                                        >
                                            <MenuItem value="published">Published</MenuItem>
                                            <MenuItem value="draft">Draft</MenuItem>
                                        </Select>
                                    </FormControl>
                                </div>

                                <div className="md:col-span-12">
                                    <TextField
                                        fullWidth
                                        required
                                        size="small"
                                        multiline
                                        rows={2}
                                        label="Short Excerpt / Summary"
                                        placeholder="A concise 1–2 sentence preview shown on blog cards and article headers..."
                                        value={excerpt}
                                        onChange={(e) => setExcerpt(e.target.value)}
                                    />
                                </div>

                                <div className="md:col-span-4">
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label="Category"
                                        value={category}
                                        onChange={(e) => setCategory(e.target.value)}
                                    />
                                </div>
                                <div className="md:col-span-8">
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label="Tags (comma-separated)"
                                        placeholder="e.g. sourdough, seasonal, flagship"
                                        value={tagsInput}
                                        onChange={(e) => setTagsInput(e.target.value)}
                                    />
                                </div>

                                <div className="md:col-span-12">
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label={activeTemplateConfig.highlightLabel}
                                        placeholder={activeTemplateConfig.highlightPlaceholder}
                                        value={highlightText}
                                        onChange={(e) => setHighlightText(e.target.value)}
                                    />
                                </div>

                                <div className="md:col-span-12 space-y-3">
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label="Cover Image URL (or drag & drop a file below)"
                                        placeholder="https://..."
                                        value={coverImageUrl}
                                        onChange={(e) => {
                                            setImageFile(null);
                                            setCoverImageUrl(e.target.value);
                                        }}
                                    />
                                    <ImageDropzone
                                        label="Cover Image"
                                        helperText="Shown at the top of the article and blog cards"
                                        previewUrl={previewImageUrl || null}
                                        fileName={imageFile?.name || null}
                                        previewShape="banner"
                                        previewAlt={title || 'Blog cover preview'}
                                        onFileSelect={handleImageFileSelect}
                                        onClear={
                                            imageFile || coverImageUrl
                                                ? () => {
                                                      setImageFile(null);
                                                      setCoverImageUrl('');
                                                  }
                                                : undefined
                                        }
                                    />
                                </div>
                            </div>
                        </section>

                        {/* Step 3: Rich Text Content Editor */}
                        <section className="space-y-2.5">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                                3. Write Blog Content
                            </h3>
                            <RichTextEditor
                                value={content}
                                onChange={setContent}
                                onInsertTemplateStarter={() => setContent(activeTemplateConfig.starterHtml)}
                            />
                        </section>
                    </div>
                )}
            </DialogContent>

            <DialogActions sx={{ px: 3, py: 2, justifyContent: 'space-between' }}>
                <Button
                    onClick={onClose}
                    disabled={isSaving}
                    sx={{ textTransform: 'none', color: '#475569' }}
                >
                    Cancel
                </Button>
                <div className="flex items-center gap-2.5">
                    <Button
                        type="button"
                        variant="outlined"
                        disabled={isSaving}
                        onClick={() => void handleSubmit('draft')}
                        sx={{ textTransform: 'none', borderRadius: '10px', fontWeight: 600 }}
                    >
                        Save as Draft
                    </Button>
                    <Button
                        type="button"
                        variant="contained"
                        disabled={isSaving}
                        onClick={() => void handleSubmit('published')}
                        sx={{
                            backgroundColor: '#4f46e5',
                            '&:hover': { backgroundColor: '#4338ca' },
                            textTransform: 'none',
                            fontWeight: 600,
                            borderRadius: '10px',
                            px: 2.5,
                        }}
                    >
                        {isSaving ? 'Saving...' : editingBlog ? 'Save & Publish' : 'Publish Blog'}
                    </Button>
                </div>
            </DialogActions>
        </Dialog>
    );
};

export default BlogEditorModal;
