import React from 'react';
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import RestaurantMenuOutlinedIcon from '@mui/icons-material/RestaurantMenuOutlined';
import CampaignOutlinedIcon from '@mui/icons-material/CampaignOutlined';
import FormatQuoteIcon from '@mui/icons-material/FormatQuote';
import { BlogTemplate } from '../../types';
import { sanitizeBlogHtml } from './blogTemplates';

export interface IBlogRenderData {
    title: string;
    excerpt: string;
    content: string;
    template: BlogTemplate;
    category?: string;
    tags?: string[];
    coverImageUrl?: string;
    highlightText?: string;
    authorName?: string;
    readingTimeMinutes?: number;
    publishedAt?: string | null;
}

const PROSE_CLASSES =
    'text-slate-700 leading-relaxed text-[15px] [&_h2]:text-2xl [&_h2]:font-extrabold [&_h2]:text-slate-900 [&_h2]:mt-6 [&_h2]:mb-3 [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-slate-900 [&_h3]:mt-5 [&_h3]:mb-2 [&_p]:mb-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-4 [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-4 [&_ol]:space-y-1 [&_blockquote]:border-l-4 [&_blockquote]:border-indigo-500 [&_blockquote]:bg-indigo-50/50 [&_blockquote]:px-4 [&_blockquote]:py-2.5 [&_blockquote]:my-4 [&_blockquote]:rounded-r-xl [&_blockquote]:italic [&_blockquote]:text-slate-700 [&_a]:text-indigo-600 [&_a]:font-semibold [&_a]:underline [&_hr]:my-6 [&_hr]:border-slate-200';

const formatDisplayDate = (date?: string | null): string => {
    if (!date) return 'Draft Preview';
    const parsed = new Date(date);
    if (Number.isNaN(parsed.getTime())) return 'Recent';
    return parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const BlogTemplateRenderer: React.FC<{ post: IBlogRenderData }> = ({ post }) => {
    const safeHtml = sanitizeBlogHtml(post.content);
    const readMinutes = post.readingTimeMinutes || 1;
    const category = post.category || 'Stories';
    const author = post.authorName || 'Super Admin';
    const tags = post.tags ?? [];

    const metaStrip = (
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1 font-medium">
                <PersonOutlineOutlinedIcon sx={{ fontSize: 15 }} />
                {author}
            </span>
            <span>•</span>
            <span>{formatDisplayDate(post.publishedAt)}</span>
            <span>•</span>
            <span className="inline-flex items-center gap-1 font-medium">
                <AccessTimeOutlinedIcon sx={{ fontSize: 15 }} />
                {readMinutes} min read
            </span>
        </div>
    );

    const tagsFooter = tags.length > 0 && (
        <div className="pt-5 border-t border-slate-200 flex flex-wrap gap-2">
            {tags.map((tag) => (
                <span
                    key={tag}
                    className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700"
                >
                    #{tag}
                </span>
            ))}
        </div>
    );

    if (post.template === 'recipe_spotlight') {
        return (
            <article className="bg-white rounded-3xl border border-amber-200/80 shadow-sm overflow-hidden">
                <div className="grid grid-cols-1 lg:grid-cols-12 bg-gradient-to-br from-amber-50 via-orange-50/60 to-white border-b border-amber-200/70">
                    <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-4">
                        <span className="inline-flex items-center gap-1.5 w-fit px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                            <RestaurantMenuOutlinedIcon sx={{ fontSize: 14 }} />
                            {category}
                        </span>
                        <h1 className="text-2xl sm:text-4xl font-black text-slate-900 leading-tight">
                            {post.title || 'Untitled Recipe Spotlight'}
                        </h1>
                        <p className="text-sm sm:text-base text-slate-600">{post.excerpt}</p>
                        {metaStrip}
                        {post.highlightText && (
                            <div className="rounded-2xl bg-white/90 border border-amber-200 px-4 py-3 text-xs font-semibold text-amber-900">
                                {post.highlightText}
                            </div>
                        )}
                    </div>
                    {post.coverImageUrl && (
                        <div className="lg:col-span-5 min-h-[240px]">
                            <img
                                src={post.coverImageUrl}
                                alt={post.title}
                                className="w-full h-full max-h-[360px] object-cover"
                            />
                        </div>
                    )}
                </div>
                <div className="p-6 sm:p-10 max-w-3xl mx-auto space-y-6">
                    <div className={PROSE_CLASSES} dangerouslySetInnerHTML={{ __html: safeHtml }} />
                    {tagsFooter}
                </div>
            </article>
        );
    }

    if (post.template === 'announcement') {
        return (
            <article className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-900 text-white p-7 sm:p-10 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-400 text-slate-950">
                            <CampaignOutlinedIcon sx={{ fontSize: 15 }} />
                            {category}
                        </span>
                        <span className="text-xs text-slate-300">
                            {formatDisplayDate(post.publishedAt)} • {readMinutes} min read
                        </span>
                    </div>
                    <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
                        {post.title || 'Untitled Announcement'}
                    </h1>
                    <p className="text-sm sm:text-base text-slate-300 max-w-3xl">{post.excerpt}</p>
                    {post.highlightText && (
                        <div className="rounded-2xl bg-indigo-500/20 border border-indigo-400/40 px-4 py-3 text-xs sm:text-sm font-semibold text-indigo-100">
                            {post.highlightText}
                        </div>
                    )}
                </div>

                {post.coverImageUrl && (
                    <img
                        src={post.coverImageUrl}
                        alt={post.title}
                        className="w-full max-h-[380px] object-cover border-b border-slate-200"
                    />
                )}

                <div className="p-6 sm:p-10 max-w-3xl mx-auto space-y-6">
                    <div className={PROSE_CLASSES} dangerouslySetInnerHTML={{ __html: safeHtml }} />
                    {tagsFooter}
                </div>
            </article>
        );
    }

    if (post.template === 'minimal_digest') {
        return (
            <article className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-10 max-w-3xl mx-auto space-y-6">
                <div className="border-l-4 border-indigo-600 pl-4 space-y-2.5">
                    <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">
                        {category}
                    </span>
                    <h1 className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight">
                        {post.title || 'Untitled Journal Note'}
                    </h1>
                    <p className="text-sm text-slate-600">{post.excerpt}</p>
                    {metaStrip}
                </div>

                {post.coverImageUrl && (
                    <img
                        src={post.coverImageUrl}
                        alt={post.title}
                        className="w-full max-h-[320px] object-cover rounded-2xl border border-slate-200"
                    />
                )}

                {post.highlightText && (
                    <div className="rounded-2xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs font-semibold text-slate-700">
                        {post.highlightText}
                    </div>
                )}

                <div className={PROSE_CLASSES} dangerouslySetInnerHTML={{ __html: safeHtml }} />
                {tagsFooter}
            </article>
        );
    }

    // Default: 'editorial'
    return (
        <article className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            {post.coverImageUrl && (
                <img
                    src={post.coverImageUrl}
                    alt={post.title}
                    className="w-full h-64 sm:h-80 object-cover border-b border-slate-200"
                />
            )}
            <div className="p-6 sm:p-10 max-w-3xl mx-auto space-y-6">
                <div className="space-y-3">
                    <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {category}
                    </span>
                    <h1 className="text-2xl sm:text-4xl font-black text-slate-900 leading-tight">
                        {post.title || 'Untitled Editorial Post'}
                    </h1>
                    <p className="text-base text-slate-600">{post.excerpt}</p>
                    {metaStrip}
                </div>

                {post.highlightText && (
                    <blockquote className="rounded-2xl bg-indigo-50/60 border-l-4 border-indigo-500 p-4 flex items-start gap-2.5 text-sm italic text-slate-800">
                        <FormatQuoteIcon className="text-indigo-500 shrink-0" fontSize="small" />
                        <span>{post.highlightText}</span>
                    </blockquote>
                )}

                <div className={PROSE_CLASSES} dangerouslySetInnerHTML={{ __html: safeHtml }} />
                {tagsFooter}
            </div>
        </article>
    );
};

export default BlogTemplateRenderer;
