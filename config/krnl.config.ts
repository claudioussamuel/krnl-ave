import { createConfig } from '@krnl-dev/sdk-react-7702';
import { sepolia } from 'viem/chains';

/**
 * Configure KRNL Protocol Connection
 * 
 * This configuration sets up the connection to the KRNL Protocol
 * with Privy authentication for EIP-7702 delegated accounts.
 */
export const krnlConfig = createConfig({
  chain: sepolia,
  delegatedContractAddress: process.env.NEXT_PUBLIC_KRNL_DELEGATED_ADDRESS || '0x9969827E2CB0582e08787B23F641b49Ca82bc774', // Avelot Delegated Account
  privyAppId: process.env.NEXT_PUBLIC_PRIVY_APP_ID || 'cm6kv74hr0140cs70eomjoe8y',
  krnlNodeUrl: process.env.NEXT_PUBLIC_KRNL_NODE_URL || 'https://node.krnl.xyz', // KRNL Protocol node endpoint
  rpcUrl: process.env.NEXT_PUBLIC_RPC_URL || 'https://lb.drpc.org/sepolia/AnRM4mK1tEyphrn_jexSLbrPxqT4wGIR760VIlZWwHzR', // Reliable RPC for Sepolia
});

export default krnlConfig;
