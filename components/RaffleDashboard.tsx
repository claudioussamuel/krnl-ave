'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useKRNLAuth, useKRNLWorkflow } from '@/lib/hooks';
import { useKRNL } from '@krnl-dev/sdk-react-7702';
import { usePrivy } from '@privy-io/react-auth';
import { raffleAbi } from '@/contracts/raffle.abi';
import { krnlConfig } from '@/config/krnl.config';
import { formatEther, parseEther, createPublicClient, http } from 'viem';
import { sepolia } from 'viem/chains';
import { toast } from 'react-hot-toast';
import {
    Wallet,
    Shield,
    CheckCircle,
    XCircle,
    Loader2,
    RefreshCw,
    Copy,
    ExternalLink,
    Trophy,
    Clock,
    ArrowRight,
    Settings
} from 'lucide-react';
import { formatAddress, formatBalance, copyToClipboard, cn } from '@/lib/utils';


const RAFFLE_ADDRESS = (process.env.NEXT_PUBLIC_RAFFLE_ADDRESS || '0x57e0839e2232468eEb5e58BC3fA25157540E487D') as `0x${string}`;

export default function RaffleDashboard() {
    const { login, logout, authenticated, user } = usePrivy();
    const { isAuthorized, hasEmbeddedWallet } = useKRNLAuth(); // Assuming useKRNLAuth is updated or isAuthorized is still relevant
    const { runWorkflow, statusCode, error: workflowError, steps, currentStep } = useKRNLWorkflow();
    const {
        embeddedWallet,
        enableSmartAccount,
        checkAuth,
        error: krnlError,
        isAuthenticated: krnlAuthenticated,
        isReady: krnlReady,
        walletsReady,
        isLoading: authLoading,
    } = useKRNL();

    const [walletBalance, setWalletBalance] = useState('0');
    const [balanceLoading, setBalanceLoading] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [history, setHistory] = useState<any[]>([]);
    const [authAttempt, setAuthAttempt] = useState(false);

    // useEffect(() => {
    //     if (embeddedWallet) {
    //         console.log('🔗 Embedded Wallet:', embeddedWallet);
    //     }
    // }, [embeddedWallet]);

    // Auto-authorize KRNL Smart Account when Privy is ready
    // useEffect(() => {
    //     const autoAuthorize = async () => {
    //         if (authenticated && embeddedWallet && !isAuthorized) {
    //             // Check balance before enabling smart account
    //             try {
    //                 const balanceWei = await publicClient.getBalance({ address: embeddedWallet.address as `0x${string}` });
    //                 if (balanceWei === BigInt(0)) {
    //                     console.warn('⚠️ Insufficient balance to authorize smart account');
    //                     toast.error('You need some ETH in your embedded wallet to authorize the smart account.', { id: 'auth-error' });
    //                     return;
    //                 }

    //                 console.log('🔄 Attempting to enable Smart Account...');
    //                 toast.loading('Authorizing Smart Account...', { id: 'auth' });
    //                 const success = await enableSmartAccount();

    //                 if (success) {
    //                     console.log('✨ Smart Account enabled');
    //                     toast.success('Smart Account Authorized!', { id: 'auth' });
    //                 } else {
    //                     toast.error('Failed to authorize Smart Account', { id: 'auth' });
    //                 }
    //             } catch (err) {
    //                 console.error('Auth error:', err);
    //             }
    //         }
    //     };
    //     autoAuthorize();
    // }, [authenticated, embeddedWallet, isAuthorized, enableSmartAccount]);

    const [currentRoundId, setCurrentRoundId] = useState<bigint>(BigInt(0));
    const [roundData, setRoundData] = useState<any>(null);
    const [userTicket, setUserTicket] = useState<any>(null);
    const [amount, setAmount] = useState('');
    const [loading, setLoading] = useState(false);
    const [timeLeft, setTimeLeft] = useState<string>('');

    const publicClient = useMemo(() => createPublicClient({
        chain: sepolia,
        transport: http(krnlConfig.rpcUrl)
    }), []);

    const fetchData = useCallback(async () => {
        try {
            const roundId = await publicClient.readContract({
                address: RAFFLE_ADDRESS,
                abi: raffleAbi,
                functionName: 'currentRoundId',

            }) as bigint;
            setCurrentRoundId(roundId);

            const data = await publicClient.readContract({
                address: RAFFLE_ADDRESS,
                abi: raffleAbi,
                functionName: 'getRound',
                args: [roundId],
            });
            setRoundData(data);

            if (embeddedWallet?.address) {
                // Fetch Ticket
                const ticket = await publicClient.readContract({
                    address: RAFFLE_ADDRESS,
                    abi: raffleAbi,
                    functionName: 'getTicket',
                    args: [roundId, embeddedWallet.address as `0x${string}`],
                });
                setUserTicket(ticket);

                // Fetch Balance
                setBalanceLoading(true);
                const bal = await publicClient.getBalance({ address: embeddedWallet.address as `0x${string}` });
                setWalletBalance(formatEther(bal));
                setBalanceLoading(false);
            }

            // Fetch History (Last 5 rounds)
            const historicalRounds: any[] = [];
            const idsToFetch: bigint[] = [];
            for (let i = 1; i <= 5; i++) {
                const prevId = roundId - BigInt(i);
                if (prevId < BigInt(1)) break;
                idsToFetch.push(prevId);
            }

            const roundPromises = idsToFetch.map(id =>
                publicClient.readContract({
                    address: RAFFLE_ADDRESS,
                    abi: raffleAbi,
                    functionName: 'getRound',
                    args: [id],
                })
            );

            const ticketPromises = embeddedWallet?.address ? idsToFetch.map(id =>
                publicClient.readContract({
                    address: RAFFLE_ADDRESS,
                    abi: raffleAbi,
                    functionName: 'getTicket',
                    args: [id, embeddedWallet.address as `0x${string}`],
                })
            ) : [];

            // Use allSettled for robustness against slow Sepolia nodes
            const [roundResults, ticketResults] = await Promise.all([
                Promise.allSettled(roundPromises),
                Promise.allSettled(ticketPromises)
            ]);

            idsToFetch.forEach((id, index) => {
                const r = roundResults[index];
                const t = ticketResults[index];

                historicalRounds.push({
                    id,
                    round: r.status === 'fulfilled' ? r.value : null,
                    ticket: t?.status === 'fulfilled' ? t.value : null
                });
            });

            setHistory(historicalRounds);
        } catch (err) {
            console.error('Error fetching raffle data:', err);
        }
    }, [embeddedWallet?.address, publicClient]);

    useEffect(() => {
        if (embeddedWallet?.address) {
            fetchData();
        }
    }, [embeddedWallet?.address, fetchData]);

    useEffect(() => {
        if (!authAttempt) return;
        if (authLoading) return;
        if (!krnlError) return;
        toast.error(String(krnlError), { id: 'auth' });
        setAuthAttempt(false);
    }, [authAttempt, authLoading, krnlError]);

    const handleCopy = async (text: string, label: string) => {
        const res = await copyToClipboard(text);
        if (res.success) {
            toast.success(`${label} copied!`);
        }
    };

    // useEffect(() => {
    //     fetchData();

    //     const interval = setInterval(fetchData, 10000);
    //     return () => clearInterval(interval);
    // }, [embeddedWallet?.address]);

    useEffect(() => {
        if (roundData?.endTime) {
            const timer = setInterval(() => {
                const now = BigInt(Math.floor(Date.now() / 1000));
                const diff = BigInt(roundData.endTime) - now;
                if (diff <= BigInt(0)) {
                    setTimeLeft('Ended');
                    clearInterval(timer);
                } else {
                    const hours = diff / BigInt(3600);
                    const mins = (diff % BigInt(3600)) / BigInt(60);
                    const secs = diff % BigInt(60);
                    setTimeLeft(`${hours}h ${mins}m ${secs}s`);
                }
            }, 1000);
            return () => clearInterval(timer);
        }
    }, [roundData]);

    const handleEnter = async () => {
        if (!amount || isNaN(Number(amount))) return;
        setLoading(true);
        try {
            toast.loading('Entering raffle...', { id: 'enter' });
            // Execute the 'enter' workflow
            // Note: In a real KRNL setup, 'enter' would be a registered action
            await runWorkflow({
                action: 'enter_raffle',
                params: {
                    raffleAddress: RAFFLE_ADDRESS,
                    amount: parseEther(amount).toString(),
                }
            });
            toast.success('Successfully entered raffle!', { id: 'enter' });
            fetchData();
        } catch (err) {
            console.error('Failed to enter raffle:', err);
            toast.error('Failed to enter raffle', { id: 'enter' });
        } finally {
            setLoading(false);
        }
    };

    const handleEnableSmartAccount = useCallback(async () => {
        if (!krnlReady || !walletsReady) {
            toast.error('Wallet is still initializing. Please try again in a moment.', { id: 'auth-error' });
            return false;
        }

        if (!krnlAuthenticated && !authenticated) {
            toast.error('Please login first to authorize the smart account.', { id: 'auth-error' });
            return false;
        }

        if (!embeddedWallet?.address) {
            toast.error('No embedded wallet found. Please login and create an embedded wallet.', { id: 'auth-error' });
            return false;
        }

        // Check if balance is sufficient (> 0 ETH)
        const currentBalance = parseFloat(walletBalance);
        if (currentBalance <= 0) {
            toast.error('Insufficient balance. You need some ETH to authorize the smart account.', { id: 'auth-error' });
            return false;
        }

        try {
            toast.loading('Authorizing Smart Account...', { id: 'auth' });
            setAuthAttempt(true);
            const success = await enableSmartAccount();
            console.log(success);
            if (success) {
                toast.success('Smart Account Authorized!', { id: 'auth' });
                setAuthAttempt(false);
            } else {
                toast.error(krnlError ? String(krnlError) : 'Failed to authorize Smart Account', { id: 'auth' });
            }
            return success;
        } catch (error) {
            console.error('Failed to enable smart account:', error);
            toast.error('Authorization failed', { id: 'auth' });
            setAuthAttempt(false);
            return false;
        }
    }, [krnlReady, walletsReady, krnlAuthenticated, authenticated, embeddedWallet?.address, walletBalance, enableSmartAccount, checkAuth, krnlError]);

    const handleFinalize = async () => {
        setLoading(true);
        try {
            toast.loading('Finalizing raffle round...', { id: 'finalize' });
            await runWorkflow({
                action: 'finalize_raffle',
                params: { raffleAddress: RAFFLE_ADDRESS }
            });
            toast.success('Round finalized!', { id: 'finalize' });
            fetchData();
        } catch (err) {
            console.error('Failed to finalize raffle:', err);
            toast.error('Failed to finalize round', { id: 'finalize' });
        } finally {
            setLoading(false);
        }
    };

    const handleClaim = async (roundId: bigint) => {
        setLoading(true);
        try {
            toast.loading('Claiming prize...', { id: 'claim' });
            await runWorkflow({
                action: 'claim_prize',
                params: {
                    raffleAddress: RAFFLE_ADDRESS,
                    roundId: roundId.toString()
                }
            });
            toast.success('Prize claimed successfully!', { id: 'claim' });
            fetchData();
        } catch (err) {
            console.error('Failed to claim prize:', err);
            toast.error('Failed to claim prize', { id: 'claim' });
        } finally {
            setLoading(false);
        }
    };

    const isWinner = userTicket && roundData?.finalized &&
        roundData.winnerTicket >= userTicket.segmentStart &&
        roundData.winnerTicket < (userTicket.segmentStart + userTicket.stake);

    return (
        <div className="w-full max-w-4xl mx-auto p-4 space-y-8 min-h-screen pb-20">
            {/* Header */}
            <header className="flex justify-between items-center bg-zinc-900/50 p-6 rounded-3xl border border-zinc-800/50 backdrop-blur-xl sticky top-4 z-50">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
                        <Trophy className="w-7 h-7 text-white" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold bg-gradient-to-r from-white to-zinc-400 bg-clip-text text-transparent uppercase tracking-tighter">
                            Avelot
                        </h1>
                        <p className="text-[10px] text-zinc-500 font-bold tracking-widest uppercase opacity-80">Powered by KRNL</p>
                    </div>
                </div>

                <div className="flex items-center gap-4">
                    {!authenticated ? (

                        <button
                            onClick={login}
                            className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 transition-all font-semibold flex items-center gap-2 shadow-lg shadow-indigo-500/20 group"
                        >
                            Connect Wallet
                            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        </button>


                    ) : (
                        <>
                            <div className="flex items-center gap-3">
                                <div className="flex flex-col items-end">
                                    <span className="text-sm font-semibold text-white">{formatAddress(embeddedWallet?.address)}</span>
                                    <button onClick={logout} className="text-[10px] text-zinc-500 hover:text-zinc-300 uppercase tracking-widest transition-colors font-bold">Disconnect</button>
                                </div>
                                <div className="w-10 h-10 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center overflow-hidden">
                                    <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 animate-pulse" />
                                </div>
                            </div>
                            <button
                                onClick={handleEnableSmartAccount}
                                disabled={authLoading || isAuthorized}
                                className={cn(
                                    "px-6 py-2.5 rounded-xl transition-all font-semibold flex items-center gap-2 shadow-lg group",
                                    isAuthorized
                                        ? "bg-zinc-800 text-zinc-400 border border-zinc-700 cursor-default"
                                        : "bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-500/20"
                                )}
                            >
                                {authLoading ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        Processing...
                                    </>
                                ) : (
                                    <>
                                        <Settings className="w-4 h-4" />
                                        {isAuthorized ? 'Authorized' : 'Authorize'}
                                    </>
                                )}
                            </button>
                        </>
                    )}
                </div>
            </header>

            {authenticated && (
                <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Embedded Wallet Card */}
                    <div className="bg-zinc-900/40 p-6 rounded-3xl border border-zinc-800/50 backdrop-blur-md space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-zinc-300">
                                <Wallet className="w-5 h-5 text-indigo-400" />
                                <h3 className="font-bold uppercase tracking-wide text-sm">Embedded Wallet</h3>
                            </div>
                            <button
                                onClick={() => { setIsRefreshing(true); fetchData().finally(() => setIsRefreshing(false)); }}
                                className="p-2 hover:bg-zinc-800 rounded-lg transition-colors text-zinc-500"
                                disabled={isRefreshing}
                            >
                                <RefreshCw className={cn("w-4 h-4", isRefreshing && "animate-spin")} />
                            </button>
                        </div>

                        <div className="space-y-3">
                            <div className="flex justify-between items-center p-3 bg-zinc-950/50 rounded-2xl border border-zinc-800/30 group">
                                <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">Address</span>
                                <div className="flex items-center gap-2">
                                    <span className="text-sm font-mono text-zinc-300">{formatAddress(embeddedWallet?.address)}</span>
                                    <button onClick={() => handleCopy(embeddedWallet?.address || '', 'Address')} className="p-1 hover:text-white text-zinc-600 transition-colors">
                                        <Copy className="w-3 h-3" />
                                    </button>
                                </div>
                            </div>
                            <div className="flex justify-between items-center p-3 bg-zinc-950/50 rounded-2xl border border-zinc-800/30">
                                <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">Balance</span>
                                <span className="text-sm font-bold text-emerald-400">
                                    {balanceLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : `${formatBalance(walletBalance)} ETH`}
                                </span>
                            </div>
                            <div className="flex justify-between items-center p-3 bg-zinc-950/50 rounded-2xl border border-zinc-800/30">
                                <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">Network</span>
                                <span className="text-sm font-bold text-indigo-400">Sepolia</span>
                            </div>
                        </div>
                    </div>

                    {/* Smart Account Card */}
                    <div className="bg-zinc-900/40 p-6 rounded-3xl border border-zinc-800/50 backdrop-blur-md space-y-4">
                        <div className="flex items-center gap-2 text-zinc-300">
                            <Shield className="w-5 h-5 text-purple-400" />
                            <h3 className="font-bold uppercase tracking-wide text-sm">Smart Account</h3>
                        </div>

                        <div className="space-y-3">
                            <div className="flex justify-between items-center p-3 bg-zinc-950/50 rounded-2xl border border-zinc-800/30">
                                <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">Status</span>
                                <div className="flex items-center gap-2">
                                    {authLoading ? (
                                        <>
                                            <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                                            <span className="text-[10px] font-black text-indigo-500 uppercase tracking-widest">Checking...</span>
                                        </>
                                    ) : isAuthorized ? (
                                        <>
                                            <CheckCircle className="w-4 h-4 text-emerald-500" />
                                            <span className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">Authorized</span>
                                        </>
                                    ) : (
                                        <>
                                            <XCircle className="w-4 h-4 text-rose-500" />
                                            <span className="text-[10px] font-black text-rose-500 uppercase tracking-widest">Not Authorized</span>
                                        </>
                                    )}
                                </div>
                            </div>
                            <div className="flex justify-between items-center p-3 bg-zinc-950/50 rounded-2xl border border-zinc-800/30">
                                <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">Managed App</span>
                                <div className="flex items-center gap-2">
                                    <span className="text-sm font-mono text-zinc-300">{formatAddress(RAFFLE_ADDRESS)}</span>
                                    <button onClick={() => handleCopy(RAFFLE_ADDRESS, 'Raffle Address')} className="p-1 hover:text-white text-zinc-600 transition-colors">
                                        <Copy className="w-3 h-3" />
                                    </button>
                                </div>
                            </div>
                            <div className="flex justify-between items-center p-3 bg-zinc-950/50 rounded-2xl border border-zinc-800/30">
                                <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">Delegation</span>
                                <span className="text-sm font-bold text-zinc-400 italic">EIP-7702</span>
                            </div>
                        </div>
                    </div>
                </section>
            )}

            {/* Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Raffle Info */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-zinc-900/60 p-6 rounded-3xl border border-zinc-800/50 backdrop-blur-xl relative overflow-hidden group">
                            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl group-hover:bg-emerald-500/10 transition-colors" />
                            <div className="flex items-center gap-2 text-zinc-500 mb-2">
                                <Trophy className="w-4 h-4" />
                                <span className="text-[10px] font-bold uppercase tracking-widest">Total Prize Pool</span>
                            </div>
                            <div className="text-4xl font-black bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
                                {roundData ? formatEther(roundData.award) : '0.00'} ETH
                            </div>
                            {roundData && (
                                <p className="text-[10px] text-zinc-500 mt-2 font-medium">
                                    Accumulated from <span className="text-zinc-300">{formatEther(roundData.totalStake)} ETH</span> total stakes
                                </p>
                            )}
                        </div>

                        <div className="bg-zinc-900/60 p-6 rounded-3xl border border-zinc-800/50 backdrop-blur-xl relative overflow-hidden group">
                            <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl group-hover:bg-amber-500/10 transition-colors" />
                            <div className="flex items-center gap-2 text-zinc-500 mb-2">
                                <Clock className="w-4 h-4" />
                                <span className="text-[10px] font-bold uppercase tracking-widest">Round Ends In</span>
                            </div>
                            <div className={`text-4xl font-black ${timeLeft === 'Ended' ? 'text-rose-500' : 'text-amber-400'}`}>
                                {timeLeft || '--:--:--'}
                            </div>
                            <p className="text-[10px] text-zinc-500 mt-2 font-medium uppercase tracking-widest leading-none">
                                Round ID <span className="text-zinc-300 font-bold ml-1">#{currentRoundId.toString()}</span>
                            </p>
                            {roundData && !roundData.finalized && BigInt(roundData.endTime) < BigInt(Math.floor(Date.now() / 1000)) && (
                                <button
                                    onClick={handleFinalize}
                                    className="mt-3 text-[10px] text-indigo-400 font-bold hover:text-indigo-300 underline uppercase tracking-widest"
                                >
                                    Finalize Round
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="bg-zinc-900/60 p-8 rounded-3xl border border-zinc-800/50 backdrop-blur-xl space-y-6">
                        <div className="flex items-center justify-between">
                            <h3 className="text-xl font-bold text-white">Entry Portal</h3>
                            <div className="px-3 py-1 bg-zinc-800/50 rounded-full border border-zinc-700/50 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                                Instant Delegation
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div className="relative group">
                                <input
                                    type="text"
                                    value={amount}
                                    onChange={(e) => setAmount(e.target.value)}
                                    placeholder="0.05"
                                    className="w-full bg-black/40 border border-zinc-800 rounded-2xl p-4 pr-16 focus:outline-none focus:border-indigo-500 transition-all text-xl font-bold group-hover:border-zinc-700"
                                />
                                <span className="absolute right-4 top-1/2 -translate-y-1/2 font-black text-zinc-600">ETH</span>
                            </div>

                            <button
                                onClick={handleEnter}
                                disabled={loading || !authenticated || !isAuthorized || !amount || (roundData && BigInt(roundData.endTime) < BigInt(Math.floor(Date.now() / 1000)))}
                                className="w-full py-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:from-zinc-800 disabled:to-zinc-800 disabled:text-zinc-500 transition-all font-black text-lg shadow-lg shadow-indigo-500/20 active:scale-[0.98]"
                            >
                                {loading ? (
                                    <div className="flex items-center justify-center gap-2">
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                        <span>Processing...</span>
                                    </div>
                                ) : (roundData && BigInt(roundData.endTime) < BigInt(Math.floor(Date.now() / 1000))) ? 'Round Ended' : 'Deposit & Enter'}
                            </button>
                        </div>

                        {/* Progress Steps */}
                        {steps.length > 0 && (
                            <div className="mt-8 space-y-4 pt-6 border-t border-zinc-800/50">
                                <div className="flex justify-between items-center">
                                    <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Workflow Execution</span>
                                    <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest px-2 py-0.5 bg-indigo-500/10 rounded-md border border-indigo-500/20">
                                        Step {currentStep >= 0 ? currentStep + 1 : 0} / {steps.length}
                                    </span>
                                </div>
                                <div className="flex gap-1.5">
                                    {steps.map((_, i) => (
                                        <div key={i} className={`h-1 flex-1 rounded-full transition-all duration-500 ${i <= currentStep ? 'bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.5)]' : 'bg-zinc-800'}`} />
                                    ))}
                                </div>
                                <div className="flex items-center gap-2 text-indigo-400">
                                    <div className="w-2 h-2 rounded-full bg-indigo-400 animate-ping" />
                                    <p className="text-xs font-bold uppercase tracking-wide">{typeof steps[currentStep] === 'string' ? steps[currentStep] : 'Executing KRNL Workflow...'}</p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Status Column */}
                <div className="space-y-6">
                    <div className={cn(
                        "p-8 rounded-3xl border backdrop-blur-xl relative overflow-hidden transition-all duration-500 min-h-[400px] flex flex-col items-center justify-center text-center",
                        isWinner
                            ? "bg-emerald-500/5 border-emerald-500/30 shadow-[0_0_40px_rgba(16,185,129,0.1)]"
                            : "bg-zinc-900/60 border-zinc-800/50"
                    )}>
                        {isWinner && (
                            <div className="absolute inset-0 bg-emerald-500/5 animate-pulse pointer-events-none" />
                        )}

                        <div className={cn(
                            "w-24 h-24 rounded-full flex items-center justify-center mb-8 relative z-10 transition-transform duration-500",
                            isWinner ? "bg-emerald-500/20 scale-110" : "bg-zinc-800/50"
                        )}>
                            {isWinner ? (
                                <Trophy className="w-12 h-12 text-emerald-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.5)]" />
                            ) : (
                                <Shield className="w-10 h-10 text-zinc-600" />
                            )}
                        </div>

                        <div className="space-y-2 relative z-10">
                            <h3 className={cn(
                                "text-2xl font-black uppercase tracking-tighter",
                                isWinner ? "text-emerald-400" : "text-white"
                            )}>
                                {isWinner ? "Jackpot Winner!" : "Ticket Status"}
                            </h3>
                            <p className="text-sm font-medium text-zinc-500 max-w-[200px] mx-auto">
                                {userTicket && BigInt(userTicket.stake) > BigInt(0)
                                    ? `You have active stakes in Round #${currentRoundId.toString()}`
                                    : "No active tickets found for this round."}
                            </p>
                        </div>

                        <div className="mt-10 grid grid-cols-2 gap-8 w-full relative z-10">
                            <div className="text-center space-y-1">
                                <div className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest">My Stake</div>
                                <div className="text-lg font-black text-white">{userTicket ? formatEther(userTicket.stake) : '0.00'} <span className="text-[10px] text-zinc-500">ETH</span></div>
                            </div>
                            <div className="text-center space-y-1 border-l border-zinc-800">
                                <div className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest">Win Prob</div>
                                <div className="text-lg font-black text-white">
                                    {userTicket && roundData && BigInt(roundData.totalStake) > BigInt(0)
                                        ? (Number(userTicket.stake) / Number(roundData.totalStake) * 100).toFixed(1)
                                        : '0.0'}%
                                </div>
                            </div>
                        </div>

                        {isWinner && !userTicket.claimed && (
                            <button
                                onClick={() => handleClaim(currentRoundId)}
                                className="mt-12 w-full py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black font-black transition-all shadow-xl shadow-emerald-500/20 uppercase tracking-widest relative z-10"
                            >
                                Claim {formatEther(roundData.award)} ETH
                            </button>
                        )}

                        {!authenticated && (
                            <div className="mt-8 text-xs font-bold text-zinc-600 uppercase tracking-widest">
                                Connect wallet to view status
                            </div>
                        )}
                    </div>

                    <div className="p-6 bg-zinc-900/40 rounded-3xl border border-zinc-800/50 backdrop-blur-md space-y-4">
                        <div className="flex items-center gap-2">
                            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            <h4 className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Round History</h4>
                        </div>
                        <div className="space-y-3">
                            {history.length === 0 ? (
                                <div className="text-center py-4">
                                    <p className="text-[10px] text-zinc-600 uppercase tracking-widest">No history yet</p>
                                </div>
                            ) : (
                                history.map((item, idx) => {
                                    const won = item.ticket && item.round?.finalized &&
                                        item.round.winnerTicket >= item.ticket.segmentStart &&
                                        item.round.winnerTicket < (item.ticket.segmentStart + item.ticket.stake);

                                    const participated = item.ticket && BigInt(item.ticket.stake) > BigInt(0);

                                    return (
                                        <div key={idx} className="p-3 bg-zinc-950/50 rounded-2xl border border-zinc-800/30 group hover:border-zinc-700 transition-all">
                                            <div className="flex justify-between items-center mb-1">
                                                <span className="text-[10px] font-bold text-zinc-500 uppercase">Round #{item.id.toString()}</span>
                                                {won ? (
                                                    <span className="text-[10px] font-black text-emerald-500 uppercase tracking-tighter flex items-center gap-1">
                                                        <Trophy className="w-2.5 h-2.5" /> Winner
                                                    </span>
                                                ) : participated ? (
                                                    <span className="text-[10px] font-bold text-zinc-600 uppercase">Participated</span>
                                                ) : (
                                                    <span className="text-[10px] font-bold text-zinc-800 uppercase tracking-widest">Closed</span>
                                                )}
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <div className="text-[10px] text-zinc-400">
                                                    Prize: <span className="text-zinc-300">{formatEther(item.round?.award || BigInt(0))} ETH</span>
                                                </div>
                                                {won && !item.ticket.claimed && (
                                                    <button
                                                        onClick={() => handleClaim(item.id)}
                                                        className="text-[10px] font-black text-emerald-400 hover:text-emerald-300 underline uppercase tracking-tighter"
                                                    >
                                                        Claim Win
                                                    </button>
                                                )}
                                                {won && item.ticket.claimed && (
                                                    <span className="text-[10px] font-bold text-zinc-600 uppercase">Claimed</span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <footer className="text-center pt-10 pb-4 border-t border-zinc-900">
                <p className="text-[10px] font-black text-zinc-700 uppercase tracking-[0.3em]">
                    Secured by KRNL Protocol & EIP-7702 Delegation
                </p>
            </footer>
        </div>
    );
}
