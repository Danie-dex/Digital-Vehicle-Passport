// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract VehiclePassportRegistry {
    address public owner;
    mapping(address => bool) public authorizedAnchors;
    mapping(bytes32 => bytes32) private recordHashes;

    event RecordAnchored(
        bytes32 indexed recordId,
        bytes32 recordHash,
        address indexed anchoredBy,
        uint256 timestamp
    );

    error Unauthorized();
    error InvalidRecord();
    error ConflictingRecordHash();

    constructor() {
        owner = msg.sender;
        authorizedAnchors[msg.sender] = true;
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized();
        _;
    }

    modifier onlyAuthorizedAnchor() {
        if (!authorizedAnchors[msg.sender]) revert Unauthorized();
        _;
    }

    function setAuthorizedAnchor(address account, bool authorized) external onlyOwner {
        if (account == address(0)) revert InvalidRecord();
        authorizedAnchors[account] = authorized;
    }

    function anchorRecord(bytes32 recordId, bytes32 recordHash) external onlyAuthorizedAnchor {
        if (recordId == bytes32(0) || recordHash == bytes32(0)) revert InvalidRecord();

        bytes32 existingHash = recordHashes[recordId];
        if (existingHash != bytes32(0)) {
            if (existingHash != recordHash) revert ConflictingRecordHash();
            return;
        }

        recordHashes[recordId] = recordHash;
        emit RecordAnchored(recordId, recordHash, msg.sender, block.timestamp);
    }

    function getRecordHash(bytes32 recordId) external view returns (bytes32) {
        return recordHashes[recordId];
    }
}
