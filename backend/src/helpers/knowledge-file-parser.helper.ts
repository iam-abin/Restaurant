import path from 'path';
import { parse as parseCsv } from 'csv-parse/sync';
import mammoth from 'mammoth';
import pdfParse from 'pdf-parse';
import WordExtractor from 'word-extractor';
import { SUPPORTED_KB_FILE_EXTENSIONS } from '../constants';
import { BadRequestError } from '../errors';
import {
    KB_CONTENT_MAX_LENGTH,
    KB_CONTENT_MIN_LENGTH,
    KB_TITLE_MAX_LENGTH,
} from '../validations/validation-limits';

export interface ParsedKnowledgeFileResult {
    suggestedTitle: string;
    content: string;
    fileType: string;
    characterCount: number;
    truncated: boolean;
}

// Step 1: Convert CSV rows into readable key-value lines so RAG search understands columns + values.
const formatCsvText = (rawCsv: string): string => {
    const records = parseCsv(rawCsv, {
        skip_empty_lines: true,
        trim: true,
        relax_column_count: true,
    }) as string[][];

    if (records.length === 0) return '';
    if (records.length === 1) return records[0].filter(Boolean).join(', ');

    const headers = records[0].map((h, idx) => h || `Column ${idx + 1}`);
    return records
        .slice(1)
        .map((row, rowIdx) => {
            const pairs = row
                .map((cell, colIdx) => (cell ? `${headers[colIdx] || `Column ${colIdx + 1}`}: ${cell}` : ''))
                .filter(Boolean);
            return pairs.length > 0 ? `Row ${rowIdx + 1} - ${pairs.join(' | ')}` : '';
        })
        .filter(Boolean)
        .join('\n');
};

// Step 2: Extract raw text from the uploaded buffer based on file extension.
const extractTextByExtension = async (buffer: Buffer, extension: string): Promise<string> => {
    if (extension === '.pdf') {
        const parsed = await pdfParse(buffer);
        return parsed.text ?? '';
    }

    if (extension === '.docx') {
        const parsed = await mammoth.extractRawText({ buffer });
        return parsed.value ?? '';
    }

    if (extension === '.doc') {
        const extractor = new WordExtractor();
        const doc = await extractor.extract(buffer);
        return doc.getBody() ?? '';
    }

    const utf8Text = buffer.toString('utf8').replace(/^\uFEFF/, '');
    if (extension === '.csv') {
        return formatCsvText(utf8Text);
    }

    return utf8Text;
};

// Parse uploaded .pdf, .txt, .md, .doc, .docx, or .csv files into clean text ready for RAG indexing.
export const parseKnowledgeFile = async (
    buffer: Buffer,
    originalName: string,
): Promise<ParsedKnowledgeFileResult> => {
    if (!buffer || buffer.length === 0) {
        throw new BadRequestError('Uploaded file is empty');
    }

    const extension = path.extname(originalName).toLowerCase();
    if (!(SUPPORTED_KB_FILE_EXTENSIONS as readonly string[]).includes(extension)) {
        throw new BadRequestError(
            `Unsupported file format (${extension || 'unknown'}). Allowed: ${SUPPORTED_KB_FILE_EXTENSIONS.join(', ')}`,
        );
    }

    let extracted = '';
    try {
        extracted = await extractTextByExtension(buffer, extension);
    } catch {
        throw new BadRequestError(`Could not read content from ${originalName}. Verify the file is valid.`);
    }

    // Normalize line breaks and excessive blank space while preserving paragraph structure.
    const normalized = extracted
        .replace(/\r\n?/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    if (normalized.length < KB_CONTENT_MIN_LENGTH) {
        throw new BadRequestError(
            `Could not extract enough readable text (minimum ${KB_CONTENT_MIN_LENGTH} characters required)`,
        );
    }

    const truncated = normalized.length > KB_CONTENT_MAX_LENGTH;
    const content = truncated ? normalized.slice(0, KB_CONTENT_MAX_LENGTH) : normalized;
    const suggestedTitle = path
        .basename(originalName, extension)
        .replace(/[_-]+/g, ' ')
        .trim()
        .slice(0, KB_TITLE_MAX_LENGTH);

    return {
        suggestedTitle: suggestedTitle || 'Uploaded Document',
        content,
        fileType: extension.replace('.', ''),
        characterCount: content.length,
        truncated,
    };
};
