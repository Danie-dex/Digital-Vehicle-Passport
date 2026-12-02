import { network } from 'hardhat'

const { ethers } = await network.create({
  network: process.env.BLOCKCHAIN_NETWORK ?? 'sepolia',
})

if (!process.env.RPC_URL || !process.env.BLOCKCHAIN_SIGNER_PRIVATE_KEY) {
  throw new Error(
    'Set RPC_URL and BLOCKCHAIN_SIGNER_PRIVATE_KEY in the server environment before deploying.',
  )
}

const [deployer] = await ethers.getSigners()
const Registry = await ethers.getContractFactory('VehiclePassportRegistry', deployer)
const registry = await Registry.deploy()
await registry.waitForDeployment()

const contractAddress = await registry.getAddress()
const networkInfo = await ethers.provider.getNetwork()

console.log(`Contract: ${contractAddress}`)
console.log(`Chain ID: ${networkInfo.chainId}`)
console.log(`Transaction: ${registry.deploymentTransaction()?.hash}`)
