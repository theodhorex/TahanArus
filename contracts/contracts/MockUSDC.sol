// SPDX-License-Identifier: MIT
pragma solidity 0.8.27;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @notice Fixed supply for the local AMM. No mint role, fees, hooks or oracle.
contract MockAsset is ERC20 {
    constructor(string memory ticker, address recipient) ERC20(ticker, ticker) {
        _mint(recipient, 10_000_000 * 1e6);
    }

    function decimals() public pure override returns (uint8) {
        return 6;
    }
}

contract MockUSDC is MockAsset {
    constructor() MockAsset("MockUSDC", msg.sender) {}
}
