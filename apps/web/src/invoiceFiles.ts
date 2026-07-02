type StoredInvoiceFile = {
  name: string;
  type: string;
  dataUrl: string;
  storedAt: string;
};

const invoiceStoragePrefix = 'delivery_invoice_file_v1:';

export function buildInvoiceUrl(fileName: string) {
  return `invoice://${fileName}`;
}

export async function storeInvoiceFile(file: File) {
  const invoiceUrl = buildInvoiceUrl(file.name);
  const dataUrl = await readFileAsDataUrl(file);
  const payload: StoredInvoiceFile = {
    name: file.name,
    type: file.type || 'application/octet-stream',
    dataUrl,
    storedAt: new Date().toISOString()
  };

  localStorage.setItem(getStorageKey(invoiceUrl), JSON.stringify(payload));
  return invoiceUrl;
}

export function getStoredInvoiceFile(invoiceUrl: string) {
  if (!invoiceUrl.startsWith('invoice://')) return null;

  try {
    const stored = localStorage.getItem(getStorageKey(invoiceUrl));
    if (!stored) return null;
    const parsed = JSON.parse(stored) as StoredInvoiceFile;
    if (!parsed.dataUrl || !parsed.name) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getInvoiceFileName(value: string) {
  if (!value) return 'nota-fiscal';
  const stored = getStoredInvoiceFile(value);
  if (stored) return stored.name;

  const normalized = value.replace('invoice://', '');
  const fileName = normalized.split('/').filter(Boolean).pop();
  return fileName || 'nota-fiscal';
}

export function getInvoiceDownloadHref(value: string) {
  if (!value) return '';
  if (!value.startsWith('invoice://')) return value;
  return getStoredInvoiceFile(value)?.dataUrl ?? '';
}

function getStorageKey(invoiceUrl: string) {
  return `${invoiceStoragePrefix}${invoiceUrl}`;
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
        return;
      }
      reject(new Error('Arquivo inválido.'));
    };
    reader.onerror = () => reject(reader.error ?? new Error('Falha ao ler arquivo.'));
    reader.readAsDataURL(file);
  });
}
