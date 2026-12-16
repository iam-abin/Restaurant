import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import {
    FormControl,
    InputAdornment,
    InputLabel,
    MenuItem,
    Pagination,
    Select,
    TextField,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined';
import { getPublishedBlogsApi } from '../../api/apiMethods/blog';
import { getPublicPlatformFeaturesApi } from '../../api/apiMethods/featureSettings';
import { IBlogPost } from '../../types';
import { BLOG_TEMPLATE_CONFIGS, getBlogTemplateConfig } from '../../components/blog/blogTemplates';
import ApiErrorState from '../../components/common/ApiErrorState';

const BlogsList: React.FC = () => {
    const [blogs, setBlogs] = useState<IBlogPost[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [search, setSearch] = useState<string>('');
    const [debouncedSearch, setDebouncedSearch] = useState<string>('');
    const [templateFilter, setTemplateFilter] = useState<string>('');
    const [page, setPage] = useState<number>(1);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [blogsEnabled, setBlogsEnabled] = useState<boolean>(true);

    useEffect(() => {
        let mounted = true;
        void getPublicPlatformFeaturesApi()
            .then((res) => {
                if (mounted && res.data) {
                    setBlogsEnabled(res.data.blogsEnabled);
                }
            })
            .catch(() => undefined);
        return () => {
            mounted = false;
        };
    }, []);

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
            const res = await getPublishedBlogsApi({
                page,
                limit: 9,
                search: debouncedSearch || undefined,
                template: templateFilter || undefined,
            });
            if (res.data) {
                setBlogs(res.data.blogs ?? []);
                setTotalPages(Math.max(res.data.numberOfPages || 1, 1));
            }
        } catch (error: unknown) {
            setLoadError((error as Error).message || 'Unable to load blog posts right now.');
            setBlogs([]);
        } finally {
            setIsLoading(false);
        }
    }, [page, debouncedSearch, templateFilter]);

    useEffect(() => {
        void fetchBlogs();
    }, [fetchBlogs]);

    if (!blogsEnabled) {
        return (
            <div className="max-w-3xl mx-auto px-4 py-16">
                <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3 shadow-sm">
                    <ArticleOutlinedIcon className="text-slate-400" sx={{ fontSize: 44 }} />
                    <h2 className="text-xl font-bold text-slate-900">Blogs Are Temporarily Unavailable</h2>
                    <p className="text-sm text-slate-500">
                        Public blog stories have been paused by the platform administrator.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
            <div className="rounded-3xl bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-900 text-white p-7 sm:p-10 shadow-sm border border-slate-800 space-y-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30">
                    <ArticleOutlinedIcon sx={{ fontSize: 15 }} />
                    Restro Journal
                </span>
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
                    Stories, Recipes &amp; Announcements
                </h1>
                <p className="text-sm text-slate-300 max-w-2xl">
                    Explore behind-the-scenes culinary craft, seasonal menu drops, and updates from our
                    kitchens.
                </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <TextField
                    size="small"
                    placeholder="Search articles..."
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
                <FormControl size="small" sx={{ minWidth: 190 }}>
                    <InputLabel id="public-blog-template-filter">Format</InputLabel>
                    <Select
                        labelId="public-blog-template-filter"
                        value={templateFilter}
                        label="Format"
                        onChange={(e) => {
                            setTemplateFilter(e.target.value);
                            setPage(1);
                        }}
                    >
                        <MenuItem value="">All Formats</MenuItem>
                        {BLOG_TEMPLATE_CONFIGS.map((tpl) => (
                            <MenuItem key={tpl.key} value={tpl.key}>
                                {tpl.name}
                            </MenuItem>
                        ))}
                    </Select>
                </FormControl>
            </div>

            {isLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {Array.from({ length: 6 }).map((_, idx) => (
                        <div
                            key={idx}
                            className="h-72 rounded-2xl bg-slate-200/70 animate-pulse border border-slate-200"
                        />
                    ))}
                </div>
            ) : loadError ? (
                <ApiErrorState message={loadError} onRetry={fetchBlogs} className="py-12" />
            ) : blogs.length === 0 ? (
                <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-2">
                    <ArticleOutlinedIcon className="text-slate-300" sx={{ fontSize: 44 }} />
                    <p className="text-base font-bold text-slate-800">No published stories yet</p>
                    <p className="text-xs text-slate-500">
                        Check back soon for new recipes, launches, and kitchen updates.
                    </p>
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {blogs.map((post) => {
                            const tpl = getBlogTemplateConfig(post.template);
                            return (
                                <Link
                                    key={post._id}
                                    to={`/blogs/${post.slug}`}
                                    className="group bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-md hover:border-indigo-300 transition-all overflow-hidden flex flex-col"
                                >
                                    {post.coverImageUrl ? (
                                        <img
                                            src={post.coverImageUrl}
                                            alt={post.title}
                                            className="w-full h-44 object-cover"
                                        />
                                    ) : (
                                        <div className="w-full h-36 bg-gradient-to-br from-slate-900 to-indigo-900 flex items-center justify-center text-amber-300">
                                            <ArticleOutlinedIcon sx={{ fontSize: 40 }} />
                                        </div>
                                    )}
                                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between gap-2 text-[11px]">
                                                <span className="px-2.5 py-0.5 rounded-full font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                                    {post.category}
                                                </span>
                                                <span className="text-slate-400 font-medium">
                                                    {tpl.badge}
                                                </span>
                                            </div>
                                            <h2 className="text-lg font-extrabold text-slate-900 group-hover:text-indigo-700 transition-colors line-clamp-2">
                                                {post.title}
                                            </h2>
                                            <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                                                {post.excerpt}
                                            </p>
                                        </div>

                                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                                            <span className="inline-flex items-center gap-1">
                                                <AccessTimeOutlinedIcon sx={{ fontSize: 14 }} />
                                                {post.readingTimeMinutes} min read
                                            </span>
                                            <span className="inline-flex items-center gap-1 font-bold text-indigo-600">
                                                Read <ArrowForwardIcon sx={{ fontSize: 14 }} />
                                            </span>
                                        </div>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>

                    {totalPages > 1 && (
                        <div className="flex justify-center pt-2">
                            <Pagination
                                shape="rounded"
                                color="primary"
                                count={totalPages}
                                page={page}
                                onChange={(_e, nextPage) => setPage(nextPage)}
                            />
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

export default BlogsList;
