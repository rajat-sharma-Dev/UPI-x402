/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string
  readonly VITE_WALLETCONNECT_PROJECT_ID: string
  readonly VITE_NETWORK: 'base' | 'base-sepolia'
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
