// SPDX-License-Identifier: MIT
pragma solidity 0.8.27;

import {FHE, euint8, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

abstract contract SignalProof is ZamaBscConfig {
    uint64 public constant YELLOW_BPS = 4_500;
    uint64 public constant RED_BPS = 7_000;

    error InvalidDecryptionProof();
    error MissingInputProof();

    function _publishSignal(euint64 score) internal returns (bytes32) {
        euint8 low = FHE.select(FHE.ge(score, YELLOW_BPS), FHE.asEuint8(1), FHE.asEuint8(0));
        euint8 signal = FHE.select(FHE.ge(score, RED_BPS), FHE.asEuint8(2), low);
        FHE.makePubliclyDecryptable(signal);
        return FHE.toBytes32(signal);
    }

    function _verify(bytes32 handle, uint8 value, bytes calldata proof) internal {
        if (handle == bytes32(0) || value > 2) revert InvalidDecryptionProof();
        // Normalize malformed proofs and bad signatures to the same application error.
        try this.checkProof(handle, value, proof) {} catch {
            revert InvalidDecryptionProof();
        }
    }

    function checkProof(bytes32 handle, uint8 value, bytes calldata proof) external {
        if (msg.sender != address(this)) revert InvalidDecryptionProof();
        bytes32[] memory handles = new bytes32[](1);
        handles[0] = handle;
        FHE.checkSignatures(handles, abi.encode(value), proof);
    }
}
