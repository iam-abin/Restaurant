import { BadRequestError } from '../../src/errors';
import { parseKnowledgeFile } from '../../src/helpers/knowledge-file-parser.helper';

const mockPdfParse = jest.fn();
const mockMammothExtract = jest.fn();
const mockWordExtract = jest.fn();

jest.mock(
    'pdf-parse',
    () =>
        (...args: unknown[]) =>
            mockPdfParse(...args),
);
jest.mock('mammoth', () => ({
    extractRawText: (...args: unknown[]) => mockMammothExtract(...args),
}));
jest.mock('word-extractor', () =>
    jest.fn().mockImplementation(() => ({
        extract: (...args: unknown[]) => mockWordExtract(...args),
    })),
);

describe('knowledge-file-parser.helper', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('parses .txt and .md files cleanly', async () => {
        const txtResult = await parseKnowledgeFile(
            Buffer.from('Stripe payments accept credit cards.\r\n\r\n\r\nCash is collected at counter.'),
            'payment_guide.txt',
        );
        expect(txtResult.fileType).toBe('txt');
        expect(txtResult.suggestedTitle).toBe('payment guide');
        expect(txtResult.content).toBe(
            'Stripe payments accept credit cards.\n\nCash is collected at counter.',
        );

        const mdResult = await parseKnowledgeFile(
            Buffer.from('# Delivery FAQ\nOrders arrive in 30 minutes across active branches.'),
            'delivery-faq.md',
        );
        expect(mdResult.fileType).toBe('md');
        expect(mdResult.suggestedTitle).toBe('delivery faq');
        expect(mdResult.content).toContain('# Delivery FAQ');
    });

    test('formats .csv rows into readable key-value lines for RAG indexing', async () => {
        const csvData = 'Item,Category,Price\nMasala Dosa,South Indian,140\nPaneer Tikka,Starters,220';
        const csvResult = await parseKnowledgeFile(Buffer.from(csvData), 'menu_export.csv');
        expect(csvResult.fileType).toBe('csv');
        expect(csvResult.suggestedTitle).toBe('menu export');
        expect(csvResult.content).toContain(
            'Row 1 - Item: Masala Dosa | Category: South Indian | Price: 140',
        );
        expect(csvResult.content).toContain('Row 2 - Item: Paneer Tikka | Category: Starters | Price: 220');
    });

    test('parses .pdf, .docx, and .doc buffers via their respective extractors', async () => {
        mockPdfParse.mockResolvedValueOnce({
            text: 'Refunds are issued automatically within 5 business days.',
        });
        const pdfRes = await parseKnowledgeFile(Buffer.from('%PDF-1.4'), 'refund_policy.pdf');
        expect(pdfRes.fileType).toBe('pdf');
        expect(pdfRes.content).toContain('Refunds are issued automatically');

        mockMammothExtract.mockResolvedValueOnce({
            value: 'All dine-in bookings hold tables for up to 20 minutes.',
        });
        const docxRes = await parseKnowledgeFile(Buffer.from('PK...'), 'dine_in_rules.docx');
        expect(docxRes.fileType).toBe('docx');
        expect(docxRes.content).toContain('All dine-in bookings');

        mockWordExtract.mockResolvedValueOnce({
            getBody: () => 'Legacy Word document outlining kitchen allergens and hygiene.',
        });
        const docRes = await parseKnowledgeFile(Buffer.from('DOC...'), 'allergen_info.doc');
        expect(docRes.fileType).toBe('doc');
        expect(docRes.content).toContain('kitchen allergens');
    });

    test('rejects unsupported extensions, empty buffers, and tiny text content', async () => {
        await expect(parseKnowledgeFile(Buffer.alloc(0), 'empty.txt')).rejects.toThrow(BadRequestError);
        await expect(parseKnowledgeFile(Buffer.from('hello'), 'image.png')).rejects.toThrow(BadRequestError);
        await expect(parseKnowledgeFile(Buffer.from('short'), 'tiny.txt')).rejects.toThrow(BadRequestError);
    });
});
