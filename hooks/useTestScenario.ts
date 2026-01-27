import { useState } from 'react';
import { useWallets } from '@privy-io/react-auth';
import toast from 'react-hot-toast';
import {
  encodePacked,
  keccak256,
  createPublicClient,
  createWalletClient,
  http,
  custom,
  getContract,
  maxUint256
} from 'viem';
import { sepolia } from 'viem/chains';
import { useKRNL, useNodeConfig, type TransactionIntentParams, type PrivyEmbeddedWallet, type WorkflowObject } from '@krnl-dev/sdk-react-7702';
 
import testScenarioData from '../avelot.json';
import RaffleABI from '../Raffle.abi.json';

import { raffleAbi } from '@/contracts/raffle.abi';
import { ABIFunction } from '@/types';

// Configuration constants
const RAFFLE_CONTRACT_ADDRESS = '0x6858Efca84Ca1A5e60D464c336be0667c682Cae6' as const;
const RPC_URL = 'https://eth-sepolia.g.alchemy.com/v2/hIIekZ1TBXEvs_NZI7cew';
const ATTESTOR_IMAGE = 'https://public.mypinata.cloud/ipfs/bafybeid3msoebov6o54rtvjtrdwv7fg6tkeye2skrxh6jis25zok6pavzi';

export const useTestScenario = () => {
  const { wallets } = useWallets();
  const {
    signTransactionIntent,
    executeWorkflowFromTemplate,
    resetSteps,
    error: sdkError,
    statusCode,
    steps,
    currentStep
  } = useKRNL();
  const { getConfig } = useNodeConfig();
  const [error, setError] = useState<string | null>(null);


  const getEmbeddedWallet = (): PrivyEmbeddedWallet => {
    console.log('[useTestScenario] 🔍 Looking for embedded wallet...');
    console.log('[useTestScenario] Available wallets:', wallets.map(w => ({ connectorType: w.connectorType, walletClientType: w.walletClientType })));
    const embeddedWallet = wallets.find(w => w.connectorType === 'embedded' && w.walletClientType === 'privy');
    if (!embeddedWallet?.address) {
      console.error('[useTestScenario] ❌ No embedded wallet found');
      throw new Error('No embedded wallet found');
    }
    console.log('[useTestScenario] ✅ Embedded wallet found');
    return embeddedWallet;
  };

  const getContractNonce = async (embeddedWallet: PrivyEmbeddedWallet): Promise<bigint> => {
    try {
      console.log('[useTestScenario] 📡 Creating public client for Sepolia...');
      const client = createPublicClient({
        chain: sepolia,
        transport: http(RPC_URL)
      });
      console.log('[useTestScenario] ✅ Public client created');

      console.log('[useTestScenario] 📋 Getting contract instance...');
      const contract = getContract({
        address: RAFFLE_CONTRACT_ADDRESS as `0x${string}`,
        abi: raffleAbi,
        client
      });
      console.log('[useTestScenario] ✅ Contract instance created');

      console.log('[useTestScenario] 🔢 Reading nonce for:', embeddedWallet.address);
      const nonce = await contract.read.nonces([embeddedWallet.address]) as bigint;
      console.log('[useTestScenario] ✅ Nonce read successfully:', nonce.toString());
      return nonce;
    } catch (err) {
      console.error('[useTestScenario] ❌ Error getting contract nonce:', err);
      throw err;
    }
  };

  const buildTypeString = (input: any): string => {
    if (input.type === 'tuple') {
      const components = input.components?.map((comp: any) => buildTypeString(comp)).join(',') || '';
      return `(${components})`;
    } else if (input.type === 'tuple[]') {
      const components = input.components?.map((comp: any) => buildTypeString(comp)).join(',') || '';
      return `(${components})[]`;
    } else {
      return input.type;
    }
  };

  const getFunctionSelector = (scenarioType: 'A' | 'B'): string => {
    console.log('[useTestScenario] 🔍 Getting function selector for scenario:', scenarioType);
    const targetFunctionName = scenarioType === 'B' ? 'enter' : 'enter';
    console.log('[useTestScenario] Target function name:', targetFunctionName);

    const targetFunctionSelector = (RaffleABI as ABIFunction[]).find(
      (item) => item.type === 'function' && item.name === targetFunctionName
    );
    if (!targetFunctionSelector) {
      console.error('[useTestScenario] ❌ Function not found in ABI:', targetFunctionName);
      throw new Error(`Function ${targetFunctionName} not found in ABI`);
    }
    console.log('[useTestScenario] ✅ Function found in ABI');

    const functionSig = `${targetFunctionName}(${targetFunctionSelector.inputs.map((input) => buildTypeString(input)).join(',')})`;
    console.log('[useTestScenario] Function signature:', functionSig);
    
    const functionSelectorBytes = keccak256(encodePacked(['string'], [functionSig])).slice(0, 10);
    console.log('[useTestScenario] Function selector:', functionSelectorBytes);

    if (functionSelectorBytes.length !== 10) {
      console.error('[useTestScenario] ❌ Invalid function selector length:', functionSelectorBytes.length);
      throw new Error(`Invalid function selector length: ${functionSelectorBytes.length}`);
    }

    return functionSelectorBytes;
  };

  const createTransactionIntent = (embeddedWallet: PrivyEmbeddedWallet, scenarioType: 'A' | 'B', nonce: bigint, nodeAddress: string): TransactionIntentParams => {
    const deadline = Math.floor(Date.now() / 1000) + 3600;
    const functionSelector = getFunctionSelector(scenarioType);

    const intentId = keccak256(encodePacked(
      ['address', 'uint256', 'uint256'],
      [embeddedWallet.address as `0x${string}`, nonce, BigInt(deadline)]
    )) as `0x${string}`;

    return {
      target: RAFFLE_CONTRACT_ADDRESS as `0x${string}`,
      value: BigInt(0),
      id: intentId,
      nodeAddress: nodeAddress as `0x${string}`,
      delegate: embeddedWallet.address as `0x${string}`,
      targetFunction: functionSelector as `0x${string}`,
      nonce,
      deadline: BigInt(deadline)
    };
  };

  const createTemplateReplacements = (
    embeddedWallet: PrivyEmbeddedWallet,
    transactionIntent: TransactionIntentParams,
    signature: string,
    usdcAmount?: string
  ): Record<string, string> => {
    return {
      '{{ENV.SENDER_ADDRESS}}': embeddedWallet.address,
      '{{ENV.TARGET_CONTRACT}}': RAFFLE_CONTRACT_ADDRESS,
      '{{ENV.ATTESTOR_IMAGE}}': ATTESTOR_IMAGE || '',
      '{{USER_SIGNATURE}}': signature,
      '{{TRANSACTION_INTENT_VALUE}}': transactionIntent.value.toString(),
      '{{TRANSACTION_INTENT_ID}}': transactionIntent.id,
      '{{TRANSACTION_INTENT_DELEGATE}}': transactionIntent.delegate,
      '{{TRANSACTION_INTENT_DEADLINE}}': transactionIntent.deadline.toString(),
      '{{ENV.ACCOUNT}}': embeddedWallet.address,            
      '{{USDC_AMOUNT}}': usdcAmount ? (parseFloat(usdcAmount) * 1000000000000000000).toString() : '100000000'
    };
  };

  const selectScenarioTemplate = (scenarioType: 'A' | 'B') => {
    return testScenarioData;
  }; 


  const executeTestWorkflow = async (
    scenarioType: 'A' | 'B' = 'A',
    usdcAmount?: string
  ) => {
    console.log('[useTestScenario] 🚀 Starting executeTestWorkflow', { scenarioType, usdcAmount });
    setError(null);
    resetSteps();

    try {
      console.log('[useTestScenario] 📱 Getting embedded wallet...');
      const embeddedWallet = getEmbeddedWallet();
      console.log('[useTestScenario] ✅ Embedded wallet found:', embeddedWallet.address);
      
      console.log('[useTestScenario] 🔄 Switching chain to Sepolia...');
      await embeddedWallet.switchChain?.(11155111);
      console.log('[useTestScenario] ✅ Chain switched');

      console.log('[useTestScenario] ⚙️ Getting node config...');
      const nodeConfig = await getConfig();
      console.log('[useTestScenario] ✅ Node config received:', { nodeAddress: nodeConfig.workflow.node_address });
      
      if (!nodeConfig.workflow.node_address) {
        throw new Error('Node address not available from KRNL node configuration.');
      }

      console.log('[useTestScenario] 🔢 Getting contract nonce...');
      const nonce = await getContractNonce(embeddedWallet);
      console.log('[useTestScenario] ✅ Nonce obtained:', nonce.toString());
      
      console.log('[useTestScenario] 📝 Creating transaction intent...');
      const transactionIntent = createTransactionIntent(embeddedWallet, scenarioType, nonce, nodeConfig.workflow.node_address);
      console.log('[useTestScenario] ✅ Transaction intent created:', { intentId: transactionIntent.id });
      
      console.log('[useTestScenario] 🔐 Signing transaction intent...');
      const signature = await signTransactionIntent(transactionIntent);
      console.log('[useTestScenario] ✅ Signature obtained:', signature.slice(0, 10) + '...');

      console.log('[useTestScenario] 📋 Selecting scenario template...');
      const selectedScenario = selectScenarioTemplate(scenarioType);
      console.log('[useTestScenario] ✅ Template selected');
      
      console.log('[useTestScenario] 🔄 Creating template replacements...');
      const replacements = createTemplateReplacements(
        embeddedWallet,
        transactionIntent,
        signature,
        usdcAmount
      );
      console.log('[useTestScenario] ✅ Replacements created');

      console.log('[useTestScenario] 🎯 Executing workflow from template...');
     var check = await executeWorkflowFromTemplate(selectedScenario as unknown as WorkflowObject, replacements);
      console.log('[useTestScenario] ✅ Workflow executed successfully!', { check });

    } catch (error) {
      console.error('[useTestScenario] ❌ Error during workflow execution:', error);
      const errorMessage = error instanceof Error ? error.message : 'Workflow execution failed';
      console.error('[useTestScenario] Error message:', errorMessage);
      setError(errorMessage);
      toast.error(errorMessage);
    }
  };

  return {
    executeWorkflow: executeTestWorkflow,
    resetSteps,
    error: error || sdkError,
    statusCode,
    steps,
    currentStep
  };
};