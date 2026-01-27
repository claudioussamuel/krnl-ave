import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Play, Ticket } from 'lucide-react';
import toast from 'react-hot-toast';

interface WorkflowExecutionProps {
  isAuthorized: boolean;
  currentStep: number;
  amount: string;
  validationErrors: {
    amount: string;
  };
  executeWorkflow: (amount: string) => Promise<void>;
  onAmountChange: (value: string) => void;
  validateInputs: () => boolean;
  balance: string;
}

export const WorkflowExecution = ({
  isAuthorized,
  currentStep,
  amount,
  validationErrors,
  executeWorkflow,
  onAmountChange,
  validateInputs,
  balance
}: WorkflowExecutionProps) => {
  const validateRequirements = (): boolean => {
    // Check smart account authorization
    if (!isAuthorized) {
      toast.error('Smart account must be authorized first');
      return false;
    }

    // Check embedded wallet balance > 0.03 ETH
    if (parseFloat(balance) <= 0.03) {
      toast.error('Insufficient balance. You need more than 0.03 ETH to enter the raffle.');
      return false;
    }

    return true;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Enter Raffle</CardTitle>
        <CardDescription>Enter the raffle with your desired ticket amount</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="max-w-md mx-auto space-y-4">
          <div>
            <Label htmlFor="amount">Ticket Amount</Label>
            <Input
              id="amount"
              type="number"
              value={amount}
              onChange={(e) => onAmountChange(e.target.value)}
              placeholder="e.g., 100"
              disabled={currentStep > 0}
              min="1"
              step="1"
              className={validationErrors.amount ? 'border-red-500' : ''}
            />
            {validationErrors.amount && (
              <p className="text-sm text-red-500 mt-1">{validationErrors.amount}</p>
            )}
          </div>
          <Button
            onClick={async () => {
              if (validateRequirements() && validateInputs()) {
                await executeWorkflow(amount);
              }
            }}
            disabled={currentStep > 0}
            className="w-full"
          >
            {currentStep > 0 ? (
              <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Processing Entry...</>
            ) : (
              <><Ticket className="mr-2 h-4 w-4" />Enter Raffle</>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};