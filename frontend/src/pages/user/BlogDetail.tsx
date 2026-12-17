import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { CircularProgress } from '@mui/material';
import { getPublishedBlogBySlugApi } from '../../api/apiMethods/blog';
import { IBlogPost } from '../../types';
import BlogTemplateRenderer from '../../components/blog/BlogTemplateRenderer';
import ApiErrorState from '../../components/common/ApiErrorState';

const BlogDetail: React.FC = () => {
    const { slug } = useParams();
    const [post, setPost] = useState<IBlogPost | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!slug) return;
        let mounted = true;
        (async () => {
            setIsLoading(true);
            setError(null);
            try {
                const res = await getPublishedBlogBySlugApi(slug);
                if (mounted) {
                    setPost(res.data ?? null);
                }
            } catch (err: unknown) {
                if (mounted) {
                    setError((err as Error).message || 'Blog post not found');
                }
            } finally {
                if (mounted) setIsLoading(false);
            }
        })();
        return () => {
            mounted = false;
        };
    }, [slug]);

    return (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
            <Link
                to="/blogs"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-indigo-600 transition-colors"
            >
                <ArrowBackIcon sx={{ fontSize: 16 }} />
                Back to All Stories
            </Link>

            {isLoading ? (
                <div className="py-20 flex justify-center">
                    <CircularProgress />
                </div>
            ) : error || !post ? (
                <ApiErrorState message={error || 'Blog post not found'} className="py-12" />
            ) : (
                <BlogTemplateRenderer post={post} />
            )}
        </div>
    );
};

export default BlogDetail;
