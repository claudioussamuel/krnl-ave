import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Utility for merging Tailwind CSS classes
 */
export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

/**
 * Format Ethereum address (0x1234...5678)
 */
export const formatAddress = (address: string | undefined, chars = 6): string => {
    if (!address) return 'No address';
    if (address.length < chars * 2 + 2) return address;
    return `${address.slice(0, chars)}...${address.slice(-chars + 2)}`;
};

/**
 * Format ETH balance
 */
export const formatBalance = (balance: string | number | undefined, decimals = 4): string => {
    if (balance === undefined || balance === null) return '0';

    const num = typeof balance === 'string' ? parseFloat(balance) : balance;
    if (isNaN(num)) return '0';

    if (num > 0 && num < 0.0001) {
        return num.toExponential(2);
    }

    return num.toFixed(decimals).replace(/\.?0+$/, '');
};

/**
 * Copy text to clipboard
 */
export interface CopyToClipboardResult {
    success: boolean;
    error?: Error;
}

export const copyToClipboard = async (textToCopy: string): Promise<CopyToClipboardResult> => {
    try {
        await navigator.clipboard.writeText(textToCopy);
        return { success: true };
    } catch (err) {
        return {
            success: false,
            error: err instanceof Error ? err : new Error('Failed to copy text')
        };
    }
};
