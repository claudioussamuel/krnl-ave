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

const isDevelopment = process.env.NODE_ENV === "development";

export const logger = {
  debug: (...args: unknown[]) => {
    if (isDevelopment) {
      console.debug('[DEBUG]', ...args);
    }
  },

  log: (...args: unknown[]) => {
    if (isDevelopment) {
      console.log('[LOG]', ...args);
    }
  },

  info: (...args: unknown[]) => {
    if (isDevelopment) {
      console.info('[INFO]', ...args);
    }
  },

  warn: (...args: unknown[]) => {
    if (isDevelopment) {
      console.warn('[WARN]', ...args);
    }
  },

  error: (...args: unknown[]) => {
    if (isDevelopment) {
      console.error('[ERROR]', ...args);
    }
  },
};

/**
 * Get chain name by chain ID
 */
export const getChainName = (chainId: number | undefined): string => {
  if (!chainId) return 'Unknown';
  switch (chainId) {
    case 1:
      return 'Ethereum Mainnet';
    case 11155111:
      return 'Sepolia';
    default:
      return 'Unknown Network';
  }
};

/**
 * Get chain currency by chain ID
 */
export const getChainCurrency = (chainId: number | undefined): string => {
  if (!chainId) return 'ETH';
  switch (chainId) {
    case 1:
    case 11155111:
      return 'ETH';
    default:
      return 'ETH';
  }
};

/**
 * Get block explorer URL by address and chain ID
 */
export const getExplorerUrl = (address: string, chainId: number | undefined): string => {
  if (!address) return '';
  
  switch (chainId) {
    case 1:
      return `https://etherscan.io/address/${address}`;
    case 11155111:
      return `https://sepolia.etherscan.io/address/${address}`;
    default:
      return `https://etherscan.io/address/${address}`;
  }
};