"use client";

import "./globals.css";
import { KRNLProvider } from '@krnl-dev/sdk-react-7702';
import { PrivyProvider } from '@privy-io/react-auth';
import { krnlConfig } from '@/config/krnl.config'; ``
import { sepolia } from "viem/chains";
import { Toaster } from 'react-hot-toast';



export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`antialiased`}
      >
        <PrivyProvider
          appId="cm6kv74hr0140cs70eomjoe8y"
          key='cm6kv74hr0140cs70eomjoe8y'
          config={{
            embeddedWallets: {
              ethereum: {
                createOnLogin: 'all-users',
              },
            },
            // It's a good practice to specify supported chains
            supportedChains: [sepolia],
            // Set the default chain for the embedded wallet
            defaultChain: sepolia,
          }}
        >
          <KRNLProvider config={krnlConfig}>
            {children}
            <Toaster position="bottom-right" />
          </KRNLProvider>
        </PrivyProvider>
      </body>
    </html>
  );
}
