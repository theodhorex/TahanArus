// SPDX-License-Identifier: MIT
pragma solidity 0.8.27;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {MockAsset} from "./MockUSDC.sol";

/// @notice Four independent fee-free constant product markets. Demo liquidity is permanent.
/// @dev Only standard, fixed-supply test tokens. Trade output always goes back to the caller.
contract MockLiquidityPool is ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct Reserves {
        uint64 base;
        uint64 cash;
    }
    address public immutable provider = msg.sender;
    IERC20 public immutable token;
    IERC20[4] public assets;
    Reserves[4] public reserves;

    error InvalidMarket();
    error InvalidToken();
    error NotProvider();
    error InvalidLiquidity();
    error InsufficientOutput();

    constructor(address quoteToken) {
        if (quoteToken.code.length == 0) revert InvalidToken();
        token = IERC20(quoteToken);
        assets[0] = new MockAsset("mBNB", msg.sender);
        assets[1] = new MockAsset("mBTCB", msg.sender);
        assets[2] = new MockAsset("mETH", msg.sender);
        assets[3] = new MockAsset("mCAKE", msg.sender);
    }

    /// @notice Fund one market once, with equal quantities at an initial 1:1 price.
    function seed(uint8 market, uint64 liquidity) external nonReentrant {
        if (msg.sender != provider) revert NotProvider();
        if (market >= 4) revert InvalidMarket();
        if (liquidity == 0 || reserves[market].base != 0) revert InvalidLiquidity();
        reserves[market] = Reserves(liquidity, liquidity);
        assets[market].safeTransferFrom(msg.sender, address(this), liquidity);
        token.safeTransferFrom(msg.sender, address(this), liquidity);
    }

    /// @return output Exact amount received, rounded down to whole token subunits.
    /// @return impactBps Loss relative to the pre-trade spot rate, including rounding.
    function quote(uint8 market, uint64 amount, bool isSell) public view returns (uint64 output, uint64 impactBps) {
        if (market >= 4) revert InvalidMarket();
        Reserves memory r = reserves[market];
        (uint64 x, uint64 y) = isSell ? (r.base, r.cash) : (r.cash, r.base);
        if (amount == 0 || x == 0 || amount > type(uint64).max - x) revert InvalidLiquidity();
        // Widen products only. Both reserves, input, output and bps fit uint64.
        uint256 product = uint256(amount) * y;
        output = uint64(product / (x + amount));
        impactBps = uint64((product - uint256(output) * x) * 10_000 / product);
    }

    function swap(uint8 market, uint64 amount, bool isSell, uint64 minOut) external nonReentrant returns (uint64 output) {
        (output,) = quote(market, amount, isSell);
        if (output == 0 || output < minOut) revert InsufficientOutput();
        Reserves storage r = reserves[market];
        IERC20 asset = assets[market];
        if (isSell) {
            r.base += amount;
            r.cash -= output;
            asset.safeTransferFrom(msg.sender, address(this), amount);
            token.safeTransfer(msg.sender, output);
        } else {
            r.cash += amount;
            r.base -= output;
            token.safeTransferFrom(msg.sender, address(this), amount);
            asset.safeTransfer(msg.sender, output);
        }
    }
}
