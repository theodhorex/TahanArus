// SPDX-License-Identifier: MIT
pragma solidity 0.8.27;

import {FHE, euint64, euint8, externalEuint64, externalEbool, externalEuint8} from "@fhevm/solidity/lib/FHE.sol";
import {SignalProof} from "./SignalProof.sol";

/// @notice Each window accepts at most one encrypted intent per registered agent.
/// @dev The sole public decryption is a three-state signal carried by an euint8.
contract TahanArusMesh is SignalProof {
    uint64 public constant VOL_CAP = 1_000_000;
    uint64 public constant VEL_CAP = 300;
    uint64 public constant MAX_SIZE_USD = 10_000_000;
    uint64 public constant minDistinctAgents = 2;
    uint256 public constant EPOCH_DURATION = 60 seconds;
    uint256 public constant SIGNAL_TTL = 180 seconds;

    address public immutable admin = msg.sender;
    mapping(address => bool) public registeredAgents;
    uint256 public currentEpochId = 1;
    uint256 public epochStartedAt = block.timestamp;
    mapping(uint256 => mapping(address => bool)) public hasSubmitted;
    mapping(uint256 => uint64) public intentCount;
    mapping(uint256 => bytes32) public signalHandle;
    mapping(uint256 => uint8) public epochSignal;
    uint8 public activeSignal;
    uint256 public signalExpiresAt;

    struct Totals {
        euint64 volume;
        euint64 sells;
        euint64[4] counts;
    }
    // Only the active window needs accumulator handles. No individual intents persist.
    Totals private totals;

    error NotAdmin();
    error InvalidAgent();
    error NotRegisteredAgent();
    error AlreadySubmitted();
    error EpochClosed();
    error EpochExpired();
    error EpochStillOpen();
    error EpochFull();

    event AgentRegistered(address indexed agent);
    event IntentSubmitted(uint256 indexed epochId, address indexed agent, uint64 count);
    event EpochClosedForProof(uint256 indexed epochId, bytes32 handle);
    event SignalFinalized(uint256 indexed epochId, uint8 signal, uint256 expiresAt);

    function registerAgent(address agent) external {
        if (msg.sender != admin) revert NotAdmin();
        if (agent == address(0) || registeredAgents[agent]) revert InvalidAgent();
        registeredAgents[agent] = true;
        emit AgentRegistered(agent);
    }

    function submitIntent(
        externalEuint64 encSizeUsd,
        externalEbool encIsSell,
        externalEuint8 encBucket,
        bytes calldata inputProof
    ) external {
        uint256 id = currentEpochId;
        if (!registeredAgents[msg.sender]) revert NotRegisteredAgent();
        if (signalHandle[id] != bytes32(0)) revert EpochClosed();
        if (block.timestamp >= epochStartedAt + EPOCH_DURATION) revert EpochExpired();
        if (hasSubmitted[id][msg.sender]) revert AlreadySubmitted();
        if (inputProof.length == 0) revert MissingInputProof();
        // Even the worst-case uncapped sum and counts times their weights must fit uint64.
        if (intentCount[id] >= type(uint64).max / MAX_SIZE_USD) revert EpochFull();

        hasSubmitted[id][msg.sender] = true;
        uint64 n = ++intentCount[id];
        totals.volume = _accumulate(totals.volume, FHE.min(FHE.fromExternal(encSizeUsd, inputProof), MAX_SIZE_USD));
        totals.sells = _accumulate(totals.sells, FHE.asEuint64(FHE.fromExternal(encIsSell, inputProof)));
        euint8 raw = FHE.fromExternal(encBucket, inputProof);
        euint8 asset = FHE.select(FHE.lt(raw, uint8(4)), raw, FHE.asEuint8(0));
        for (uint8 i; i < 4; ++i) {
            totals.counts[i] = _accumulate(totals.counts[i], FHE.asEuint64(FHE.eq(asset, i)));
        }
        emit IntentSubmitted(id, msg.sender, n);
    }

    function _accumulate(euint64 previous, euint64 increment) private returns (euint64 next) {
        next = FHE.add(previous, increment);
        FHE.allowThis(next);
    }

    function _score(uint64 n) private returns (euint64) {
        euint64 left = FHE.max(totals.counts[0], totals.counts[1]);
        euint64 right = FHE.max(totals.counts[2], totals.counts[3]);
        euint64 concentration = FHE.div(FHE.mul(FHE.max(left, right), uint64(2500)), n);
        euint64 sells = FHE.div(FHE.mul(totals.sells, uint64(2500)), n);
        euint64 volume = FHE.div(FHE.mul(FHE.min(totals.volume, VOL_CAP), uint64(3000)), VOL_CAP);
        uint64 velocity = 2000 * (n < VEL_CAP ? n : VEL_CAP) / VEL_CAP;
        return FHE.add(FHE.add(volume, velocity), FHE.add(concentration, sells));
    }

    function closeEpoch() external {
        uint256 id = currentEpochId;
        if (signalHandle[id] != bytes32(0)) revert EpochClosed();
        uint64 n = intentCount[id];
        if (n < minDistinctAgents) {
            if (block.timestamp < epochStartedAt + EPOCH_DURATION) revert EpochStillOpen();
            _finalize(id, 0);
            return;
        }
        bytes32 handle = _publishSignal(_score(n));
        signalHandle[id] = handle;
        emit EpochClosedForProof(id, handle);
    }

    function verifySignal(uint256 epochId, uint8 clearSignal, bytes calldata proof) external {
        if (epochId != currentEpochId) revert InvalidDecryptionProof();
        _verify(signalHandle[epochId], clearSignal, proof);
        _finalize(epochId, clearSignal);
    }

    function _finalize(uint256 id, uint8 value) private {
        epochSignal[id] = value;
        activeSignal = value;
        signalExpiresAt = block.timestamp + SIGNAL_TTL;
        delete totals;
        currentEpochId = id + 1;
        epochStartedAt = block.timestamp;
        emit SignalFinalized(id, value, signalExpiresAt);
    }

    /// @notice Vault reads this live value, including expiry even if no keeper runs.
    function effectiveSignal() external view returns (uint8) {
        return block.timestamp < signalExpiresAt ? activeSignal : 0;
    }
}
