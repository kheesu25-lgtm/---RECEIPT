export const BARCODE_TEXT_LIMIT = 12;
export const DEFAULT_BARCODE_TEXT = 'RECEIPTCUT';
export const isBarcodeText = (text: string) => /^[\x20-\x7E]+$/.test(text) && text.length <= BARCODE_TEXT_LIMIT;
