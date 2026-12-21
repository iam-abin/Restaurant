declare module 'word-extractor' {
    export interface ExtractedWordDocument {
        getBody(options?: { filterUnicode?: boolean }): string;
    }

    export default class WordExtractor {
        extract(input: Buffer | string): Promise<ExtractedWordDocument>;
    }
}
