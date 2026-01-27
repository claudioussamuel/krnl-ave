'use client';

import { useKRNLAuth, useKRNLWorkflow } from '@/lib/hooks';
import { useState } from 'react';

/**
 * Example component demonstrating KRNL Protocol integration
 * 
 * This component shows how to:
 * 1. Authorize a KRNL delegated account
 * 2. Execute workflows
 * 3. Monitor workflow execution status
 */
export default function KRNLExample() {
  const { authorizeAccount, isAuthorized, hasEmbeddedWallet } = useKRNLAuth();
  const {
    runWorkflow,
    runTemplateWorkflow,
    fetchNodeConfig,
    statusCode,
    error,
    currentStep,
    steps,
  } = useKRNLWorkflow();

  const [loading, setLoading] = useState(false);
  const [nodeConfig, setNodeConfig] = useState<any>(null);

  // Step 1: Authorize the account
  const handleAuthorize = async () => {
    setLoading(true);
    try {
      const success = await authorizeAccount();
      if (success) {
        console.log('✅ Account authorized successfully');
      }
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Load node configuration
  const handleLoadConfig = async () => {
    setLoading(true);
    try {
      const config = await fetchNodeConfig();
      setNodeConfig(config);
      console.log('✅ Node config loaded:', config);
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Execute a basic workflow
  const handleExecuteWorkflow = async () => {
    setLoading(true);
    try {
      const workflowDSL = {
        action: 'transfer_tokens',
        params: {
          from: '0x123...',
          to: '0x456...',
          amount: '1000',
        },
      };

      await runWorkflow(workflowDSL);
    } finally {
      setLoading(false);
    }
  };

  // Step 4: Execute workflow from template
  const handleExecuteTemplate = async () => {
    if (!nodeConfig) {
      console.warn('Node config not loaded. Please load config first.');
      return;
    }

    setLoading(true);
    try {
      const template = {
        action: 'execute_workflow',
        params: {
          node_address: '{{NODE_ADDRESS}}',
          executor_image: '{{EXECUTOR_IMAGE}}',
          from: '{{SENDER_ADDRESS}}',
          to: '{{RECIPIENT_ADDRESS}}',
          amount: '{{AMOUNT}}',
        },
      };

      const params = {
        '{{NODE_ADDRESS}}': nodeConfig.workflow.node_address,
        '{{EXECUTOR_IMAGE}}': nodeConfig.workflow.executor_images[0],
        '{{SENDER_ADDRESS}}': '0x123...',
        '{{RECIPIENT_ADDRESS}}': '0x456...',
        '{{AMOUNT}}': '1000',
      };

      await runTemplateWorkflow(template, params);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 space-y-4">
      <div className="space-y-2">
        <h2 className="text-2xl font-bold">KRNL Protocol Integration</h2>
        <p className="text-gray-600">
          Status: {isAuthorized ? '✅ Authorized' : '⏳ Not Authorized'}
        </p>
        {!hasEmbeddedWallet && (
          <p className="text-yellow-600">
            ⚠️ No embedded wallet found. Please connect via Privy first.
          </p>
        )}
      </div>

      {/* Authorization Section */}
      <div className="border rounded-lg p-4">
        <h3 className="font-semibold mb-2">Step 1: Authorization</h3>
        <button
          onClick={handleAuthorize}
          disabled={loading || !hasEmbeddedWallet}
          className="bg-blue-500 hover:bg-blue-600 disabled:bg-gray-400 text-white px-4 py-2 rounded"
        >
          {loading ? 'Authorizing...' : 'Authorize Account'}
        </button>
      </div>

      {/* Node Configuration Section */}
      <div className="border rounded-lg p-4">
        <h3 className="font-semibold mb-2">Step 2: Load Node Config</h3>
        <button
          onClick={handleLoadConfig}
          disabled={loading}
          className="bg-green-500 hover:bg-green-600 disabled:bg-gray-400 text-white px-4 py-2 rounded"
        >
          {loading ? 'Loading...' : 'Load Configuration'}
        </button>
        {nodeConfig && (
          <pre className="mt-2 bg-gray-100 p-2 rounded text-sm overflow-auto">
            {JSON.stringify(nodeConfig, null, 2)}
          </pre>
        )}
      </div>

      {/* Execute Workflow Section */}
      <div className="border rounded-lg p-4">
        <h3 className="font-semibold mb-2">Step 3: Execute Workflow</h3>
        <button
          onClick={handleExecuteWorkflow}
          disabled={loading || !isAuthorized}
          className="bg-purple-500 hover:bg-purple-600 disabled:bg-gray-400 text-white px-4 py-2 rounded"
        >
          {loading ? 'Executing...' : 'Execute Basic Workflow'}
        </button>
      </div>

      {/* Execute Template Workflow Section */}
      <div className="border rounded-lg p-4">
        <h3 className="font-semibold mb-2">Step 4: Execute Template Workflow</h3>
        <button
          onClick={handleExecuteTemplate}
          disabled={loading || !isAuthorized || !nodeConfig}
          className="bg-indigo-500 hover:bg-indigo-600 disabled:bg-gray-400 text-white px-4 py-2 rounded"
        >
          {loading ? 'Executing...' : 'Execute Template Workflow'}
        </button>
      </div>

      {/* Status Section */}
      {steps.length > 0 && (
        <div className="border rounded-lg p-4 bg-blue-50">
          <h3 className="font-semibold mb-2">Execution Progress</h3>
          <p className="text-sm text-gray-700">
            Current Step: {currentStep + 1} of {steps.length}
          </p>
          <div className="mt-2 space-y-1">
            {steps.map((step, index) => (
              <div
                key={index}
                className="text-sm p-2 bg-white rounded border-l-4 border-blue-500"
              >
                {typeof step === 'string' ? step : JSON.stringify(step)}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Error Section */}
      {error && (
        <div className="border rounded-lg p-4 bg-red-50 border-red-200">
          <h3 className="font-semibold text-red-800 mb-2">Error</h3>
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* Status Code Section */}
      {statusCode && (
        <div className="border rounded-lg p-4 bg-gray-50">
          <h3 className="font-semibold mb-2">Workflow Status</h3>
          <p className="text-sm text-gray-700">Status Code: {statusCode}</p>
        </div>
      )}
    </div>
  );
}
