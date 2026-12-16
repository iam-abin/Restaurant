import React, { useEffect, useMemo, useRef } from 'react';
import FormatBoldIcon from '@mui/icons-material/FormatBold';
import FormatItalicIcon from '@mui/icons-material/FormatItalic';
import FormatUnderlinedIcon from '@mui/icons-material/FormatUnderlined';
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted';
import FormatListNumberedIcon from '@mui/icons-material/FormatListNumbered';
import FormatQuoteIcon from '@mui/icons-material/FormatQuote';
import InsertLinkIcon from '@mui/icons-material/InsertLink';
import HorizontalRuleIcon from '@mui/icons-material/HorizontalRule';
import FormatClearIcon from '@mui/icons-material/FormatClear';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import { Tooltip } from '@mui/material';
import { stripHtmlText } from './blogTemplates';

interface IRichTextEditorProps {
    value: string;
    onChange: (nextHtml: string) => void;
    onInsertTemplateStarter?: () => void;
    placeholder?: string;
    error?: string;
}

const RichTextEditor: React.FC<IRichTextEditorProps> = ({
    value,
    onChange,
    onInsertTemplateStarter,
    placeholder = 'Write your blog story here...',
    error,
}) => {
    const editorRef = useRef<HTMLDivElement | null>(null);
    const isInternalChangeRef = useRef<boolean>(false);

    useEffect(() => {
        const el = editorRef.current;
        if (!el) return;
        if (isInternalChangeRef.current) {
            isInternalChangeRef.current = false;
            return;
        }
        if (el.innerHTML !== value) {
            el.innerHTML = value || '';
        }
    }, [value]);

    const emitChange = (): void => {
        const el = editorRef.current;
        if (!el) return;
        isInternalChangeRef.current = true;
        onChange(el.innerHTML);
    };

    const runCommand = (command: string, commandValue?: string): void => {
        const el = editorRef.current;
        if (!el) return;
        el.focus();
        document.execCommand(command, false, commandValue);
        emitChange();
    };

    const handleInsertLink = (): void => {
        const url = window.prompt('Enter URL (https://...)');
        if (!url) return;
        const trimmed = url.trim();
        if (!/^https?:\/\//i.test(trimmed)) return;
        runCommand('createLink', trimmed);
    };

    const stats = useMemo(() => {
        const text = stripHtmlText(value);
        const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
        const minutes = Math.max(1, Math.ceil(words / 200));
        return { words, minutes };
    }, [value]);

    const toolbarBtnClass =
        'px-2 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 transition-colors inline-flex items-center justify-center';

    return (
        <div
            className={`rounded-2xl border bg-white overflow-hidden transition-colors ${
                error ? 'border-rose-400' : 'border-slate-300 focus-within:border-indigo-500'
            }`}
        >
            {/* Formatting Toolbar */}
            <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                    <Tooltip title="Heading 2">
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => runCommand('formatBlock', '<h2>')}
                            className={toolbarBtnClass}
                        >
                            H2
                        </button>
                    </Tooltip>
                    <Tooltip title="Heading 3">
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => runCommand('formatBlock', '<h3>')}
                            className={toolbarBtnClass}
                        >
                            H3
                        </button>
                    </Tooltip>
                    <Tooltip title="Paragraph">
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => runCommand('formatBlock', '<p>')}
                            className={toolbarBtnClass}
                        >
                            P
                        </button>
                    </Tooltip>

                    <span className="h-4 w-px bg-slate-300 mx-1" />

                    <Tooltip title="Bold">
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => runCommand('bold')}
                            className={toolbarBtnClass}
                            aria-label="Bold"
                        >
                            <FormatBoldIcon sx={{ fontSize: 17 }} />
                        </button>
                    </Tooltip>
                    <Tooltip title="Italic">
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => runCommand('italic')}
                            className={toolbarBtnClass}
                            aria-label="Italic"
                        >
                            <FormatItalicIcon sx={{ fontSize: 17 }} />
                        </button>
                    </Tooltip>
                    <Tooltip title="Underline">
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => runCommand('underline')}
                            className={toolbarBtnClass}
                            aria-label="Underline"
                        >
                            <FormatUnderlinedIcon sx={{ fontSize: 17 }} />
                        </button>
                    </Tooltip>

                    <span className="h-4 w-px bg-slate-300 mx-1" />

                    <Tooltip title="Bulleted List">
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => runCommand('insertUnorderedList')}
                            className={toolbarBtnClass}
                            aria-label="Bulleted list"
                        >
                            <FormatListBulletedIcon sx={{ fontSize: 17 }} />
                        </button>
                    </Tooltip>
                    <Tooltip title="Numbered List">
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => runCommand('insertOrderedList')}
                            className={toolbarBtnClass}
                            aria-label="Numbered list"
                        >
                            <FormatListNumberedIcon sx={{ fontSize: 17 }} />
                        </button>
                    </Tooltip>
                    <Tooltip title="Quote">
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => runCommand('formatBlock', '<blockquote>')}
                            className={toolbarBtnClass}
                            aria-label="Blockquote"
                        >
                            <FormatQuoteIcon sx={{ fontSize: 17 }} />
                        </button>
                    </Tooltip>

                    <span className="h-4 w-px bg-slate-300 mx-1" />

                    <Tooltip title="Insert Link">
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={handleInsertLink}
                            className={toolbarBtnClass}
                            aria-label="Insert link"
                        >
                            <InsertLinkIcon sx={{ fontSize: 17 }} />
                        </button>
                    </Tooltip>
                    <Tooltip title="Divider Line">
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => runCommand('insertHorizontalRule')}
                            className={toolbarBtnClass}
                            aria-label="Horizontal rule"
                        >
                            <HorizontalRuleIcon sx={{ fontSize: 17 }} />
                        </button>
                    </Tooltip>
                    <Tooltip title="Clear Formatting">
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => runCommand('removeFormat')}
                            className={toolbarBtnClass}
                            aria-label="Clear formatting"
                        >
                            <FormatClearIcon sx={{ fontSize: 17 }} />
                        </button>
                    </Tooltip>
                </div>

                {onInsertTemplateStarter && (
                    <button
                        type="button"
                        onClick={onInsertTemplateStarter}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-colors"
                    >
                        <AutoAwesomeOutlinedIcon sx={{ fontSize: 14 }} />
                        Load Template Starter
                    </button>
                )}
            </div>

            {/* Editable Surface */}
            <div className="relative">
                {stats.words === 0 && (
                    <span className="pointer-events-none absolute top-4 left-4 text-sm text-slate-400">
                        {placeholder}
                    </span>
                )}
                <div
                    ref={editorRef}
                    contentEditable
                    suppressContentEditableWarning
                    onInput={emitChange}
                    className="min-h-[260px] max-h-[420px] overflow-y-auto p-4 text-sm text-slate-800 leading-relaxed focus:outline-none [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-slate-900 [&_h2]:mt-4 [&_h2]:mb-2 [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-slate-800 [&_h3]:mt-3 [&_h3]:mb-1.5 [&_p]:mb-2.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:mb-3 [&_blockquote]:border-l-4 [&_blockquote]:border-indigo-400 [&_blockquote]:pl-3.5 [&_blockquote]:py-1 [&_blockquote]:my-3 [&_blockquote]:italic [&_blockquote]:text-slate-600 [&_a]:text-indigo-600 [&_a]:underline [&_hr]:my-4 [&_hr]:border-slate-200"
                />
            </div>

            {/* Footer */}
            <div className="px-4 py-2 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span>
                    {error ? <span className="text-rose-600 font-medium">{error}</span> : 'Rich text ready'}
                </span>
                <span className="font-medium tabular-nums">
                    {stats.words} {stats.words === 1 ? 'word' : 'words'} • ~{stats.minutes} min read
                </span>
            </div>
        </div>
    );
};

export default RichTextEditor;
