// SPDX-License-Identifier: MIT
pragma solidity 0.8.27;

import {FHE, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {SignalProof} from "./SignalProof.sol";

/// @notice Single-use probe for two encrypted contributions in basis points.
contract ProbeSignal is SignalProof {
    address public immutable operator = msg.sender;
    bytes32 public signalHandle;
    uint8 public signal;
    bool public verified;

    error NotOperator();
    error AlreadySubmitted();
    error AlreadyVerified();

    function submit(externalEuint64 a, externalEuint64 b, bytes calldata inputProof) external {
        if (msg.sender != operator) revert NotOperator();
        if (signalHandle != bytes32(0)) revert AlreadySubmitted();
        if (inputProof.length == 0) revert MissingInputProof();
        euint64 first = FHE.min(FHE.fromExternal(a, inputProof), uint64(10_000));
        euint64 second = FHE.min(FHE.fromExternal(b, inputProof), uint64(10_000));
        signalHandle = _publishSignal(FHE.add(first, second));
    }

    function verifySignal(uint8 clearSignal, bytes calldata proof) external {
        if (verified) revert AlreadyVerified();
        _verify(signalHandle, clearSignal, proof);
        verified = true;
        signal = clearSignal;
    }
}
