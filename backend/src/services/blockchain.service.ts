import { Contract, getAddress, id, JsonRpcProvider, Wallet } from 'ethers'
import { env } from '../config/env.ts'

const registryAbi = [
  'function anchorRecord(bytes32 recordId, bytes32 recordHash)',
  'function getRecordHash(bytes32 recordId) view returns (bytes32)',
]

export type AnchorConfirmation = {
  blockNumber: bigint
  recordHash: string
}

export type AnchorSubmission = {
  transactionHash: string
  waitForConfirmation(): Promise<AnchorConfirmation>
}

export type BlockchainService = {
  submitAnchor(eventId: string, recordHash: string): Promise<AnchorSubmission>
  getRecordHash(eventId: string): Promise<string>
}

export function eventRecordId(eventId: string): string {
  return id(eventId)
}

export function createBlockchainService(): BlockchainService | undefined {
  const rpcUrl = env.RPC_URL
  const chainIdValue = env.CHAIN_ID
  const contractAddress = env.CONTRACT_ADDRESS
  const privateKey = env.BLOCKCHAIN_SIGNER_PRIVATE_KEY
  if (
    !rpcUrl ||
    chainIdValue === undefined ||
    !contractAddress ||
    !privateKey
  ) {
    return undefined
  }

  const chainId = BigInt(chainIdValue)
  const provider = new JsonRpcProvider(rpcUrl, chainId)
  const signer = new Wallet(privateKey, provider)
  const contract = new Contract(getAddress(contractAddress), registryAbi, signer)

  return {
    async submitAnchor(eventId, recordHash) {
      const network = await provider.getNetwork()
      if (network.chainId !== chainId) {
        throw new Error('The configured blockchain RPC is connected to an unexpected chain.')
      }

      const transaction = await contract.getFunction('anchorRecord')(
        eventRecordId(eventId),
        `0x${recordHash}`,
      )
      return {
        transactionHash: transaction.hash as string,
        async waitForConfirmation() {
          const receipt = await transaction.wait(1)
          if (!receipt || receipt.status !== 1) {
            throw new Error('The anchor transaction was not confirmed successfully.')
          }
          const anchoredHash = await contract.getFunction('getRecordHash')(
            eventRecordId(eventId),
          ) as string
          return {
            blockNumber: BigInt(receipt.blockNumber),
            recordHash: anchoredHash.slice(2).toLowerCase(),
          }
        },
      }
    },
    async getRecordHash(eventId) {
      const network = await provider.getNetwork()
      if (network.chainId !== chainId) {
        throw new Error('The configured blockchain RPC is connected to an unexpected chain.')
      }
      const recordHash = await contract.getFunction('getRecordHash')(
        eventRecordId(eventId),
      ) as string
      return recordHash.slice(2).toLowerCase()
    },
  }
}
