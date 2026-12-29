// SPDX-License-Identifier: MIT
pragma solidity 0.8.27;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {MockLiquidityPool} from "./MockLiquidityPool.sol";

interface ISignalMesh {
    function effectiveSignal() external view returns (uint8);
}

/// @notice Single-owner demo vault. Limits are measured in six-decimal input units.
/// @dev Trading has no recipient argument. Only the owner can take custody of the balances.
contract TahanArusVault is ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct Mandate {
        uint64 perTxCap;
        uint64 dailyCap;
        uint64 expiry;
        address allowedPool;
        bool revoked;
    }
    struct Usage {
        uint64 day;
        uint64 amount;
    }

    address public immutable owner = msg.sender;
    ISignalMesh public immutable mesh;
    IERC20 public immutable token;
    IERC20[4] public assets;
    mapping(address => Mandate) public mandates;
    mapping(address => Usage) private usage;

    error NotOwner();
    error InvalidMandate();
    error InactiveAgent();
    error MandateExpired();
    error PoolNotAllowed();
    error InvalidAmount();
    error InvalidMarket();
    error ExceedsCap();
    error ExceedsYellowThrottle();
    error CircuitBreakerRed();
    error InvalidSettlement();

    event MandateSet(address indexed agent, address indexed pool);
    event AgentRevoked(address indexed agent);
    event Withdrawn(address indexed owner);

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(address signalMesh, address initialPool) {
        if (signalMesh.code.length == 0 || initialPool.code.length == 0) revert InvalidMandate();
        mesh = ISignalMesh(signalMesh);
        MockLiquidityPool pool = MockLiquidityPool(initialPool);
        token = pool.token();
        for (uint8 i; i < 4; ++i) assets[i] = pool.assets(i);
    }

    function deposit(uint64 amount) external onlyOwner nonReentrant {
        _deposit(token, amount);
    }

    function depositAsset(uint8 market, uint64 amount) external onlyOwner nonReentrant {
        if (market >= 4) revert InvalidMarket();
        _deposit(assets[market], amount);
    }

    function _deposit(IERC20 asset, uint64 amount) private {
        if (amount == 0) revert InvalidAmount();
        asset.safeTransferFrom(owner, address(this), amount);
    }

    function setMandate(address agent, uint64 perTxCap, uint64 dailyCap, uint64 expiry, address allowedPool)
        external onlyOwner
    {
        if (agent == address(0) || agent == owner || perTxCap == 0 || dailyCap == 0 || expiry < block.timestamp)
            revert InvalidMandate();
        MockLiquidityPool pool = MockLiquidityPool(allowedPool);
        if (allowedPool.code.length == 0 || pool.token() != token) revert PoolNotAllowed();
        for (uint8 i; i < 4; ++i) {
            if (pool.assets(i) != assets[i]) revert PoolNotAllowed();
        }
        // Updating or renewing a mandate never replenishes today's allowance.
        mandates[agent] = Mandate(perTxCap, dailyCap, expiry, allowedPool, false);
        emit MandateSet(agent, allowedPool);
    }

    function revokeAgent(address agent) external onlyOwner {
        mandates[agent].revoked = true;
        emit AgentRevoked(agent);
    }

    function spentToday(address agent) public view returns (uint64) {
        Usage memory u = usage[agent];
        return u.day == block.timestamp / 1 days ? u.amount : 0;
    }

    function remainingDailyCap(address agent) public view returns (uint64) {
        uint64 spent = spentToday(agent);
        uint64 limit = mandates[agent].dailyCap;
        return spent < limit ? limit - spent : 0;
    }

    /// @notice PRD entry point for the default market (mBNB).
    function executeSwapOrGuard(address pool, uint64 amount, bool isSell) external nonReentrant returns (uint64) {
        return _execute(pool, amount, isSell, 0, 1);
    }

    /// @notice Same guard for any of the four markets, with a minimum output.
    function executeForMarket(address pool, uint64 amount, bool isSell, uint8 market, uint64 minOut)
        external nonReentrant returns (uint64)
    {
        return _execute(pool, amount, isSell, market, minOut);
    }

    function _execute(address pool, uint64 amount, bool isSell, uint8 market, uint64 minOut)
        private returns (uint64 output)
    {
        Mandate memory m = mandates[msg.sender];
        if (m.allowedPool == address(0) || m.revoked) revert InactiveAgent();
        if (block.timestamp > m.expiry) revert MandateExpired();
        if (pool != m.allowedPool) revert PoolNotAllowed();
        if (amount == 0) revert InvalidAmount();
        if (market >= 4) revert InvalidMarket();

        uint64 remaining = remainingDailyCap(msg.sender);
        uint64 cap = m.perTxCap < remaining ? m.perTxCap : remaining;
        if (isSell) {
            uint8 signal = mesh.effectiveSignal();
            if (signal >= 2) revert CircuitBreakerRed();
            if (signal == 1 && amount > cap / 2) revert ExceedsYellowThrottle();
        }
        if (amount > cap) revert ExceedsCap();
        usage[msg.sender] = Usage(uint64(block.timestamp / 1 days), spentToday(msg.sender) + amount);

        (IERC20 input, IERC20 result) = isSell ? (assets[market], token) : (token, assets[market]);
        uint256 beforeOutput = result.balanceOf(address(this));
        input.forceApprove(pool, amount);
        output = MockLiquidityPool(pool).swap(market, amount, isSell, minOut);
        input.forceApprove(pool, 0);
        if (output == 0 || output < minOut || result.balanceOf(address(this)) != beforeOutput + output)
            revert InvalidSettlement();
    }

    function withdrawAll() external onlyOwner nonReentrant {
        _withdraw(token);
        for (uint8 i; i < 4; ++i) _withdraw(assets[i]);
        emit Withdrawn(owner);
    }

    function _withdraw(IERC20 asset) private {
        uint256 balance = asset.balanceOf(address(this));
        if (balance != 0) asset.safeTransfer(owner, balance);
    }
}
