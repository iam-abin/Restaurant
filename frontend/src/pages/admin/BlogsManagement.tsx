import { useCallback, useEffect, useState } from 'react';
import {
    Button,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControl,
    IconButton,
    InputAdornment,
    InputLabel,
    MenuItem,
    Pagination,
    Select,
    TextField,
    Tooltip,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import AddOutlinedIcon from '@mui/icons-material/AddOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined';
import { deleteBlogApi, getAdminBlogsApi, updateBlogApi } from '../../api/apiMethods/blog';
import { IBlogPost } from '../../types';
import { hotToastMessage } from '../../utils';
import { useConfirmationContext } from '../../context/confirmationContext';
import { BLOG_TEMPLATE_CONFIGS, getBlogTemplateConfig } from '../../components/blog/blogTemplates';
import BlogEditorModal from '../../components/admin/BlogEditorModal';
import BlogTemplateRenderer from '../../components/blog/BlogTemplateRenderer';
import ApiErrorState from '../../components/common/ApiErrorState';
import TableRowsSkeleton from '../../components/shimmer/TableRowsSkeleton';

const BlogsManagement: React.FC = () => {
    const { showConfirmation } = useConfirmationContext();
    const [blogs, setBlogs] = useState<IBlogPost[]>([]);
    const [counts, setCounts] = useState<{ total: number; published: number; draft: number }>({
        total: 0,
        published: 0,
        draft: 0,
    });
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [search, setSearch] = useState<string>('');
    const [debouncedSearch, setDebouncedSearch] = useState<string>('');
    const [templateFilter, setTemplateFilter] = useState<string>('');
    const [statusFilter, setStatusFilter] = useState<string>('');
    const [page, setPage] = useState<number>(1);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [totalCount, setTotalCount] = useState<number>(0);

    const [editorOpen, setEditorOpen] = useState<boolean>(false);
    const [editingBlog, setEditingBlog] = useState<IBlogPost | null>(null);
    const [previewBlog, setPreviewBlog] = useState<IBlogPost | null>(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search);
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    const fetchBlogs = useCallback(async () => {
        setIsLoading(true);
        setLoadError(null);
        try {
            const res = await getAdminBlogsApi({
                page,
                limit: 8,
                search: debouncedSearch || undefined,
                template: templateFilter || undefined,
                status: statusFilter || undefined,
            });
            if (res.data) {
                setBlogs(res.data.blogs ?? []);
                setTotalPages(Math.max(res.data.numberOfPages || 1, 1));
                setTotalCount(res.data.totalCount ?? 0);
                if (res.data.counts) {
                    setCounts(res.data.counts);
                }
            }
        } catch (error: unknown) {
            setLoadError((error as Error).message || 'Failed to load blog posts');
            setBlogs([]);
        } finally {
            setIsLoading(false);
        }
    }, [page, debouncedSearch, templateFilter, statusFilter]);

    useEffect(() => {
        void fetchBlogs();
    }, [fetchBlogs]);

    const handleTogglePublish = async (blog: IBlogPost): Promise<void> => {
        const nextStatus = blog.status === 'published' ? 'draft' : 'published';
        const formData = new FormData();
        formData.append('status', nextStatus);
        try {
            const res = await updateBlogApi(blog._id, formData);
            hotToastMessage(res.message || `Blog marked as ${nextStatus}`, 'success');
            await fetchBlogs();
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to update status', 'error');
        }
    };

    const handleDeleteBlog = (blog: IBlogPost): void => {
        showConfirmation({
            title: `Delete "${blog.title}"?`,
            description: 'This blog post will be permanently removed.',
            okayText: 'Delete',
            closeText: 'Cancel',
            tone: 'danger',
            onAgree: async () => {
                try {
                    const res = await deleteBlogApi(blog._id);
                    hotToastMessage(res.message || 'Blog post deleted', 'success');
                    await fetchBlogs();
                } catch (error: unknown) {
                    hotToastMessage((error as Error).message || 'Failed to delete blog', 'error');
                }
            },
        });
    };

    return (
        <div className="space-y-5">
            {/* Header & KPI Pills */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div>
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-bold text-slate-900">Blog Studio &amp; Templates</h2>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                            {counts.total} Total
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {counts.published} Published
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                            {counts.draft} Drafts
                        </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                        Author articles with the rich text editor and choose from multiple templates for
                        announcements, recipes, and stories.
                    </p>
                </div>

                <Button
                    variant="contained"
                    startIcon={<AddOutlinedIcon />}
                    onClick={() => {
                        setEditingBlog(null);
                        setEditorOpen(true);
                    }}
                    sx={{
                        backgroundColor: '#4f46e5',
                        '&:hover': { backgroundColor: '#4338ca' },
                        textTransform: 'none',
                        fontWeight: 600,
                        borderRadius: '12px',
                        px: 2.5,
                        py: 1,
                        boxShadow: '0 6px 18px rgba(79, 70, 229, 0.25)',
                    }}
                >
                    Write New Blog
                </Button>
            </div>

            {/* Filter Bar */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <TextField
                    size="small"
                    placeholder="Search title, category, tags..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="flex-1"
                    slotProps={{
                        input: {
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon fontSize="small" className="text-slate-400" />
                                </InputAdornment>
                            ),
                        },
                    }}
                />

                <div className="flex flex-wrap items-center gap-3">
                    <FormControl size="small" sx={{ minWidth: 180 }}>
                        <InputLabel id="blog-template-filter">Template</InputLabel>
                        <Select
                            labelId="blog-template-filter"
                            value={templateFilter}
                            label="Template"
                            onChange={(e) => {
                                setTemplateFilter(e.target.value);
                                setPage(1);
                            }}
                        >
                            <MenuItem value="">All Templates</MenuItem>
                            {BLOG_TEMPLATE_CONFIGS.map((tpl) => (
                                <MenuItem key={tpl.key} value={tpl.key}>
                                    {tpl.name}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>

                    <FormControl size="small" sx={{ minWidth: 140 }}>
                        <InputLabel id="blog-status-filter">Status</InputLabel>
                        <Select
                            labelId="blog-status-filter"
                            value={statusFilter}
                            label="Status"
                            onChange={(e) => {
                                setStatusFilter(e.target.value);
                                setPage(1);
                            }}
                        >
                            <MenuItem value="">All Statuses</MenuItem>
                            <MenuItem value="published">Published</MenuItem>
                            <MenuItem value="draft">Drafts</MenuItem>
                        </Select>
                    </FormControl>
                </div>
            </div>

            {/* Blog List Table */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
                {isLoading ? (
                    <TableRowsSkeleton rows={5} columns={5} />
                ) : loadError ? (
                    <ApiErrorState message={loadError} onRetry={fetchBlogs} className="p-12" />
                ) : blogs.length === 0 ? (
                    <div className="p-12 text-center space-y-2.5">
                        <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                            <ArticleOutlinedIcon />
                        </div>
                        <p className="text-sm font-semibold text-slate-800">No blog posts yet</p>
                        <p className="text-xs text-slate-500">
                            Click &ldquo;Write New Blog&rdquo; to pick a template and publish your first post.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    <th className="py-3.5 px-5">Post</th>
                                    <th className="py-3.5 px-4">Template</th>
                                    <th className="py-3.5 px-4">Category &amp; Read Time</th>
                                    <th className="py-3.5 px-4">Status</th>
                                    <th className="py-3.5 px-5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-sm">
                                {blogs.map((blog) => {
                                    const tplConfig = getBlogTemplateConfig(blog.template);
                                    return (
                                        <tr key={blog._id} className="hover:bg-slate-50/70 transition-colors">
                                            <td className="py-4 px-5 max-w-md">
                                                <div className="flex items-center gap-3">
                                                    {blog.coverImageUrl ? (
                                                        <img
                                                            src={blog.coverImageUrl}
                                                            alt={blog.title}
                                                            className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-200"
                                                        />
                                                    ) : (
                                                        <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                                                            <ArticleOutlinedIcon fontSize="small" />
                                                        </div>
                                                    )}
                                                    <div className="min-w-0">
                                                        <p className="font-bold text-slate-900 truncate">
                                                            {blog.title}
                                                        </p>
                                                        <p className="text-xs text-slate-500 truncate mt-0.5">
                                                            {blog.excerpt}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="py-4 px-4">
                                                <Chip
                                                    size="small"
                                                    label={tplConfig.name}
                                                    color="primary"
                                                    variant="outlined"
                                                />
                                            </td>

                                            <td className="py-4 px-4">
                                                <p className="text-xs font-semibold text-slate-800">
                                                    {blog.category}
                                                </p>
                                                <p className="text-[11px] text-slate-500">
                                                    {blog.readingTimeMinutes} min read
                                                </p>
                                            </td>

                                            <td className="py-4 px-4">
                                                <button
                                                    type="button"
                                                    onClick={() => void handleTogglePublish(blog)}
                                                    title="Click to toggle publish status"
                                                >
                                                    <Chip
                                                        size="small"
                                                        label={
                                                            blog.status === 'published'
                                                                ? 'Published'
                                                                : 'Draft'
                                                        }
                                                        color={
                                                            blog.status === 'published'
                                                                ? 'success'
                                                                : 'default'
                                                        }
                                                        variant="outlined"
                                                    />
                                                </button>
                                            </td>

                                            <td className="py-4 px-5 text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <Tooltip title="Preview in template">
                                                        <IconButton
                                                            size="small"
                                                            onClick={() => setPreviewBlog(blog)}
                                                            sx={{
                                                                color: '#4338ca',
                                                                border: '1px solid #e2e8f0',
                                                                borderRadius: '10px',
                                                            }}
                                                        >
                                                            <VisibilityOutlinedIcon sx={{ fontSize: 17 }} />
                                                        </IconButton>
                                                    </Tooltip>
                                                    <Tooltip title="Edit blog">
                                                        <IconButton
                                                            size="small"
                                                            onClick={() => {
                                                                setEditingBlog(blog);
                                                                setEditorOpen(true);
                                                            }}
                                                            sx={{
                                                                color: '#475569',
                                                                border: '1px solid #e2e8f0',
                                                                borderRadius: '10px',
                                                            }}
                                                        >
                                                            <EditOutlinedIcon sx={{ fontSize: 17 }} />
                                                        </IconButton>
                                                    </Tooltip>
                                                    <Tooltip title="Delete blog">
                                                        <IconButton
                                                            size="small"
                                                            onClick={() => handleDeleteBlog(blog)}
                                                            sx={{
                                                                color: '#e11d48',
                                                                border: '1px solid #fecdd3',
                                                                borderRadius: '10px',
                                                            }}
                                                        >
                                                            <DeleteOutlineOutlinedIcon
                                                                sx={{ fontSize: 17 }}
                                                            />
                                                        </IconButton>
                                                    </Tooltip>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-slate-500">
                        Showing <span className="font-semibold text-slate-800">{blogs.length}</span> of{' '}
                        <span className="font-semibold text-slate-800">{totalCount}</span> posts
                    </p>
                    <Pagination
                        shape="rounded"
                        color="primary"
                        count={totalPages}
                        page={page}
                        onChange={(_e, nextPage) => setPage(nextPage)}
                    />
                </div>
            </div>

            <BlogEditorModal
                open={editorOpen}
                editingBlog={editingBlog}
                onClose={() => setEditorOpen(false)}
                onSuccess={fetchBlogs}
            />

            <Dialog
                open={Boolean(previewBlog)}
                onClose={() => setPreviewBlog(null)}
                fullWidth
                maxWidth="lg"
                PaperProps={{ sx: { borderRadius: '20px' } }}
            >
                <DialogTitle sx={{ fontWeight: 700 }}>Template Preview</DialogTitle>
                <DialogContent
                    dividers
                    sx={{
                        backgroundColor: (theme) => (theme.palette.mode === 'dark' ? '#0b1120' : '#f8fafc'),
                        p: 3,
                    }}
                >
                    {previewBlog && <BlogTemplateRenderer post={previewBlog} />}
                </DialogContent>
                <DialogActions sx={{ px: 3, py: 1.5 }}>
                    <Button onClick={() => setPreviewBlog(null)} sx={{ textTransform: 'none' }}>
                        Close
                    </Button>
                </DialogActions>
            </Dialog>
        </div>
    );
};

export default BlogsManagement;
