import hardhatEthers from '@nomicfoundation/hardhat-ethers'
import hardhatNodeTestRunner from '@nomicfoundation/hardhat-node-test-runner'
import { defineConfig } from 'hardhat/config'

export default defineConfig({
  plugins: [hardhatEthers, hardhatNodeTestRunner],
  solidity: {
    version: '0.8.24',
  },
  networks: {
    sepolia: {
      type: 'http',
      url: process.env.RPC_URL ?? 'http://127.0.0.1:8545',
      accounts: process.env.BLOCKCHAIN_SIGNER_PRIVATE_KEY
        ? [process.env.BLOCKCHAIN_SIGNER_PRIVATE_KEY]
        : [],
    },
  },
})
