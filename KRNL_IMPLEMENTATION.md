     # KRNL Protocol Integration Guide

This guide explains how the KRNL Protocol integration is implemented in your project using EIP-7702 delegated accounts and Privy authentication.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    Your DApp                                 │
├─────────────────────────────────────────────────────────────┤
│  useKRNLAuth() ─────────┐  useKRNLWorkflow() ───────────┐  │
│                         │                               │   │
└─────────────────────────┼───────────────────────────────┼───┘
                          │                               │
                   ┌──────▼────────────────────────────┐  │
                   │   PrivyProvider                   │  │
                   │   (Authentication)                │  │
                   └──────┬──────────────────────────┬─┘  │
                          │                          │    │
                   ┌──────▼──────────────────────────▼─┐  │
                   │      KRNLProvider                 │  │
                   │      (Workflow Execution)         │  │
                   └─────────────────────────────────┬─┘  │
                                                     │    │
                       ┌─────────────────────────────┼────┘
                       │                             │
                ┌──────▼─────────────────────────────▼─────┐
                │   KRNL Protocol Node                     │
                │   (Smart Account Delegation)            │
                └─────────────────────────────────────────┘
```

## File Structure

```
avelot-krnl/
├── app/
│   └── layout.tsx              # Root layout with providers
├── config/
│   └── krnl.config.ts          # KRNL configuration
├── lib/
│   └── hooks/
│       ├── useKRNLAuth.ts      # Authorization hook
│       ├── useKRNLWorkflow.ts  # Workflow execution hook
│       └── index.ts            # Hooks exports
├── components/
│   └── KRNLExample.tsx         # Example implementation
└── .env.example                # Environment variables template
```

## 1. Configuration (`config/krnl.config.ts`)

The configuration file centralizes all KRNL Protocol settings:

```typescript
import { createConfig } from '@krnl-dev/sdk-react-7702';
import { sepolia } from 'viem/chains';

export const krnlConfig = createConfig({
  chain: sepolia,
  delegatedContractAddress: process.env.NEXT_PUBLIC_KRNL_DELEGATED_ADDRESS,
  privyAppId: process.env.NEXT_PUBLIC_PRIVY_APP_ID,
  krnlNodeUrl: process.env.NEXT_PUBLIC_KRNL_NODE_URL || 'https://v0-1-0.node.lat/',
});
```

**Environment Variables** (see `.env.example`):
- `NEXT_PUBLIC_PRIVY_APP_ID`: Your Privy app ID from the dashboard
- `NEXT_PUBLIC_KRNL_DELEGATED_ADDRESS`: KRNL delegated account contract address
- `NEXT_PUBLIC_KRNL_NODE_URL`: KRNL node endpoint (optional)

## 2. Providers Setup (`app/layout.tsx`)

The root layout wraps your entire app with both Privy and KRNL providers:

```typescript
<PrivyProvider appId={process.env.NEXT_PUBLIC_PRIVY_APP_ID}>
  <KRNLProvider config={krnlConfig}>
    {children}
  </KRNLProvider>
</PrivyProvider>
```

**Provider Hierarchy:**
1. **PrivyProvider**: Handles user authentication and wallet management
2. **KRNLProvider**: Manages KRNL protocol state and workflow execution

## 3. Authorization Hook (`lib/hooks/useKRNLAuth.ts`)

The `useKRNLAuth` hook handles account authorization for KRNL workflows:

```typescript
import { useKRNLAuth } from '@/lib/hooks';

export default function AuthComponent() {
  const { authorizeAccount, isAuthorized, hasEmbeddedWallet } = useKRNLAuth();

  const handleAuth = async () => {
    const success = await authorizeAccount();
    if (success) {
      console.log('Account authorized!');
    }
  };

  return (
    <button onClick={handleAuth} disabled={!hasEmbeddedWallet}>
      Authorize Account
    </button>
  );
}
```

**Authorization Flow:**
1. User signs an EIP-7702 authorization message via Privy
2. The authorization delegates permissions to the KRNL contract
3. Account gains smart account capabilities without deploying a new contract
4. Delegation is temporary and can be revoked at any time

**Return Values:**
- `authorizeAccount()`: Async function to trigger authorization
- `isAuthorized`: Boolean indicating if account is authorized
- `hasEmbeddedWallet`: Boolean indicating if Privy embedded wallet exists

## 4. Workflow Execution Hook (`lib/hooks/useKRNLWorkflow.ts`)

The `useKRNLWorkflow` hook provides utilities for executing KRNL workflows:

```typescript
import { useKRNLWorkflow } from '@/lib/hooks';

export default function WorkflowComponent() {
  const {
    runWorkflow,
    runTemplateWorkflow,
    fetchNodeConfig,
    isAuthorized,
    statusCode,
    error,
    steps,
    currentStep,
  } = useKRNLWorkflow();

  // Execute a basic workflow
  const handleBasicWorkflow = async () => {
    if (!isAuthorized) return;

    const workflowDSL = {
      action: 'transfer_tokens',
      params: {
        from: '0x123...',
        to: '0x456...',
        amount: '1000',
      },
    };

    await runWorkflow(workflowDSL);
  };

  // Execute workflow from template
  const handleTemplateWorkflow = async () => {
    if (!isAuthorized) return;

    const nodeConfig = await fetchNodeConfig();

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
  };

  return (
    <>
      <button onClick={handleBasicWorkflow} disabled={!isAuthorized}>
        Execute Workflow
      </button>
      <button onClick={handleTemplateWorkflow} disabled={!isAuthorized}>
        Execute Template
      </button>
      {currentStep > 0 && <p>Progress: Step {currentStep + 1} of {steps.length}</p>}
      {error && <p style={{ color: 'red' }}>{error}</p>}
    </>
  );
}
```

**Available Methods:**
- `runWorkflow(workflowDSL)`: Execute a basic workflow with DSL definition
- `runTemplateWorkflow(template, params)`: Execute workflow with template parameters
- `fetchNodeConfig()`: Get current node configuration

**Return Values:**
- `isAuthorized`: Boolean indicating authorization status
- `statusCode`: Workflow execution status code
- `error`: Error message if workflow failed
- `steps`: Array of execution steps
- `currentStep`: Current step index
- `resetSteps()`: Clear workflow state

## 5. Example Component (`components/KRNLExample.tsx`)

A complete example showing all integration steps:

```typescript
import { useKRNLAuth, useKRNLWorkflow } from '@/lib/hooks';

export default function KRNLExample() {
  const { authorizeAccount, isAuthorized } = useKRNLAuth();
  const { runWorkflow, statusCode, error } = useKRNLWorkflow();

  return (
    <div>
      <button onClick={authorizeAccount}>Authorize</button>
      <button 
        onClick={() => runWorkflow({ 
          action: 'transfer_tokens',
          params: { from: '...', to: '...', amount: '...' }
        })}
        disabled={!isAuthorized}
      >
        Execute
      </button>
      {error && <p>{error}</p>}
    </div>
  );
}
```

## Setup Checklist

- [ ] Copy `.env.example` to `.env.local`
- [ ] Add `NEXT_PUBLIC_PRIVY_APP_ID` from Privy dashboard
- [ ] Add `NEXT_PUBLIC_KRNL_DELEGATED_ADDRESS` contract address
- [ ] Set `NEXT_PUBLIC_KRNL_NODE_URL` if using custom node
- [ ] Import `useKRNLAuth` and `useKRNLWorkflow` in your components
- [ ] Wrap your app with `PrivyProvider` and `KRNLProvider` in layout
- [ ] Test authorization flow
- [ ] Test workflow execution

## Common Patterns

### Pattern 1: Auth Guard

```typescript
function ProtectedComponent() {
  const { isAuthorized, authorizeAccount } = useKRNLAuth();
  
  if (!isAuthorized) {
    return <button onClick={authorizeAccount}>Authorize First</button>;
  }
  
  return <YourComponent />;
}
```

### Pattern 2: Workflow with Loading

```typescript
function WorkflowWithLoading() {
  const { runWorkflow } = useKRNLWorkflow();
  const [isLoading, setIsLoading] = useState(false);
  
  const execute = async () => {
    setIsLoading(true);
    try {
      await runWorkflow({ /* ... */ });
    } finally {
      setIsLoading(false);
    }
  };
  
  return <button onClick={execute} disabled={isLoading}>Execute</button>;
}
```

### Pattern 3: Progress Monitoring

```typescript
function ProgressMonitor() {
  const { steps, currentStep } = useKRNLWorkflow();
  
  return (
    <div>
      {steps.map((step, index) => (
        <div key={index} className={index === currentStep ? 'active' : ''}>
          {step}
        </div>
      ))}
    </div>
  );
}
```

## Types

### WorkflowDSL
```typescript
interface WorkflowDSL {
  action: string;
  params: Record<string, unknown>;
}
```

### WorkflowTemplate
```typescript
interface WorkflowTemplate {
  action: string;
  params: Record<string, string>;
}
```

### WorkflowParams
```typescript
type WorkflowParams = Record<string, string | number | boolean>;
```

## Troubleshooting

**"No embedded wallet found"**
- User hasn't connected wallet via Privy
- Ensure Privy is properly configured with the correct app ID

**"Account is not authorized"**
- Call `authorizeAccount()` before executing workflows
- User needs to sign the EIP-7702 authorization message

**"Failed to fetch node configuration"**
- Check if `NEXT_PUBLIC_KRNL_NODE_URL` is accessible
- Verify the node endpoint is correct

**Workflow execution fails**
- Check workflow DSL syntax
- Verify contract addresses in workflow parameters
- Monitor `error` and `statusCode` for specific error details

## Next Steps

1. Review the `KRNLExample.tsx` component for a complete working example
2. Integrate the hooks into your existing components
3. Test the authorization flow with real wallets
4. Implement custom workflows for your specific use cases
5. Monitor execution with progress tracking

For more information, visit the [KRNL Protocol documentation](https://krnl.dev).
