import assert from 'node:assert/strict'
import test from 'node:test'
import { network } from 'hardhat'

test('authorized anchors can record and retry the same event hash', async () => {
  const { ethers } = await network.create()
  const [owner, authorizedSigner, outsider] = await ethers.getSigners()
  const Registry = await ethers.getContractFactory('VehiclePassportRegistry', owner)
  const registry = await Registry.deploy()
  await registry.waitForDeployment()

  await registry.setAuthorizedAnchor(await authorizedSigner.getAddress(), true)
  const recordId = ethers.id('550e8400-e29b-41d4-a716-446655440000')
  const recordHash = `0x${'1'.repeat(64)}`

  await assert.rejects(
    registry.connect(outsider).anchorRecord(recordId, recordHash),
    /Unauthorized/,
  )

  await registry.connect(authorizedSigner).anchorRecord(recordId, recordHash)
  await registry.connect(authorizedSigner).anchorRecord(recordId, recordHash)
  assert.equal(await registry.getRecordHash(recordId), recordHash)
})

test('the registry rejects an alternate hash for an existing event reference', async () => {
  const { ethers } = await network.create()
  const [owner] = await ethers.getSigners()
  const Registry = await ethers.getContractFactory('VehiclePassportRegistry', owner)
  const registry = await Registry.deploy()
  await registry.waitForDeployment()

  const recordId = ethers.id('550e8400-e29b-41d4-a716-446655440001')
  const firstHash = `0x${'a'.repeat(64)}`
  const alternateHash = `0x${'b'.repeat(64)}`

  await registry.anchorRecord(recordId, firstHash)
  await assert.rejects(
    registry.anchorRecord(recordId, alternateHash),
    /ConflictingRecordHash/,
  )
  assert.equal(await registry.getRecordHash(recordId), firstHash)
})

test('owner authorization changes take effect without replacing the contract', async () => {
  const { ethers } = await network.create()
  const [owner, signer] = await ethers.getSigners()
  const Registry = await ethers.getContractFactory('VehiclePassportRegistry', owner)
  const registry = await Registry.deploy()
  await registry.waitForDeployment()

  await registry.setAuthorizedAnchor(await signer.getAddress(), true)
  await registry.setAuthorizedAnchor(await signer.getAddress(), false)

  await assert.rejects(
    registry.connect(signer).anchorRecord(
      ethers.id('550e8400-e29b-41d4-a716-446655440002'),
      `0x${'c'.repeat(64)}`,
    ),
    /Unauthorized/,
  )
})
